/* Family and More tabs, and a placeholder for screens later prototype sessions build: S03 replaces the
   Family tab and its screens, S04 the More tab and its screens. Plan: docs/sessions/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const slug = (l) => l.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-');
  const titles = {};
  const tiles = (list) => `<div class="tiles">${list.map(([i, l]) => `<a class="tile2 tap" href="#later-${slug(l)}">${ui.ic(i)}${l}</a>`).join('')}</div>`;
  const FAMILY = [['calendar', 'Calendar'], ['chef', 'Dinner Planner'], ['chart', 'Family Activities'], ['chore', 'Chores & Allowance'], ['trophy', "Kids' Corner"], ['family', 'Profiles']];
  const MORE = [['waste', 'Waste View'], ['phone', 'Screen Time'], ['pin', 'Places'], ['shield', 'Providers'], ['gear', 'Settings']];
  [...FAMILY, ...MORE].forEach(([, l]) => { titles[slug(l)] = l; });

  CC.pages.family = {
    tab: 'family',
    title: 'Family',
    render: () => tiles(FAMILY),
  };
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
