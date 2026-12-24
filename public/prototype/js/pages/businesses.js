/* Businesses (adults only), from a tile on Money: everyone the family shops with, eats at, pays, calls or works for, in
   one list (decisions 186, 191). The one form for a business opens from here, from Retailer Totals and Providers filled
   in with what they are, and from a charge or an Eating Out night with no business (decisions 192, 193). Also the field
   other forms pick a business with. What it looks like is public/js/shared/views-businesses.js.
   Plan: docs/plan/13-businesses-and-locations.md */
(() => {
  const CC = globalThis.CC;
  const { ui, charges: M } = CC;
  const B = CC.views.businesses, X = CC.views.transactions;
  const KINDS = Object.keys(CC.PROVIDERS);

  const all = (c) => B.sorted(c.data.businesses.filter((b) => c.v.adult || b.kids));
  const cat = (c) => (id) => CC.find(c.data, 'category', id)?.name;
  const slug = (data, name) => { const s = name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'business'; return CC.find(data, 'business', s) ? `${s}-${Date.now()}` : s; };

  // Coming and past nights whose typed place is on the list now name the business; returns the undo
  CC.linkPlaces = (data) => {
    const undo = data.dinners.filter((d) => d.out && d.place && !d.business).map((d) => [d, d.place, B.named(data.businesses.filter((b) => b.kids), d.place)]).filter(([, , b]) => b)
      .map(([d, place, b]) => { d.business = b.id; delete d.place; return () => { delete d.business; d.place = place; }; });
    return () => undo.forEach((f) => f());
  };

  const sw = (id, label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" id="${id}"${on ? ' checked' : ''}><i aria-hidden="true"></i></label>`;
  // Adding a business, or changing b. from: what a new one starts with: { name, words, online, kind, retailer, category,
  // kids }, and charge: true when it's from one, which may belong to a business already on the list
  CC.businessForm = (c, b, from = {}) => {
    const F = CC.form, { data } = c, item = b && { kind: 'business', rec: b }, now = b || from;
    const d = (b && data.providerDetails[b.id]) || {}, at = b && data.locations.find((l) => l.business === b.id);
    const extra = `<div class="card pad fields">${sw('bzAlways', 'Always online', now.alwaysOnline)}${sw('bzRet', 'In Retailer Totals', now.retailer)}${sw('bzConv', 'Convenience Run', now.convenience)}${sw('bzQuick', 'Quick log button', !!b && data.quickButtons.includes(b.id))}</div>
      ${F.select('bzKind', 'Provider', [['', 'None'], ...KINDS], now.kind || '')}
      <div class="fields" id="bzProv"${now.kind ? '' : ' hidden'}>${F.text('bzAddr', 'Address', at?.address)}${F.text('bzPolicy', 'Policy or account number', d.policy)}${F.date('bzRenews', 'Renews', d.renews)}${F.who('bzCovers', 'Covers', data.people, d.covers || [])}</div>`;
    c.app.sheet(b ? `Edit ${ui.esc(b.name)}` : 'Add Business', B.fields({ b: now, cats: X.sortedCats(data.categories).map((x) => [x.id, x.name]), existing: from.charge && data.businesses, extra }) + F.save(item, c, 'Add Business'), (body) => {
      const on = (id) => body.querySelector('#' + id).checked, online = body.querySelector('[data-online]');
      const always = () => { online.hidden = on('bzAlways'); };
      body.querySelector('#bzAlways').addEventListener('change', always); always();
      body.querySelector('#bzKind').addEventListener('change', (e) => { body.querySelector('#bzProv').hidden = !e.target.value; });
      B.bindFields(body); F.bindWho(body, 'bzCovers');
      F.bindSave(body, c, item, (val) => {
        const { error, same, value } = B.read(body, data.businesses, b);
        if (error) return error;
        if (same) { F.change(c, same, value); return; }
        const kind = val('bzKind') || undefined, id = b ? b.id : slug(data, value.name);
        if (on('bzRet') && !value.words.length && !value.online.length) return 'Charge descriptor is required';
        if (kind && !value.phone) return 'Phone is required';
        const n = { ...value, alwaysOnline: on('bzAlways') || undefined, retailer: on('bzRet') || undefined, convenience: on('bzConv') || undefined, kind, ...(b && kind !== b.kind && { icon: undefined }) };
        const was = { details: data.providerDetails, locations: data.locations, quick: data.quickButtons };
        if (kind) {
          data.providerDetails = { ...was.details, [id]: { ...d, policy: val('bzPolicy') || undefined, renews: val('bzRenews') || undefined, covers: F.chosen(body, 'bzCovers') } };
          const address = val('bzAddr');
          if (at && address !== at.address) data.locations = data.locations.map((l) => (l === at ? { ...at, address } : l));
          else if (!at && address) data.locations = [...data.locations, { id: 'loc' + Date.now(), business: id, address }];
        }
        if (on('bzQuick') !== was.quick.includes(id)) data.quickButtons = on('bzQuick') ? [...was.quick, id] : was.quick.filter((x) => x !== id);
        let nights = () => {};
        const back = () => { nights(); data.providerDetails = was.details; data.locations = was.locations; data.quickButtons = was.quick; };
        if (b) F.change(c, b, n, 'Saved', back); else F.add(c, data.businesses, { id, ...n }, 'Business added', back);
        nights = CC.linkPlaces(data); c.app.refresh();
      });
    });
  };
  CC.openBusiness = (c, id) => {
    const { data } = c, b = CC.find(data, 'business', id), at = data.locations.filter((l) => l.business === b.id);
    c.app.sheet(ui.esc(b.name), B.detail(b, cat(c), [b.kind && ['Provider', b.kind], ...at.map((l) => ['Location', ui.esc(l.address || CC.nameOf(l))]), b.retailer && ['In Retailer Totals', 'On'], b.convenience && ['Convenience Run', 'On'], data.quickButtons.includes(b.id) && ['Quick log button', 'On']]), null, () => CC.businessForm(c, b));
  };

  // ---------- the field another form picks one with ----------
  // o: { label, cur, none }. One that isn't on the list is added by its name when that form is saved.
  CC.bizField = (c, id, o) => B.pick({ id, list: all(c), other: 'Add Business', typedLabel: 'Business name', ...o });
  // { id, undo } or { error }; make: what a new one starts with
  CC.bizPicked = (c, body, id, make = {}) => {
    const { business, typed } = B.readPick(body, id, c.data.businesses);
    if (typed === undefined) return { id: business, undo: () => {} };
    if (!typed) return { error: 'Business name is required' };
    const b = { id: slug(c.data, typed), name: typed, words: [], online: [], kids: true, ...make }, l = c.data.businesses;
    l.push(b);
    return { id: b.id, undo: () => { l.splice(l.indexOf(b), 1); } };
  };

  CC.pages.businesses = {
    tab: 'money',
    back: 'money',
    title: 'Businesses',
    adultOnly: true,
    right: () => B.right,
    render: (c) => B.screen(all(c), cat(c), c.st),
    bind(m, c) {
      B.bind(m, all(c), cat(c), c.st, (id) => CC.openBusiness(c, id));
      document.getElementById('addBiz')?.addEventListener('click', () => CC.businessForm(c));
    },
  };
  CC.visibleBusinesses = all;
  CC.diningIds = (c) => c.data.businesses.filter((b) => b.category === 'Dining').map((b) => b.id);
  // What Add Business starts with, from a charge: its wording, and its category when it has a clear one
  CC.fromCharge = (c, t) => ({ charge: true, category: c.data.categories.find((x) => x.name === c.v.shown(t).cat && x.name !== 'Other')?.id, ...M.suggest(t.line) });
})();
