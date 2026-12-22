// More: a tile for each screen built so far. Plan: docs/design/README.md
const { ui } = globalThis.CC;

export const more = {
  tab: 'more',
  title: 'More',
  render: () => `<div class="tiles"><a class="tile2 tap" href="#settings">${ui.ic('settings3d')}Settings</a></div>`,
};
