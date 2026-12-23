// The Family tab: tonight's dinner and a tile for each family screen built so far, the quiz card, and an invitation to the guessing game. The rest join with their screens.
// Plan: docs/plan/04-family.md
import { about, nightOn } from './dinner.js';
import { bindGame, gameCard } from './game.js';
import { bindQuiz, quizCard } from './profiles.js';

const { ui, views: V } = globalThis.CC;

export const family = {
  tab: 'family',
  title: 'Family',
  invites: true,
  render: ({ app }) => `${gameCard(app)}${V.dinner.tonight({ d: nightOn(app, app.today()), ...about(app) })}
    <div class="tiles"><a class="tile2 tap" href="#dinner">${ui.ic('chef', 'chef')}Dinner Planner</a><a class="tile2 tap" href="#activities">${ui.ic('chart', 'chart')}Family Activities</a><a class="tile2 tap" href="#profiles">${ui.ic('family', 'family')}Profiles</a></div>
    ${quizCard(app)}`,
  bind(m, { app }) { bindQuiz(m, app); bindGame(m, app); },
};
