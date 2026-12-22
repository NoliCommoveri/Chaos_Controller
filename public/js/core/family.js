// The family from one phone: setting it up, joining, adding and removing phones, the recovery code, and the
// people list. Talks to worker/src/family.js; the locking is family-keys.js.
// Plan: docs/plan/09-keys-and-phones.md
import * as c from './crypto.js';
import * as k from './family-keys.js';

const err = (code) => Object.assign(new Error(code), { code });
export const sixDigits = (d) => d.replace(/(...)/, '$1 ');

// Calls the server. Throws an Error whose code is the server's word for it, or 'offline'.
export function createApi({ fetch, base = '', token = () => null, onRemoved }) {
  return async (path, body, as) => {
    const sign = as ?? token();
    let res, out;
    try {
      res = await fetch(base + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(sign ? { Authorization: `Bearer ${sign}` } : {}) } });
      out = await res.json();
    } catch { throw err('offline'); }
    if (res.ok) return out;
    if (out.error === 'removed' && !as) await onRemoved?.();
    throw err(out.error ?? 'server_error');
  };
}

export function createFamily({ db, phone, api }) {
  let look = null; // the server's last answer: members, phones, key numbers
  const f = {
    look: () => look,
    epoch: () => look?.epoch ?? 0,
    load: async () => { look = (await db.get('meta', 'family')) ?? null; },
    async refresh() {
      const got = await api('/api/family');
      if (!phone.isOpen()) return look;
      const rings = Object.fromEntries(Object.entries(phone.rings).map(([n, r]) => [n, { version: r.version, keys: new Map(r.keys) }]));
      const before = JSON.stringify(Object.entries(rings).map(([n, r]) => [n, r.version]));
      await k.takeKeys(got, phone.me.deviceKeys.privateKey, rings);
      if (JSON.stringify(Object.entries(rings).map(([n, r]) => [n, r.version])) !== before) await phone.saveRings(rings);
      if (got.me.role !== phone.me.role) await phone.save({ role: got.me.role });
      look = got;
      await db.put('meta', 'family', got);
      return look;
    },

    // ---------- setup ----------
    // `made` is kept by the caller for another try. If the server saved the family but its answer was lost, the
    // recovery code just made opens it, so nobody is ever locked out of a family that exists.
    make: k.newFamily,
    async setUp(pin, made, code, tried) {
      let at;
      try { at = await api('/api/setup', { ...made.send, code }); } catch (e) {
        if (e.code !== 'already_set_up' || !tried) throw e;
        const found = await f.findCode(made.recoveryText);
        at = await f.restore(pin, found, found.members[0].id);
        await phone.keepSheet(made.recoveryText);
        return at;
      }
      await phone.setUp(pin, { ...at, rings: made.rings, familyId: made.familyId, deviceKeys: made.deviceKeys, role: 'adult' });
      await phone.keepSheet(made.recoveryText);
    },

    // ---------- joining, on the new phone ----------
    // The request is kept on this phone, so closing the app while it waits loses nothing.
    joining: () => db.get('meta', 'joining'),
    async ask() {
      let j = await f.joining();
      if (!j) { const deviceKeys = await c.newDeviceKeyPair(); j = { deviceKeys, publicKey: await c.exportPublicKey(deviceKeys.publicKey) }; }
      if (!j.token) { Object.assign(j, await api('/api/phones/join', { publicKey: j.publicKey })); await db.put('meta', 'joining', j); }
      return sixDigits(await k.joinDigits(j.publicKey, j.familyId));
    },
    cancelJoin: () => db.del('meta', 'joining'),
    // null while it waits; what setUp needs once an adult has approved it
    async approved() {
      const j = await f.joining(), got = await api('/api/family', null, j.token);
      return got.waiting ? null : { rings: await k.takeKeys(got, j.deviceKeys.privateKey, {}), familyId: got.familyId, member: got.me.member, phone: got.me.phone, role: got.me.role, token: j.token, deviceKeys: j.deviceKeys };
    },
    async finishJoin(pin, ready) { await phone.setUp(pin, ready); await f.cancelJoin(); },

    // ---------- adding and removing phones, on an adult's phone ----------
    openAdding: () => api('/api/phones/open', {}),
    async waiting() {
      const [w] = (await api('/api/phones/waiting')).waiting;
      return w ? { ...w, digits: sixDigits(await k.joinDigits(w.publicKey, phone.me.familyId)) } : null;
    },
    approve: (w, member) => fresh(async () => api('/api/phones/approve', await k.approval(phone.rings, look, w, member))),
    decline: (w) => api('/api/phones/refuse', { phone: w.id }),
    remove: (id) => fresh(async () => {
      if (!look.phones.some((p) => p.id === id)) return; // the other adult already did
      const { next, send } = await k.removalKeys(phone.rings, look, id);
      await api('/api/phones/remove', send);
      await phone.saveRings(next);
    }),
    addMember: async (role) => { let member; await fresh(async () => { ({ member } = await api('/api/members', { role, epoch: look.epoch })); }); return member; },

    // The same, for a step that moves what they own too (money.setRole)
    roleSend: (member, role) => k.roleChange(phone.rings, look, member, role),
    setRole: (member, role) => fresh(async () => {
      if (look.members.find((m) => m.id === member)?.role === role) return; // the other adult already did
      await api('/api/members/role', await k.roleChange(phone.rings, look, member, role));
    }),

    // ---------- the recovery code ----------
    // Shown first; the old code keeps working until useCode, once the new one is written down.
    showCode: () => c.formatRecoveryKey(c.newRecoveryKey()),
    useCode: (text) => fresh(async () => { await api('/api/recovery', (await k.replaceRecoveryCode(phone.rings, look, text)).send); }),
    async findCode(text) {
      let bytes;
      try { bytes = c.parseRecoveryKey(text); } catch { throw err('wrong_code'); }
      const found = await api('/api/recover', { lookup: await c.recoveryAuth(bytes) });
      const rings = await k.ringsFromCode(text, found);
      const people = [];
      for (const r of found.people) try { people.push({ ...(await k.openRecord(rings, r)), id: r.id }); } catch { /* skipped */ }
      return { ...found, text, rings, lookup: await c.recoveryAuth(bytes), people: people.filter((p) => p.active !== false) };
    },
    // A new phone from the code: it joins as that adult's
    async restore(pin, found, member) {
      const deviceKeys = await c.newDeviceKeyPair(), publicKey = await c.exportPublicKey(deviceKeys.publicKey);
      const join = async (x) => api('/api/recover/phone', { lookup: x.lookup, member, epoch: x.epoch, publicKey, wraps: await k.wrapsFor(x.rings, 'adult', publicKey, x.familyId) });
      const at = await join(found).catch(async (e) => { if (e.code !== 'look_again') throw e; found = await f.findCode(found.text); return join(found); });
      await phone.setUp(pin, { ...at, rings: found.rings, familyId: found.familyId, deviceKeys, role: 'adult' });
    },
  };
  // A change to who holds keys, made from the newest look; once more if another phone got there first
  async function fresh(change) {
    await f.refresh();
    try { await change(); } catch (e) {
      if (e.code !== 'look_again') throw e;
      await f.refresh();
      await change();
    }
    await f.refresh();
  }
  return f;
}
