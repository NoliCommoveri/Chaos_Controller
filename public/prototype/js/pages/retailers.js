/* Retailer Totals: what the family spent at its listed retailers in a date range, from every family
   account with refunds subtracted. Adults manage the list, each retailer's in-store and online charge descriptors
   (or Always online) that find its charges and mark them In Store or Online (decisions 111, 113), and its Kids can see switch;
   kids see only the totals of retailers marked visible. Plan: docs/plan/03-money.md ("Retailer totals") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const RANGES = [['d7', 'Past 7 days'], ['month', 'This month'], ['d30', 'Past 30 days'], ['year', 'This year']];

  function detail(c, r) {
    return `<div class="card pad"><dl class="kv">${RANGES.map(([k, l]) => `<div><dt>${l}</dt><dd>${ui.money(r.totals[k])}</dd></div>`).join('')}</dl></div>
      <div class="card pad"><dl class="kv"><div><dt>In-store charge descriptor</dt><dd>${r.words.map(ui.esc).join(', ') || 'None'}</dd></div><div><dt>Online charge descriptor</dt><dd>${r.alwaysOnline ? 'Always online' : (r.online || []).map(ui.esc).join(', ') || 'None'}</dd></div></dl></div>
      <div class="card pad">${ui.kidsSwitch(r.id, r.kids)}</div>`;
  }

  const COLORS = ['#2a7de1', '#d9283a', '#18b876', '#7b3fe4', '#f08a1c'];
  const words = (s) => s.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);

  // Adding a retailer, or changing r
  function form(c, r) {
    const F = CC.form, item = r && { kind: 'retailer', rec: r };
    c.app.sheet(r ? `Edit ${ui.esc(r.name)}` : 'Add Retailer', `${F.text('arName', 'Name', r?.name)}
      ${F.text('arStore', 'In-store charge descriptor', r?.words.join(', '))}
      <div class="fields" id="arOnline"${r?.alwaysOnline ? ' hidden' : ''}>${F.text('arWeb', 'Online charge descriptor', (r?.online || []).join(', '))}</div>
      <div class="card pad"><label class="switch"><span>Always online</span><input type="checkbox" id="arAlways"${r?.alwaysOnline ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
      <div class="card pad">${ui.kidsSwitch('new', r ? r.kids : true)}</div>
      ${F.save(item, c, 'Add Retailer')}`, (body) => {
      const always = body.querySelector('#arAlways');
      always.addEventListener('change', () => { body.querySelector('#arOnline').hidden = always.checked; });
      F.bindSave(body, c, item, (val) => {
        const n = { name: val('arName'), words: words(val('arStore')), online: always.checked ? undefined : words(val('arWeb')), alwaysOnline: always.checked || undefined, kids: body.querySelector('[data-kids]').checked };
        if (!n.name) return 'Name is required';
        if (!n.words.length && !n.online?.length) return 'Enter a charge descriptor';
        if (r) F.change(c, r, n);
        else F.add(c, c.data.retailers, { id: 'r' + Date.now(), mark: COLORS[c.data.retailers.length % COLORS.length], ...n, totals: { d7: 0, month: 0, d30: 0, year: 0 } }, 'Retailer added');
      });
    });
  }

  CC.pages.retailers = {
    tab: 'money',
    back: 'money',
    title: 'Retailer Totals',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="addRet" aria-label="Add retailer">${ui.ic('plus')}</button>` : '<span></span>'),
    render(c) {
      const { v, st } = c;
      const rg = st.range || 'd7';
      const list = [...v.retailers].sort((a, b) => b.totals[rg] - a.totals[rg]);
      const total = list.reduce((n, r) => n + r.totals[rg], 0);
      const max = Math.max(1, ...list.map((r) => r.totals[rg]));
      return `${ui.chips('range', RANGES, rg)}
        <div class="hero"><div class="lbl">${RANGES.find((x) => x[0] === rg)[1]}</div><div class="num">${ui.money(total)}</div><div class="sub">${list.length} retailers</div></div>
        <div class="rows">${list.map((r) => {
          const inner = `${ui.mark(r.name, r.mark)}<span class="t"><b>${ui.esc(r.name)}${v.adult && !r.kids ? ` <span class="tag">${ui.ic('eyeoff')}Adults only</span>` : ''}</b><span class="hbar"><span class="track"><i style="width:${(r.totals[rg] / max) * 100}%"></i></span></span></span><span class="amtc"><span class="amt">${ui.money(r.totals[rg])}</span></span>`;
          return v.adult ? `<button class="row tap" type="button" data-ret="${r.id}">${inner}</button>` : `<div class="row">${inner}</div>`;
        }).join('')}</div>`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-ret]').forEach((b) => b.addEventListener('click', () => {
        const r = c.data.retailers.find((x) => x.id === b.dataset.ret);
        c.app.sheet(ui.esc(r.name), detail(c, r), (body) => body.querySelector('[data-kids]').addEventListener('change', (e) => { r.kids = e.target.checked; c.app.refresh(); }), () => form(c, r));
      }));
      document.getElementById('addRet')?.addEventListener('click', () => form(c));
    },
  };
})();
