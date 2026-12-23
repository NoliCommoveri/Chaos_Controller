/* What Businesses, a business's details and its form look like, the field other forms pick one with, and what a charge
   and an Eating Out night offer an adult, shared by the app and the prototype. A business: { id, name, phone, web,
   category, words (in-store charge descriptors), online, kids, mark (its color) }. Each side finds the records and
   saves them; which charge belongs to which is js/shared/charge-match.js.
   Plan: docs/plan/13-businesses-and-locations.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui, charges: M } = CC, V = (CC.views ||= {}), { field, select } = V.accounts;
  const B = (V.businesses = {});
  const FIRST = 12; // before Show More, to stay under 1250px (decision 84)
  const COLORS = ['#2a7de1', '#d9283a', '#18b876', '#7b3fe4', '#f08a1c', '#1f8a8a', '#7a2a4a', '#3a4a7a'];

  // Its color comes from its name when none is kept
  B.color = (b) => b.mark || COLORS[[...b.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
  B.mark = (b) => ui.mark(b.name, B.color(b));
  B.sorted = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  B.named = (list, name) => list.find((b) => M.squash(b.name) === M.squash(name) && M.squash(name));

  // list: sorted; cat(id): a category's name. st: { q, more }, what the screen remembers
  B.list = (list, cat, st) => {
    const q = (st.q || '').trim().toLowerCase(), sq = M.squash(q);
    const l = list.filter((b) => !q || b.name.toLowerCase().includes(q) || (sq && [...(b.words || []), ...(b.online || [])].some((w) => M.squash(w).includes(sq))));
    if (!l.length) return ui.empty(list.length ? 'search' : 'store', 'No businesses');
    const shown = st.more || q ? l : l.slice(0, FIRST);
    return `<div class="rows">${shown.map((b) => ui.row({ lead: B.mark(b), title: `${ui.esc(b.name)}${b.kids ? '' : ` <span class="tag">${ui.ic('eyeoff')}Adults only</span>`}`, sub: ui.esc(cat(b.category) || ''), act: 'biz', attrs: `data-id="${ui.esc(b.id)}"` })).join('')}</div>
      ${l.length > shown.length ? '<button class="btn s w tap" type="button" id="moreBiz" data-morebiz>Show More</button>' : ''}`;
  };
  B.right = `<button class="ib tap" type="button" id="addBiz" aria-label="Add business">${ui.ic('plus')}</button>`;
  B.screen = (list, cat, st) => `<label class="search">${ui.ic('search')}<input id="bizQ" type="search" placeholder="Search businesses..." value="${ui.esc(st.q || '')}" aria-label="Search businesses" autocomplete="off"></label>
    <div id="bizList">${B.list(list, cat, st)}</div>`;
  B.bind = (m, list, cat, st, onOpen) => {
    const box = m.querySelector('#bizList');
    const draw = () => { box.innerHTML = B.list(list, cat, st); rows(); };
    const rows = () => {
      box.querySelectorAll('[data-act=biz]').forEach((b) => b.addEventListener('click', () => onOpen(b.dataset.id)));
      box.querySelector('[data-morebiz]')?.addEventListener('click', () => { const n = box.querySelectorAll('.row').length; st.more = true; draw(); box.querySelectorAll('.row')[n]?.focus({ preventScroll: true }); });
    };
    m.querySelector('#bizQ').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
    rows();
  };

  const site = (web) => (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]\S*)?$/.test(web) ? `<a href="https://${ui.esc(web)}" target="_blank" rel="noopener noreferrer">${ui.esc(web)}</a>` : ui.esc(web));
  B.rows = (list) => `<div class="card pad"><dl class="kv">${list.filter(Boolean).map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl></div>`;
  // more: rows after these
  B.detail = (b, cat, more = []) => B.rows([
    b.phone && ['Phone', `<a href="tel:${ui.esc(b.phone.replace(/[^\d+*#]/g, ''))}">${ui.esc(b.phone)}</a>`], b.web && ['Website', site(b.web)], ['Category', ui.esc(cat(b.category) || 'None')],
    ['In-store charge descriptor', ui.esc((b.words || []).join(', ')) || 'None'], ['Online charge descriptor', b.alwaysOnline ? 'Always online' : ui.esc((b.online || []).join(', ')) || 'None'],
    ['Kids can see', b.kids ? 'On' : 'Off'], ...more]);

  // b: the one being changed, or what a new one starts with. existing: businesses a charge may belong to instead, by
  // which the charge's descriptor is added to one already on the list. extra: more fields, under the descriptors.
  B.fields = ({ b, cats, existing, extra = '' }) => `${existing?.length ? select('bzSame', 'Existing business', [['', 'None'], ...B.sorted(existing).map((x) => [x.id, x.name])], '') : ''}
    <div class="fields" data-new>${field('bzName', 'Name', b?.name)}
      ${field('bzPhone', 'Phone', b?.phone, 'type="tel" autocomplete="off"')}
      ${field('bzWeb', 'Website', b?.web, 'type="text" inputmode="url" autocomplete="off" autocapitalize="off"')}
      ${select('bzCat', 'Category', [['', 'None'], ...cats], b?.category || '')}</div>
    ${field('bzWords', 'In-store charge descriptor', (b?.words || []).join(', '), 'type="text" autocomplete="off" autocapitalize="characters"')}
    <div class="fields" data-online>${field('bzOnline', 'Online charge descriptor', (b?.online || []).join(', '), 'type="text" autocomplete="off" autocapitalize="characters"')}</div>
    <div class="fields" data-new>${extra}<div class="card pad">${ui.kidsSwitch('new', b?.kids ?? true)}</div></div>`;
  B.bindFields = (body, label = 'Add Business') => body.querySelector('#bzSame')?.addEventListener('change', (e) => {
    const same = !!e.target.value;
    body.querySelectorAll('[data-new]').forEach((x) => { x.hidden = same; });
    body.querySelector('[data-save]').innerHTML = same ? 'Save' : `${ui.ic('plus')}${label}`;
    body.querySelector('[data-err]').textContent = '';
  });
  // all: the ones in use; b: the one being changed. { error }, or { value }, or, for one already on the list,
  // { same: that one, value: its descriptors with these added }
  B.read = (body, all, b) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), same = all.find((x) => x.id === body.querySelector('#bzSame')?.value);
    const words = M.descriptors(val('bzWords')), online = body.querySelector('[data-online]').hidden ? [] : M.descriptors(val('bzOnline'));
    const short = M.tooShort([...words, ...online]);
    if (!same && !val('bzName')) return { error: 'Name is required' };
    if (!same && all.some((x) => x.id !== b?.id && x.name.toLowerCase() === val('bzName').toLowerCase())) return { error: 'Name is already in use' };
    if (short) return { error: `Charge descriptor is too short: ${short}` };
    for (const d of [...words, ...online]) {
      const other = all.find((x) => x.id !== b?.id && x !== same && [...(x.words || []), ...(x.online || [])].some((w) => M.squash(w) === M.squash(d)));
      if (other) return { error: `${d} is already in use by ${other.name}` };
    }
    if (same) return words.length || online.length ? { same, value: M.joined(same, { words, online }) } : { error: 'Charge descriptor is required' };
    return { value: { name: val('bzName'), phone: val('bzPhone') || undefined, web: val('bzWeb').replace(/^https?:\/\//i, '').replace(/\/$/, '') || undefined, category: val('bzCat') || undefined, words, online, kids: body.querySelector('[data-kids]').checked } };
  };

  // ---------- picking one in another form ----------
  // A list to pick from, with a field for the name of one that isn't on it. list: [{ id, name }]; cur: its id; typed: the
  // name as typed; none: what the first choice says when it may be left out; other: what the choice to type one says.
  // first: ids listed above the rest, under `heading`
  B.pick = ({ id, label, list, cur = '', typed = '', none, other, typedLabel = 'Name', first, heading }) => {
    const opt = (x) => `<option value="${ui.esc(x.id)}"${x.id === cur ? ' selected' : ''}>${ui.esc(x.name)}</option>`, l = B.sorted(list), top = first ? l.filter((x) => first.includes(x.id)) : [];
    const own = other && !cur && (typed || none === undefined);
    return `<label class="field"><span>${label}</span><select id="${id}">${none === undefined ? '' : `<option value="">${none}</option>`}${other ? `<option value="+"${own ? ' selected' : ''}>${other}</option>` : ''}${top.length ? `<optgroup label="${heading}">${top.map(opt).join('')}</optgroup><optgroup label="Other">${l.filter((x) => !top.includes(x)).map(opt).join('')}</optgroup>` : l.map(opt).join('')}</select></label>
      ${other ? `<div class="fields" data-typed="${id}"${own ? '' : ' hidden'}>${field(id + 'New', typedLabel, typed)}</div>` : ''}`;
  };
  B.bindPick = (body, id) => {
    const s = body.querySelector('#' + id), box = body.querySelector(`[data-typed="${id}"]`);
    if (box) s.addEventListener('change', () => { box.hidden = s.value !== '+'; if (!box.hidden) box.querySelector('input').focus(); });
  };
  // { business: its id } or { typed: a name }; a name that's on the list is that business
  B.readPick = (body, id, list) => {
    const v = body.querySelector('#' + id).value;
    if (v !== '+') return { business: v || undefined };
    const typed = body.querySelector(`#${id}New`).value.trim(), known = typed && B.named(list, typed);
    return known ? { business: known.id } : { typed };
  };

  B.addButton = `<button class="btn s w tap" type="button" data-addbiz>${ui.ic('plus')}Add Business</button>`;
})();
