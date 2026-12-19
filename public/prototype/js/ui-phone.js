/* Shared pieces for the More tab's screens: glowing bar charts, stacked category bars, category icons and
   colors, hours and percent formats, and the list-in-a-card rows the concept's waste view uses.
   Plan: docs/design/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const CAT = {
    school: ['school', '#57c7ff'], games: ['gamepad', '#b26bff'], video: ['play', '#ff6b8b'], social: ['social', '#ff8fd0'],
    tools: ['wrench', '#9b8cff'], comm: ['chat', '#4ade80'], unsorted: ['question', '#9a90b8'],
  };

  const up = {
    CAT,
    hrs: (h) => `${Number.isInteger(h) ? h : h.toFixed(1)} hr${h === 1 ? '' : 's'}`,
    change: (now, then) => {
      const p = Math.round(((now - then) / then) * 100);
      return p === 0 ? 'Same as last month' : `${p > 0 ? 'Up' : 'Down'} ${Math.abs(p)}% from last month`;
    },

    // Vertical glowing bars. vals: [[label, value]]. hi: index to highlight. limit: dashed line value.
    bars: (vals, { hi = vals.length - 1, limit, fmt = (v) => v, label = '' } = {}) => {
      const max = Math.max(...vals.map((x) => x[1]), limit || 0) * 1.12;
      const w = 300, h = 120, bw = w / vals.length;
      const y = (v) => h - (v / max) * h;
      const bars = vals.map(([, v], i) => `<rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${(h - y(v)).toFixed(1)}" rx="5" fill="url(#${i === hi ? 'g-bar-hi' : 'g-bar'})"${i === hi ? ' filter="url(#f-glow)"' : ''}/>`).join('');
      const lim = limit ? `<line x1="0" x2="${w}" y1="${y(limit).toFixed(1)}" y2="${y(limit).toFixed(1)}" class="lim"/>` : '';
      return `<figure class="chart"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${ui.esc(label)}">${bars}${lim}</svg>
        <div class="axis" style="grid-template-columns:repeat(${vals.length},1fr)">${vals.map(([l], i) => `<span${i === hi ? ' class="on"' : ''}>${ui.esc(l)}</span>`).join('')}</div>
        <figcaption class="sr">${vals.map(([l, v]) => `${l}: ${fmt(v)}`).join(', ')}</figcaption></figure>`;
    },

    // One bar split by category, with the counted categories bright and the rest dimmed
    stack: (week, counts) => {
      const total = Object.values(week).reduce((n, v) => n + v, 0) || 1;
      return `<div class="stack" aria-hidden="true">${Object.entries(week).filter(([, v]) => v > 0).map(([k, v]) =>
        `<i style="width:${((v / total) * 100).toFixed(1)}%;--c:${CAT[k][1]}"${counts.includes(k) ? '' : ' class="dim"'}></i>`).join('')}</div>`;
    },

    // Compact rows inside one glowing card, like the concept's waste view list
    list: (items) => `<div class="card clist">${items.map(({ icon, lead, title, sub, amt, amtCls = '', act, href, attrs = '' }) => {
      const tag = href ? 'a' : act ? 'button' : 'div';
      const link = href ? ` href="${href}"` : act ? ` type="button" data-act="${act}"` : '';
      return `<${tag} class="crow${href || act ? ' tap' : ''}"${link}${attrs ? ` ${attrs}` : ''}>${lead || ui.ic(icon)}<span class="t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${amt != null ? `<span class="amt ${amtCls}">${amt}</span>` : ''}</${tag}>`;
    }).join('')}</div>`,
  };
  CC.up = up;
})();
