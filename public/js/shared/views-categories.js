/* What Categories and its form look like, shared by the app and the prototype. A category: { id, name, group, icon,
   fixed }; fixed ones are what the app itself falls back on (Transfer, Deposit, Other), so they're renamed but never
   archived. Each side finds and saves them. Plan: docs/plan/03-money.md ("Transactions") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, C = ((CC.views ||= {}).categories = {}), { field } = CC.views.accounts;
  const FIRST = 16; // in each group before Show More, to stay under 1250px (decision 84)
  // Fees and Other count by which way the money went, so they share a heading
  const HEADS = [['spending', 'Spending', ['spending']], ['income', 'Income', ['income']], ['transfer', 'Transfers', ['transfer']], ['other', 'Other', ['fees', 'other']]];
  const KINDS = [['spending', 'Spending'], ['income', 'Income'], ['transfer', 'Move']]; // as on a transaction
  C.ICONS = [['cart', 'Cart'], ['basket', 'Basket'], ['store', 'Store'], ['fork', 'Fork and knife'], ['home', 'House'], ['family', 'Family'], ['car', 'Car'], ['paw', 'Paw'], ['drop', 'Water'], ['bolt', 'Lightning'], ['bulb', 'Light bulb'], ['wifi', 'Wi-Fi'], ['phone', 'Phone'],
    ['bill', 'Bill'], ['wrench', 'Wrench'], ['heart', 'Heart'], ['shield', 'Shield'], ['school', 'School'], ['play', 'Play'], ['gamepad', 'Game controller'], ['gift', 'Gift'], ['calendar', 'Calendar'], ['briefcase', 'Briefcase'], ['waste', 'Trash can'], ['income', 'Income'], ['transfer', 'Transfer'], ['card', 'Card'], ['bank', 'Bank'], ['cash', 'Cash'], ['piggy', 'Piggy bank'], ['coins', 'Coins'], ['coin', 'Coin']];

  C.button = `<a class="ib tap" href="#categories" aria-label="Categories">${ui.ic('sliders-l')}</a>`;
  // more: the groups shown in full
  C.screen = (cats, more = {}) => HEADS.map(([k, label, groups]) => {
    const l = cats.filter((c) => groups.includes(c.group)), shown = more[k] ? l : l.slice(0, FIRST);
    return !l.length ? '' : `${ui.sec(label)}<div class="cats">${shown.map((c) => `<button class="cat tap" type="button" data-cat="${ui.esc(c.id)}">${ui.ic(c.icon)}<b>${ui.esc(c.name)}</b></button>`).join('')}</div>
      ${l.length > shown.length ? `<button class="btn s w tap" type="button" data-morecats="${k}">Show More</button>` : ''}`;
  }).join('');
  C.bind = (m, onOpen, onMore) => {
    m.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => onOpen(b.dataset.cat)));
    m.querySelectorAll('[data-morecats]').forEach((b) => b.addEventListener('click', () => onMore(b.dataset.morecats)));
  };

  const hasKind = (c) => !c || (!c.fixed && KINDS.some(([k]) => k === c.group));
  C.fields = (c) => `${field('catName', 'Name', c?.name)}
    ${hasKind(c) ? `<div class="field"><span>Kind</span>${ui.chips('catKind', KINDS, c?.group ?? 'spending')}</div>` : ''}
    <fieldset class="field iconpick"><legend>Icon</legend>${C.ICONS.map(([i, l]) => `<label><input type="radio" name="catIcon" value="${i}" aria-label="${l}"${i === (c?.icon ?? 'cart') ? ' checked' : ''}>${ui.ic(i)}</label>`).join('')}</fieldset>`;
  C.bindFields = (body) => body.querySelectorAll('[data-chip=catKind]').forEach((b, _, all) => b.addEventListener('click', () => all.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
  // { error } or { value: { name, group, icon } }. cats: the ones in use; c: the one being changed
  C.read = (body, cats, c) => {
    const name = body.querySelector('#catName').value.trim(), same = (x) => x.name.toLowerCase() === name.toLowerCase();
    if (!name) return { error: 'Name is required' };
    if (cats.some((x) => x.id !== c?.id && same(x))) return { error: 'Name is already in use' };
    return { value: { name, group: body.querySelector('[data-chip=catKind][aria-pressed=true]')?.dataset.v ?? c.group, icon: body.querySelector('[name=catIcon]:checked')?.value ?? c?.icon } };
  };
})();
