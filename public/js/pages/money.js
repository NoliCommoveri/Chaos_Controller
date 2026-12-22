// Money: a tile for each money screen built so far. Bills due this month and the rest of the tiles come with
// their screens. Plan: docs/plan/03-money.md
const { ui } = globalThis.CC;

export const money = {
  tab: 'money',
  title: 'Money',
  render: ({ app, adult }) => `<div class="tiles"><a class="tile2 tap" href="#accounts">${ui.ic(adult ? 'bank' : 'piggy')}Accounts<span>(${app.accounts.length})</span></a></div>`,
};
