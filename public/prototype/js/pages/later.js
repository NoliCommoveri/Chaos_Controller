/* More tab, and a placeholder for screens later prototype sessions build: S04 replaces the More tab and
   its screens. The Family tab is js/pages/family.js (S03). Plan: docs/sessions/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const slug = (l) => l.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-');
  const titles = {};
  const tiles = (list) => `<div class="tiles">${list.map(([i, l]) => `<a class="tile2 tap" href="#later-${slug(l)}">${ui.ic(i)}${l}</a>`).join('')}</div>`;
  const MORE = [['waste', 'Waste View'], ['phone', 'Screen Time'], ['pin', 'Places'], ['shield', 'Providers'], ['gear', 'Settings']];
  MORE.forEach(([, l]) => { titles[slug(l)] = l; });

  CC.pages.more = {
    tab: 'more',
    title: 'More',
    render: () => tiles(MORE),
  };
  CC.pages.later = {
    tab: '',
    title: (c) => ui.esc(titles[c.arg] || ''),
    left: () => `<button class="ib tap" type="button" onclick="history.back()" aria-label="Back">${ui.ic('back')}</button>`,
    render: () => ui.empty('calendar', 'Not built yet'),
  };
})();
