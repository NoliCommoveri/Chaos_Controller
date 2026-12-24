// Home: Household Balance or a kid's own card, the Accounts and Family Activities tiles, the quiz card, an invitation to the guessing game, and a pop-up when the other adult has added or
// removed a phone (decision 44). The other tiles and Upcoming come with the screens they lead to. Plan: docs/plan/03-money.md, docs/design/README.md
import { bindGame, gameCard } from './game.js';
import { bindQuiz, quizCard } from './profiles.js';

const { ui, views: V } = globalThis.CC;

export const home = {
  tab: 'home',
  title: '',
  overlay: true,
  invites: true,
  left: () => `<a class="ib tap" href="#more" aria-label="Menu">${ui.ic('menu')}</a>`,
  right: () => `<a class="ib tap" href="#settings" aria-label="Settings">${ui.ic('gear')}</a>`,
  render: ({ app, adult }) => `<div class="hdr">${V.house}<h2>Our Household<br>Family Hub</h2></div>
    ${adult ? balance(app) : app.me ? V.home.kid(app.me, app.accounts.filter((a) => a.owners[0] === app.me.member)) : ''}
    ${adult ? V.transactions.reviewRow(app.review) : ''}
    ${gameCard(app)}
    <div class="tiles"><a class="tile2 tap" href="#accounts">${ui.ic(adult ? 'bank' : 'piggy')}Accounts<span>(${app.accounts.length})</span></a><a class="tile2 tap" href="#activities">${ui.ic('family')}Family Activities</a></div>
    ${app.game.live ? '' : quizCard(app)}`, // the quiz makes room for a game, so Home stays under 1250px
  bind(m, { app, adult }) { if (!app.game.live) bindQuiz(m, app); bindGame(m, app); if (adult) showNews(app); },
};

// Nothing until there's a checking account to add up
function balance(app) {
  const counted = app.counted();
  return counted.length ? V.home.balance(V.home.past(counted, app.tx, app.today())) : '';
}

// Each notice once on each phone: this phone keeps the number of the last one it showed
let showing = false;
async function showNews(app) {
  if (showing) return;
  showing = true;
  try { await news(app); } finally { showing = false; }
}
async function news(app) {
  const log = app.family.look()?.log;
  if (!log?.length || app.root.querySelector('.sheet')) return;
  const seen = await app.db.get('meta', 'seenLog');
  const top = Math.max(...log.map((l) => l.n));
  if (seen === undefined) { await app.db.put('meta', 'seenLog', top); return; } // a new phone starts from now
  const list = app.people.news(app.list, app.phone.me, seen);
  if (top > seen && !list.length) await app.db.put('meta', 'seenLog', top);
  if (!list.length || app.root.querySelector('.sheet') || !location.hash.match(/^(#home)?$/)) return;
  await app.db.put('meta', 'seenLog', top);
  app.sheet('Phones', V.phoneNews(list), (body, close) => body.querySelector('[data-ok]').addEventListener('click', close));
}
