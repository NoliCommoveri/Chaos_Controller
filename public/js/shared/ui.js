/* Shared pieces for prototype screens: money and date formats, icons, person dots and avatars, rows,
   chips, hero cards, sparklines, rings, meters, the Kids can see switch, sheets and toasts.
   Plan: docs/design/README.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = (s) => new Date(s + 'T12:00');

  const ui = {
    esc,
    money: (n, sign) => {
      const s = '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (!sign) return (n < 0 ? '−' : '') + s;
      return (n < 0 ? '−' : '+') + s;
    },
    whole: (n) => '$' + Math.round(n).toLocaleString('en-US'),
    date: (s) => { const d = day(s); return `${MON[d.getMonth()]} ${d.getDate()}`; },
    dateY: (s) => { const d = day(s); return `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; },
    // The seventh day is Sabbath wherever a day is named, and weeks run Sunday to Sabbath (decisions 167, 168)
    DOW: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'],
    dow: (s) => ui.DOW[day(s).getDay()],
    addDays: (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
    weekStart: (s) => ui.addDays(s, -day(s).getDay()),
    week: (s) => [0, 1, 2, 3, 4, 5, 6].map((n) => ui.addDays(ui.weekStart(s), n)),
    // 'Dec 13 – 19', 'Dec 27 – Jan 2'
    span: (a, b) => `${ui.date(a)} – ${a.slice(0, 7) === b.slice(0, 7) ? day(b).getDate() : ui.date(b)}`,
    daysUntil: (s, today) => Math.round((day(s) - day(today)) / 864e5),
    ic: (id, cls) => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true"><use href="#i-${id}"/></svg>`,

    // Person color dot and avatar. Silver uses the metal sheen.
    fill: (p) => (p.color === 'p6' ? 'var(--p6-sheen)' : `var(--${p.color})`),
    dot: (p) => `<i class="dot" style="background:${ui.fill(p)};color:var(--${p.color})"></i>`,
    av: (p, cls = '') => `<span class="av ${cls}${p.color === 'p6' ? ' silver' : ''}" style="background:${ui.fill(p)};color:var(--${p.color})"><span>${esc(p.name[0])}</span></span>`,

    // The app's own mark for a service or store (decision 48): glossy tile with the first letter
    mark: (name, color) => `<span class="mark" style="--m:${color}" aria-hidden="true">${esc(name[0])}</span>`,

    chips: (name, items, cur, cls = '') => `<div class="chips ${cls}" role="group">${items.map(([v, label, extra]) =>
      `<button class="chip tap" data-chip="${name}" data-v="${v}" aria-pressed="${v === cur}">${extra || ''}${esc(label)}</button>`).join('')}</div>`,
    tabs: (name, items, cur) => `<div class="tabs" role="tablist">${items.map(([v, label]) =>
      `<button class="tab tap" role="tab" data-chip="${name}" data-v="${v}" aria-selected="${v === cur}">${esc(label)}</button>`).join('')}</div>`,

    row: ({ icon, lead, title, sub, amt, amtCls = '', amtSub, href, act, attrs = '' }) => {
      const tag = href ? 'a' : act ? 'button' : 'div';
      const link = href ? ` href="${href}"` : act ? ` type="button" data-act="${act}"` : '';
      return `<${tag} class="row${href || act ? ' tap' : ''}"${link} ${attrs}>${lead || (icon ? ui.ic(icon) : '')}<span class="t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${amt != null ? `<span class="amtc"><span class="amt ${amtCls}">${amt}</span>${amtSub ? `<small>${amtSub}</small>` : ''}</span>` : ''}</${tag}>`;
    },

    spark: (vals) => {
      const min = Math.min(...vals), max = Math.max(...vals), w = 300, h = 54;
      const pts = vals.map((v, i) => [(i / (vals.length - 1)) * w, h - 6 - ((v - min) / (max - min || 1)) * (h - 14)]);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const [lx, ly] = pts[pts.length - 1];
      return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} V${h} H0Z" fill="url(#g-area)"/><path d="${d}" fill="none" stroke="url(#g-spark)" stroke-width="3" stroke-linejoin="round" filter="url(#f-glow)" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="4" fill="#fff" filter="url(#f-glow)"/></svg>`;
    },

    ring: (pct, label, size = 96) => {
      const r = 38, c = 2 * Math.PI * r, on = Math.max(0, Math.min(1, pct)) * c;
      return `<svg class="ring" style="width:${size}px;height:${size}px" viewBox="0 0 96 96" role="img" aria-label="${esc(label)}"><circle cx="48" cy="48" r="${r}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="10"/><circle cx="48" cy="48" r="${r}" fill="none" stroke="url(#g-spark)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${on.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 48 48)" filter="url(#f-glow)"/><text x="48" y="54" text-anchor="middle" fill="#fff" font-family="Sora" font-weight="700" font-size="19">${Math.round(pct * 100)}%</text></svg>`;
    },

    meter: (pct, warn) => `<div class="meter${warn ? ' warn' : ''}"><i style="width:${Math.round(Math.min(1, pct) * 100)}%"></i></div>`,

    // Kids can see switch, on by default
    kidsSwitch: (id, on) => `<label class="switch"><span>Kids can see</span><input type="checkbox" data-kids="${id}"${on ? ' checked' : ''}><i aria-hidden="true"></i></label>`,

    empty: (icon, title, btn) => `<div class="empty">${ui.ic(icon, 'big')}<b>${title}</b>${btn || ''}</div>`,

    sec: (title, link) => `<div class="sec-h"><span>${title}</span>${link || ''}</div>`,
  };
  CC.ui = ui;
})();
