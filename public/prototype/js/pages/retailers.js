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
      <div class="card pad"><dl class="kv"><div><dt>In-store charge descriptor</dt><dd>${r.words.map(ui.esc).join(', ')}</dd></div><div><dt>Online charge descriptor</dt><dd>${r.alwaysOnline ? 'Always online' : (r.online || []).map(ui.esc).join(', ') || 'None'}</dd></div></dl></div>
      <div class="card pad">${ui.kidsSwitch(r.id, r.kids)}</div>`;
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
        c.app.sheet(ui.esc(r.name), detail(c, r), (body) => body.querySelector('[data-kids]').addEventListener('change', (e) => { r.kids = e.target.checked; c.app.refresh(); }));
      }));
      document.getElementById('addRet')?.addEventListener('click', () => c.app.sheet('Add Retailer', `
        <label class="field"><span>Name</span><input type="text" autocomplete="off"></label>
        <label class="field"><span>In-store charge descriptor</span><input type="text" autocomplete="off"></label>
        <label class="field" id="arOnline"><span>Online charge descriptor</span><input type="text" autocomplete="off"></label>
        <div class="card pad"><label class="switch"><span>Always online</span><input type="checkbox" id="arAlways"><i aria-hidden="true"></i></label></div>
        <div class="card pad">${ui.kidsSwitch('new', true)}</div>
        <button class="btn p w tap" type="button" data-add>${ui.ic('plus')}Add Retailer</button>`, (body, close) => {
        body.querySelector('#arAlways').addEventListener('change', (e) => { body.querySelector('#arOnline').hidden = e.target.checked; });
        body.querySelector('[data-add]').addEventListener('click', () => { close(); c.app.toast('Retailer added'); });
      }));
    },
  };
})();
