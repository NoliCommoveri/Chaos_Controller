// This phone: who it belongs to, its keys while it's open, and how it unlocks. A key made here (the phone key)
// locks the family's keys on this phone; the PIN, the fingerprint and the staying-open pass each lock the phone
// key, so new family keys can arrive without a PIN being typed. No key is ever stored unlocked; the only thing
// kept readable is what the lock screen shows, this person's name and color. After Lifehack's unlock.js. Plan: docs/plan/09-keys-and-phones.md (Unlocking a phone)
import * as c from './crypto.js';

export const LOCK_DEFAULT = 60;
const PRF_SALT = new TextEncoder().encode('chaos-unlock-v1'); // fixed: the same secret at every unlock
const code = (what, more = {}) => Object.assign(new Error(what), { code: what, ...more });
const dayOf = (ms) => new Date(ms).toDateString();

// Away long enough to lock? 'day' locks once the phone's date changes (decision 90).
export const lockDue = ({ after, leftAt, now }) => (after === 'day' ? dayOf(leftAt) !== dayOf(now) : now - leftAt > Number(after) * 60000);

export function createPhone({ db, now = () => Date.now(), rounds = c.PIN_ROUNDS }) {
  const p = { me: null, rings: null };
  let phoneKey = null;
  const save = (more) => { p.me = { ...p.me, ...more }; return db.put('meta', 'phone', p.me); };

  // ---------- the family's keys, locked with the phone key ----------
  const label = (name) => `ring:${p.me.familyId}:${name}`;
  async function lockRings(key, rings, familyId) {
    const out = {};
    for (const [name, ring] of Object.entries(rings)) {
      const keys = {};
      for (const [n, k] of ring.keys) keys[n] = await c.wrapPreviousKey(key, k, `ring:${familyId}:${name}`, n);
      out[name] = { version: ring.version, keys };
    }
    return out;
  }
  async function open(key) {
    const rings = {};
    for (const [name, ring] of Object.entries(p.me.rings)) {
      const keys = new Map();
      for (const [n, k] of Object.entries(ring.keys)) keys.set(Number(n), await c.unwrapPreviousKey(key, k, label(name), Number(n)));
      rings[name] = { version: ring.version, keys };
    }
    phoneKey = key; p.rings = rings;
    const stayKey = await c.newStayKey();
    await db.put('meta', 'stay', { stayKey, wrap: await c.wrapHouseholdKey(stayKey, key, 'stay'), leftAt: now() });
  }
  async function pinLock(pin, key) {
    const salt = c.randomBytes(16);
    return { salt: c.b64(salt), rounds, pinWrap: await c.wrapHouseholdKey(await c.pinWrappingKey(pin, salt, rounds), key, 'pin'), fails: 0, until: 0 };
  }
  async function openPin(pin) {
    const me = p.me;
    return c.unwrapHouseholdKey(await c.pinWrappingKey(pin, c.unb64(me.salt), me.rounds), me.pinWrap, 'pin');
  }

  const missed = () => { const fails = p.me.fails + 1; return save({ fails, until: fails >= 5 ? now() + 60000 * 2 ** (fails - 5) : 0 }); };

  return Object.assign(p, {
    load: async () => { p.me = (await db.get('meta', 'phone')) ?? null; return p.me; },
    isOpen: () => Boolean(p.rings),
    save,
    // Everything a new phone keeps, saved in one step: a phone is either set up or it isn't.
    async setUp(pin, { rings, familyId, member, phone, token, deviceKeys, role }) {
      const key = await c.newHouseholdKey();
      p.me = { familyId, member, phone, token, deviceKeys, role, deviceId: c.b64(c.randomBytes(9)), rings: await lockRings(key, rings, familyId), ...(await pinLock(pin, key)) };
      await db.put('meta', 'phone', p.me);
      await open(key);
    },
    // The recovery code on a phone that's already the family's: a new PIN, everything else kept.
    async newPin(pin, rings) {
      const key = await c.newHouseholdKey();
      await save({ rings: await lockRings(key, rings, p.me.familyId), ...(await pinLock(pin, key)), prfWrap: null, credId: null });
      await db.del('meta', 'sheet'); // was locked with the old phone key
      await open(key);
    },
    // The name and color the lock screen shows
    who: () => p.me?.who ?? null,
    async keepWho({ name, color }) { if (p.me.who?.name !== name || p.me.who?.color !== color) await save({ who: { name, color } }); },
    saveRings: async (rings) => { p.rings = rings; await save({ rings: await lockRings(phoneKey, rings, p.me.familyId) }); },

    // ---------- PIN: 5 tries, then 1 minute, doubling; after 10 only the fingerprint or the recovery code ----------
    pinState: () => ({ fails: p.me.fails, blocked: p.me.fails >= 10, waitMs: Math.max(0, p.me.until - now()) }),
    async unlockPin(pin) {
      const w = p.pinState();
      if (w.blocked || w.waitMs) throw code('PIN_WAIT');
      let key;
      try { key = await openPin(pin); } catch { await missed(); throw code('PIN_WRONG'); }
      if (p.me.fails) await save({ fails: 0, until: 0 });
      await open(key);
    },
    // Wrong tries here count like those on the lock screen
    async changePin(old, pin) {
      const w = p.pinState();
      if (w.blocked || w.waitMs) throw code('PIN_WAIT');
      try { await openPin(old); } catch { await missed(); throw code('PIN_WRONG'); }
      await save(await pinLock(pin, phoneKey));
    },

    // ---------- fingerprint: a passkey on this phone whose secret locks the phone key ----------
    hasFinger: () => Boolean(p.me?.prfWrap),
    canFinger: async () => Boolean(globalThis.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.()),
    // False when this phone's fingerprint can't lock a key: the PIN stays the only way in
    async addFinger(name) {
      const cred = await navigator.credentials.create({ publicKey: {
        rp: { name: 'Carson Chaos Controller' }, user: { id: c.randomBytes(16), name, displayName: name }, challenge: c.randomBytes(32),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
        extensions: { prf: { eval: { first: PRF_SALT } } } } });
      const prf = cred.getClientExtensionResults().prf, credId = c.b64(cred.rawId);
      const secret = prf?.results?.first ? new Uint8Array(prf.results.first) : prf?.enabled ? await askFinger(credId) : null;
      if (!secret) return false;
      await save({ credId, prfWrap: await c.wrapHouseholdKey(await c.prfWrappingKey(secret), phoneKey, 'prf') });
      return true;
    },
    dropFinger: () => save({ credId: null, prfWrap: null }),
    async unlockFinger() {
      const secret = await askFinger(p.me.credId);
      if (!secret) throw code('NO_FINGER');
      const key = await c.unwrapHouseholdKey(await c.prfWrappingKey(secret), p.me.prfWrap, 'prf');
      if (p.me.fails) await save({ fails: 0, until: 0 });
      await open(key);
    },

    // ---------- staying open ----------
    lockAfter: () => p.me?.lockAfter ?? LOCK_DEFAULT,
    async left() { const s = await db.get('meta', 'stay'); if (s && p.rings) await db.put('meta', 'stay', { ...s, leftAt: now() }); },
    // Coming back: true if it's still open or may open again, false once it's locked
    async back() {
      const s = await db.get('meta', 'stay');
      if (!s || lockDue({ after: p.lockAfter(), leftAt: s.leftAt, now: now() })) { await p.lock(); return false; }
      if (p.rings) { await p.left(); return true; }
      try { await open(await c.unwrapHouseholdKey(s.stayKey, s.wrap, 'stay')); return true; } catch { await p.lock(); return false; }
    },
    async lock() { p.rings = null; phoneKey = null; await db.del('meta', 'stay'); },

    // The first recovery code, kept locked until someone says it's written down, so closing the app can't lose it
    keepSheet: async (text) => db.put('meta', 'sheet', await c.encryptRecord(phoneKey, { text }, 'sheet')),
    sheet: async () => { const s = await db.get('meta', 'sheet'); return s && phoneKey ? (await c.decryptRecord(phoneKey, s, 'sheet')).text : null; },
    dropSheet: () => db.del('meta', 'sheet'),
  });

  async function askFinger(credId) {
    const a = await navigator.credentials.get({ publicKey: { challenge: c.randomBytes(32), allowCredentials: [{ type: 'public-key', id: c.unb64(credId) }], userVerification: 'required', extensions: { prf: { eval: { first: PRF_SALT } } } } });
    const r = a.getClientExtensionResults().prf?.results?.first;
    return r ? new Uint8Array(r) : null;
  }
}
