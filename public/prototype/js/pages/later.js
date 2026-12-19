/* Family and More tabs, and a placeholder for screens later prototype sessions build: S03 replaces the
   Family tab and its screens, S04 built the More tab, here, and its screens in their own files. Plan: docs/sessions/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const slug = (l) => l.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-');
  const titles = {};
  const tiles = (list) => `<div class="tiles">${list.map(([i, l]) => `<a class="tile2 tap" href="#later-${slug(l)}">${ui.ic(i)}${l}</a>`).join('')}</div>`;
  const FAMILY = [['calendar', 'Calendar'], ['chef', 'Dinner Planner'], ['chart', 'Family Activities'], ['chore', 'Chores & Allowance'], ['trophy', "Kids' Corner"], ['family', 'Profiles']];
  FAMILY.forEach(([, l]) => { titles[slug(l)] = l; });

  CC.pages.family = {
    tab: 'family',
    title: 'Family',
    render: () => tiles(FAMILY),
  };
  // More tab (S04): Waste View and Places' arrivals are adults' only; kids get quick logs under Places
  CC.pages.more = {
    tab: 'more',
    title: 'More',
    render(c) {
      const { data, v } = c;
      const pv = CC.viewPhone(data, v.viewer.id);
      const list = [
        v.adult && ['#waste', 'waste', 'Waste View', `${ui.whole(data.wasteMonth)}/mo`],
        ['#screen', 'phone', 'Screen Time', ''],
        ['#places', 'pin', 'Places', v.adult ? `${pv.arrivals.filter((a) => a.status === 'open').length} not logged` : 'Quick Logs'],
        ['#providers', 'shield', 'Providers', `(${pv.providers.length})`],
        ['#settings', 'settings3d', 'Settings', ''],
      ].filter(Boolean);
      return `<div class="tiles">${list.map(([h, i, l, s]) => `<a class="tile2 tap" href="${h}">${ui.ic(i)}${l}${s ? `<span>${s}</span>` : ''}</a>`).join('')}</div>`;
    },
  };
  CC.pages.later = {
    tab: '',
    title: (c) => ui.esc(titles[c.arg] || ''),
    left: () => `<button class="ib tap" type="button" onclick="history.back()" aria-label="Back">${ui.ic('back')}</button>`,
    render: () => ui.empty('calendar', 'Not built yet'),
  };
})();
