// The Family tab: tonight's dinner and a tile for each family screen built so far. The rest join with their screens.
// Plan: docs/plan/04-family.md
import { about, nightOn } from './dinner.js';

const { ui, views: V } = globalThis.CC;

export const family = {
  tab: 'family',
  title: 'Family',
  render: ({ app }) => `${V.dinner.tonight({ d: nightOn(app, app.today()), ...about(app) })}
    <div class="tiles"><a class="tile2 tap" href="#dinner">${ui.ic('chef', 'chef')}Dinner Planner</a></div>`,
};
