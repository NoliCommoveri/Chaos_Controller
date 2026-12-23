// Who may change what. One line per kind of record: which keys may lock it, whether it has owners, and
// what a kid's phone may do with it. Anything not listed is refused. Adults may change everything, except
// that app usage is saved only by the phone's own person. The Worker sees kinds, owners and who, never
// contents. Approved by Jen (decisions 140, 141). Plan: docs/plan/10-write-rules-and-history.md
const F = ['family'], K = ['kidsMoney'], M = ['money'], KM = ['kidsMoney', 'money'], ANY = ['family', 'kidsMoney', 'money'];

// me: the sender's member number; rec: what they sent; cur: what is saved; isKid(member)
const own = ({ me, cur }) => cur.added_by === me;
const forMe = ({ me, rec }) => rec.owners.length === 1 && rec.owners[0] === me;
const mine = ({ me, cur }) => cur.owners.includes(me);
const yes = () => true;
const OWN = { add: yes, change: own };

export const KINDS = {
  person: { keys: F },
  // money
  account: { keys: KM, owners: true, kidOwned: 'kidsMoney' },
  bankLink: { keys: M },
  category: { keys: K },
  transaction: { keys: KM, owners: true, kidOwned: 'kidsMoney',
    // Hand-typed by a kid on an account they own. Bank entries are saved by an adult's phone, so they stay read only.
    kid: { add: ({ me, rec }) => rec.owners.includes(me), change: (x) => mine(x) && x.isKid(x.cur.added_by),
      // Put on another account they own, which may have other owners beside them
      reown: ({ me, rec }) => rec.owners.includes(me) } },
  bill: { keys: KM }, billFunding: { keys: M }, billPayment: { keys: KM }, billPaymentAccount: { keys: M },
  // moves: an adult may move it to the other key, with its history; Kids can see is which key it has (decision 189)
  business: { keys: KM, moves: true }, businessTotal: { keys: KM }, location: { keys: KM, moves: true }, locationVisit: { keys: M },
  job: { keys: M }, paycheck: { keys: M }, payday: { keys: K }, shift: { keys: F }, shiftExtra: { keys: M },
  promotion: { keys: M }, rewardBalance: { keys: M }, limit: { keys: M },
  // family
  event: { keys: F, kid: OWN },
  logType: { keys: F },
  log: { keys: F, kid: OWN },
  logMoney: { keys: M },
  meal: { keys: F, kid: OWN },
  dinner: { keys: F, kid: OWN },
  chore: { keys: F, owners: true },
  choreCompletion: { keys: F, owners: true, kid: { add: forMe, change: own } },
  profileQuestion: { keys: F, kid: OWN },
  profileAnswer: { keys: F, owners: true, kid: { add: forMe, change: mine } },
  giftNote: { keys: F, owners: true, kid: { add: ({ me, rec }) => !rec.owners.includes(me), change: own } },
  gameRound: { keys: F, kid: { add: yes } },
  gameGuess: { keys: F, kid: { add: yes } },
  providerDetail: { keys: M }, call: { keys: M },
  appUsage: { keys: ['family', 'money'], owners: true, kidOwned: 'family', ownPhone: true, kid: { add: forMe, change: mine } },
  appCategory: { keys: F },
  // shared: locked with the same key as what they point at
  reminder: { keys: ANY, owners: true, kid: { change: mine } },
  // Taken back only while it waits: once an adult answers, the adult is who last changed it.
  suggestion: { keys: ANY, owners: true, kid: { add: forMe, change: ({ me, cur }) => cur.added_by === me && cur.changed_by === me } },
  attachment: { keys: ANY },
};

// The key a record's owners give it, for the kinds locked that way
export const keyFor = ({ kind, owners }, isKid) => (owners.some(isKid) ? KINDS[kind].kidOwned : 'money');

const sameList = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// Why a change is refused, or null when it's allowed.
export function refusal({ me, role, rec, cur, isKid }) {
  const rule = Object.hasOwn(KINDS, rec.kind) ? KINDS[rec.kind] : null;
  if (!rule || !rule.keys.includes(rec.key)) return 'not_allowed';
  if (rec.owners.length && !rule.owners) return 'not_allowed';
  if (cur && cur.kind !== rec.kind) return 'not_allowed';
  if (role === 'kid') {
    if (rec.key === 'money' || cur?.key_name === 'money') return 'not_allowed';
    if (rec.deleted || cur?.deleted) return 'not_allowed'; // kids' phones archive, never delete
    if (cur && !sameList(cur.owners, rec.owners) && !rule.kid?.reown?.({ me, rec })) return 'not_allowed';
    if (!rule.kid?.[cur ? 'change' : 'add']?.({ me, rec, cur, isKid })) return 'not_allowed';
  }
  // Moves with its whole history, in one step of its own (move.js); a deleted one has nothing left to move
  if (cur && !cur.deleted && cur.key_name !== rec.key) return 'other_key';
  // Adults may delete any saved record. That nothing points at a money record is the phone's check: links are locked (decision 150).
  if (rec.deleted && !cur) return 'not_allowed';
  if (rule.ownPhone && !forMe({ me, rec })) return 'not_allowed';
  // The key follows the owners: a kid's own account is locked so kids can read it, an adult's so they can't.
  if (rule.kidOwned && !rec.owners.length) return 'not_allowed';
  // A new one from an adult's phone that hadn't heard of a role change is locked again and sent again
  if (rule.kidOwned && keyFor(rec, isKid) !== rec.key) return role === 'adult' && (!cur || cur.deleted) ? 'wrong_key' : 'not_allowed';
  return null;
}
