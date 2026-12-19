/* More tab (S04): Waste View, Screen Time, Places, Providers and Settings, each in its own file in js/pages/.
   The Family tab is js/pages/family.js (S03). Plan: docs/sessions/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  // Waste View and Places' arrivals are adults' only; kids get quick logs under Places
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
})();
