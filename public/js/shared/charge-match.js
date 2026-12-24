/* Which business a bank charge belongs to, from its wording (decisions 184, 190, 192): a charge takes the business
   whose charge descriptor its line contains, the longest one when several fit. Also what Add Business starts with, and
   whether two names are the same business. Plain functions shared by the app and the prototype; no records or screens.
   Plan: docs/plan/13-businesses-and-locations.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const M = (CC.charges = {});
  const parts = (s) => String(s ?? '').toUpperCase().replace(/['’`]/g, '').split(/[^A-Z0-9]+/).filter(Boolean);
  // Letters and numbers only: WAL-MART, WAL MART and Walmart are one
  M.squash = (s) => parts(s).join('');
  // Every charge is compared with every descriptor, so what a line comes to is kept
  const seen = new Map();
  const read = (line) => {
    if (!seen.has(line)) { if (seen.size > 20000) seen.clear(); const w = parts(line); seen.set(line, { all: w.join(''), at: starts(w) }); }
    return seen.get(line);
  };
  // Where the word starts in the squashed line, so ACE isn't found inside PALACE
  const starts = (words) => { const out = new Set(); let n = 0; for (const w of words) { out.add(n); n += w.length; } return out; };
  const MIN = 3; // a shorter descriptor would match nearly anything
  M.fits = (descriptor, line) => {
    const d = read(descriptor).all, { all, at } = read(line);
    if (d.length < MIN) return false;
    for (let i = all.indexOf(d); i >= 0; i = all.indexOf(d, i + 1)) if (at.has(i)) return true;
    return false;
  };
  // businesses: [{ id, words, online }]; lines: every wording the charge has had, so one that posts under other wording
  // keeps its business. Returns the business or null. Two that fit equally well: the first by id, on every phone alike.
  M.match = (businesses, lines) => {
    let best = null;
    for (const b of businesses) for (const d of [...(b.words || []), ...(b.online || [])]) {
      const n = M.squash(d).length;
      if ((!best || n > best.n || (n === best.n && b.id < best.b.id)) && lines.some((l) => M.fits(d, l))) best = { b, n };
    }
    return best?.b ?? null;
  };
  M.descriptors = (s) => [...new Map(String(s ?? '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean).map((x) => [M.squash(x), x])).values()];
  // One business's descriptors with another's added
  M.joined = (a, b) => { const add = (k) => M.descriptors([...(a[k] || []), ...(b[k] || [])].join(',')); return { words: add('words'), online: add('online') }; };
  // The first descriptor that would find nearly every charge, or ''
  M.tooShort = (list) => list.find((d) => M.squash(d).length < MIN) || '';

  const NOISE = new Set('POS DEBIT CREDIT CARD PURCHASE PENDING AUTH AUTHORIZED CHECKCARD VISA MASTERCARD SQ TST PP RECURRING WWW ACH PPD CCD WEB'.split(' '));
  const title = (s) => s.toLowerCase().replace(/(^|[\s&-])([a-z])/g, (x, a, b) => a + b.toUpperCase());
  // The bank's wording without what changes from charge to charge: "SQ *JOES PIZZA 0412 DAYTON OH" is JOES PIZZA.
  // { name, words, online }, to be corrected in the form
  M.suggest = (line) => {
    const all = String(line ?? '').toUpperCase().split(/[\s*]+/).filter(Boolean), keep = [];
    for (const w of all) {
      const bare = w.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, '');
      if (!bare || (!keep.length && NOISE.has(bare))) continue;
      if (/\d/.test(bare) || w.startsWith('#')) { if (keep.length) break; continue; }
      keep.push(bare);
    }
    const web = keep.find((w) => /\.(COM|NET|ORG)$/.test(w));
    if (web) return { name: title(web.replace(/^WWW\./, '').replace(/\.\w+$/, '')), words: [], online: [web.replace(/^WWW\./, '')] };
    const text = keep.join(' ') || String(line ?? '').toUpperCase().trim();
    return { name: title(text), words: text ? [text] : [], online: [] };
  };
})();
