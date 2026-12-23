// What a bank's wording says about a charge (decision 160): the starting categories, how alike two charge lines are,
// which category the clear ones get, and which posted charge a pending one became. Plain functions, no records.
// Plan: docs/plan/03-money.md (Transactions)
import { daysBetween } from './dates.js';
import { isAtm } from './moves.js';

// Name, group and icon, in the order lists show them. The prototype's are in js/shared/views-transactions.js; a test
// compares the two. Fees and Other count by which way the money went.
export const CATEGORIES = [['Shopping', 'spending', 'cart'], ['Dining', 'spending', 'fork'], ['Gas', 'spending', 'cart'], ['Utility', 'spending', 'drop'], ['Subscription', 'spending', 'bill'],
  ['Direct Deposit', 'income', 'income'], ['Deposit', 'income', 'income'], ['Transfer', 'transfer', 'transfer'], ['Loan Payment', 'transfer', 'coins'], ['Card Payment', 'transfer', 'card'],
  ['Fees & Interest', 'fees', 'coins'], ['Other', 'other', 'coin']];
export const kindFor = (group, amount) => (['income', 'spending', 'transfer'].includes(group) ? group : amount > 0 ? 'income' : 'spending');

// ---------- how alike two charge lines are ----------
const set = (s) => new Set(s.split(' '));
// Says how it was paid or processed, never where
const NOISE = set('POS DEBIT CREDIT CARD PURCHASE PENDING AUTH AUTHORIZATION PREAUTH AUTHORIZED CHECKCARD VISA MASTERCARD SQ TST PP RECURRING US USA INC LLC WEB PPD CCD ACH DES INDN REF TRACE WWW COM HTTP HTTPS THE ON SIGNATURE CONTACTLESS TAP TERMINAL EXT');
// Shared by charges that have nothing else in common, so never enough on their own
const COMMON = set('PAYMENT PAYMENTS PYMT PMT PAY ONLINE MOBILE THANK YOU TRANSFER XFER XFR DEPOSIT WITHDRAWAL ATM CHECK BILL AUTOPAY FEE FROM TO FOR AND OF BANK ACCOUNT INTERNET ELECTRONIC ZELLE VENMO PAYPAL CASH APP REFUND RETURN');
const STATES = set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY');
const read = new Map();
// The words that say where: "SQ *JOES PIZZA 0412 DAYTON OH" is JOES PIZZA. What follows a store number is an
// address or a reference, and the word before a state at the end is its city.
export function words(line) {
  if (read.has(line)) return read.get(line);
  const all = String(line ?? '').toUpperCase().replace(/['’`.]/g, (c) => (c === '.' ? ' ' : '')).split(/[^A-Z0-9&]+/).filter(Boolean);
  const out = [];
  for (const w of all) {
    if (/\d/.test(w)) { if (out.some((x) => !COMMON.has(x))) break; continue; }
    if (w.length > 1 && !NOISE.has(w)) out.push(w);
  }
  if (out.length > 1 && STATES.has(out.at(-1))) { out.pop(); if (out.length > 1) out.pop(); }
  const got = out.length ? out : all; // nothing but numbers, like "76"
  if (read.size > 20000) read.clear();
  read.set(line, got);
  return got;
}
function edits(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
// Banks cut words off ("SUPERC") and misspell them differently
function word(a, b) {
  if (a === b) return 1;
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  if (s.length >= 3 && l.startsWith(s)) return 0.95;
  if (s.length < 5) return 0;
  const like = 1 - edits(a, b) / l.length;
  return like >= 0.8 ? like : 0;
}
export const ALIKE = 0.8;
// 0 to 1. Earlier words count more: the name comes first. A word on each side with no match on the other says these
// are two different things (AMAZON PRIME, AMAZON MKTPL), more than one line merely being longer does.
export function similar(p, q) {
  const a = words(p), b = words(q);
  if (!a.length || !b.length) return 0;
  const tells = (l) => l.some((w) => !COMMON.has(w));
  if (!tells(a) || !tells(b)) return 0;
  const ja = a.join(''), jb = b.join(''), [s, l] = ja.length < jb.length ? [ja, jb] : [jb, ja];
  if (ja === jb) return 1;
  if (s.length >= 5 && l.startsWith(s) && s.length / l.length >= 0.7) return 0.95; // WAL MART and WALMART, or one cut off
  const weight = (i) => 0.8 ** i, total = (x) => x.reduce((n, _, i) => n + weight(i), 0);
  const free = new Set(b.keys());
  let hit = 0, telling = false;
  a.forEach((w, i) => {
    let best = 0, at = -1;
    for (const j of free) { const x = word(w, b[j]); if (x > best) { best = x; at = j; } }
    if (at < 0) return;
    free.delete(at); hit += best * (weight(i) + weight(at)); telling ||= !COMMON.has(w);
  });
  if (!telling) return 0;
  const missed = a.length - (b.length - free.size);
  return (hit / (total(a) + total(b))) * (missed && free.size ? 0.85 : 1);
}

// ---------- a new charge's category ----------
// picks: [{ lines, amount, category, at }], what adults picked, with every wording each charge has had
export function learned(picks, { line, was = [], amount }) {
  let best = null;
  for (const p of picks) {
    if ((p.amount > 0) !== (amount > 0)) continue;
    const score = Math.round(Math.max(...p.lines.flatMap((x) => [line, ...was].map((y) => similar(x, y)))) * 100) / 100;
    if (score >= ALIKE && (!best || score > best.score || (score === best.score && p.at > best.at))) best = { score, at: p.at, category: p.category };
  }
  return best?.category ?? null;
}
const PAY = /\bPAYROLL\b|\bDIR(ECT)? ?DEP|\bSALARY\b|\bPAYCHECK\b/i;
const PERSON = /\bZELLE\b|\bVENMO\b|\bCASH ?APP\b|\bPAYPAL\b/i; // someone else's account, whatever it's called
const FEES = /\bFEES?\b|\bINTEREST\b|\bOVERDRAFT\b|\bFINANCE CHARGE|\bSERVICE CHARGE|\bSURCHARGE\b|\bINT CHARGE/i;
const CARD_PAID = /PAYMENT|PYMT|\bPMT\b|THANK YOU|AUTOPAY/i;
const PAYS_CARD = /CARDMEMBER SERV|(CARD|\bCRD\b) ?(AUTO ?PAY|PAYMENT|PYMT|PMT|EPAY)|CRCARDPMT|APPLECARD|(CAPITAL ONE|AMEX|DISCOVER|CITI|SYNCHRONY|BARCLAYCARD).*(PMT|PYMT|PAYMENT|EPAY|AUTOPAY)/i;
const LOAN = /\bLOAN\b|\bMORTGAGE\b|\bMTG\b|\bLN\b/i;
export const isPay = (line) => PAY.test(line);
// The name of the category the wording settles by itself, or null. kind: its account's
export function clear({ line, amount, kind }) {
  const l = String(line ?? '');
  if (amount > 0 && PAY.test(l)) return 'Direct Deposit';
  if (FEES.test(l)) return 'Fees & Interest';
  if (kind === 'loan' && amount > 0) return 'Loan Payment';
  if (kind === 'card') return amount > 0 && CARD_PAID.test(l) ? 'Card Payment' : null;
  if (isAtm(l, amount)) return 'Transfer'; // cash still in the house isn't spent
  if (PERSON.test(l)) return null;
  if (amount < 0 && PAYS_CARD.test(l)) return 'Card Payment';
  if (amount < 0 && LOAN.test(l)) return 'Loan Payment';
  if (/TRANSFER|TRNSFR|\bXFER\b|\bXFR\b/i.test(l)) return 'Transfer';
  if (amount > 0 && /\bDEPOSIT\b|\bDEP\b/i.test(l)) return 'Deposit';
  return null;
}

// ---------- pending, then posted ----------
export const POST_DAYS = 7;
const says = ({ pick: [p] = [] }) => JSON.stringify([p?.category, p?.parts]);
// Which charge each pending one that went away became, where the bank gave it a new number. gone and fresh:
// [{ id, line, was, amount, date, pick }], one account's; the wording, the amount or both may have changed.
// Returns Map(fresh id → the pending one). When two fit equally well and their picks differ, neither is taken.
export function became(gone, fresh) {
  const pairs = [];
  for (const f of fresh) for (const g of gone) {
    const days = daysBetween(g.date, f.date);
    if ((g.amount > 0) !== (f.amount > 0) || days < -1 || days > POST_DAYS) continue;
    const like = Math.max(...[g.line, ...(g.was ?? [])].map((x) => similar(x, f.line))), same = g.amount === f.amount;
    const near = Math.min(g.amount / f.amount, f.amount / g.amount); // of two alike, the nearer amount
    if (!same && like < ALIKE) continue;
    pairs.push({ f, g, score: Math.round(((same ? 2 : 0) + like - Math.abs(days) / 100 + near / 10) * 1000) });
  }
  pairs.sort((x, y) => y.score - x.score || x.f.id.localeCompare(y.f.id) || x.g.id.localeCompare(y.g.id));
  const out = new Map(), taken = new Set(), unsure = new Set();
  for (const { f, g, score } of pairs) {
    if (out.has(f.id) || unsure.has(f.id) || taken.has(g.id)) continue;
    const rivals = pairs.filter((x) => x.f === f && x.score === score && !taken.has(x.g.id));
    if (rivals.some((x) => says(x.g) !== says(g))) { unsure.add(f.id); continue; }
    out.set(f.id, g); taken.add(g.id);
  }
  return out;
}
