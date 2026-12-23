/* What Archive and Delete look like: the buttons under Save, the step that settles what uses a record, and
   Settings › Archived & Deleted. Shared by the app and the prototype so their words and order can't differ. Only
   markup and what the settling form itself does; each side finds the records and changes them.
   Plan: docs/plan/10-write-rules-and-history.md ("Archiving and deleting") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, V = (CC.views ||= {});
  const FIRST = 7; // rows before Show More, to stay under 1250px (decision 84)
  const VERB = { archived: 'Archive', deleted: 'Delete', restore: 'Restore' };
  const K = (V.keep = {});

  // A kid's label for the same step
  K.verb = (adult, mode) => (!adult && mode === 'archived' ? 'Remove' : VERB[mode]);
  K.said = (adult, mode) => (mode === 'restore' ? 'restored' : adult ? mode : 'removed');
  K.buttons = ({ adult, del }) => (!adult ? '<button class="btn s w tap" type="button" data-remove="archived">Remove</button>'
    : `<div class="btns"><button class="btn s tap" type="button" data-remove="archived">${ui.ic('archive')}Archive</button>${del ? `<button class="btn s tap" type="button" data-remove="deleted">${ui.ic('trash')}Delete</button>` : ''}</div>`);

  // refs: [{ title, what, options: [{ id, label }], none, too }], one per link to settle. none: it may be left empty;
  // too: it may be archived along, or, going back, the name of what would be restored along.
  K.settle = ({ adult, mode, refs }) => {
    const back = mode === 'restore';
    // One list for several at once: whatever two or more of them can take. Each can still be changed on its own.
    const shared = [...new Map(refs.flatMap((r) => r.options).map((o) => [o.id, o])).values()].filter((o) => refs.filter((r) => r.options.some((x) => x.id === o.id)).length > 1);
    const together = !back && refs.filter((r) => r.too).length > 1;
    const nones = !back && refs.filter((r) => r.none).length > 1;
    const option = (o) => `<option value="${ui.esc(o.id)}">${ui.esc(o.label)}</option>`;
    // With only one choice, it's already made
    const opts = (r) => `${r.options.length + !!r.none + !!r.too > 1 ? '<option value="">Select</option>' : ''}${r.options.map(option).join('')}${r.none ? '<option value="none">None</option>' : ''}${!r.too ? '' : back ? `<option value="too">Restore ${ui.esc(r.too)} Too</option>` : '<option value="too">Archive It Too</option>'}`;
    return `${ui.sec(back ? 'No Longer Active' : `Used By<span class="n">${refs.length}</span>`)}
      ${shared.length || nones || (together && refs.some((r) => r.options.length || r.none)) ? `<label class="field"><span>Replace All With</span><select data-all><option value="">Select</option>${shared.map(option).join('')}${nones ? '<option value="none">None</option>' : ''}${together ? '<option value="too">Archive Them Too</option>' : ''}</select></label>` : ''}
      <div class="card pad fields">${refs.map((r, i) => `<label class="field"><span><b class="usedby">${ui.esc(r.title)}</b>${r.what}</span><select data-ref="${i}">${opts(r)}</select></label>`).join('')}</div>
      <p class="err" role="alert" id="keepErr"></p>
      <button class="btn p w tap" type="button" data-go>${K.verb(adult, mode)}</button>`;
  };
  // Deleting a business that anything names: the one that takes its place, which is also how two duplicates become one.
  // links: [['Transactions', 16], …]; options: [{ id, label }]
  K.replace = ({ links, options }) => `<div class="card pad"><dl class="kv">${links.map(([k, n]) => `<div><dt>${k}</dt><dd>${n}</dd></div>`).join('')}</dl></div>
    <label class="field"><span>Replace With</span><select data-with><option value="">Select</option>${options.map((o) => `<option value="${ui.esc(o.id)}">${ui.esc(o.label)}</option>`).join('')}</select></label>
    <p class="err" role="alert" id="keepErr"></p><button class="btn p w tap" type="button" data-go>Delete</button>`;
  K.bindReplace = (body, onDone) => body.querySelector('[data-go]').addEventListener('click', () => {
    const s = body.querySelector('[data-with]');
    body.querySelector('#keepErr').textContent = s.value ? '' : 'Select a replacement';
    if (s.value) onDone(s.value); else s.focus();
  });
  // onDone gets what was picked, in the order of refs: an option's id, 'none' or 'too'
  K.bindSettle = (body, onDone) => {
    const sel = [...body.querySelectorAll('[data-ref]')];
    body.querySelector('[data-all]')?.addEventListener('change', (e) => sel.forEach((s) => { if ([...s.options].some((o) => o.value === e.target.value)) s.value = e.target.value; }));
    body.querySelector('[data-go]').addEventListener('click', () => {
      const open = sel.find((s) => !s.value);
      body.querySelector('#keepErr').textContent = open ? 'Select one for each' : '';
      if (open) { open.focus(); return; }
      onDone(sel.map((s) => s.value));
    });
  };

  // list: this tab's, newest first: [{ key, icon, name, label, whose, at, by, left, del }]
  K.screen = ({ tab, list, more }) => {
    const gone = tab === 'deleted', shown = more ? list : list.slice(0, FIRST);
    return `${ui.tabs('tab', [['archived', 'Archived'], ['deleted', 'Recently Deleted']], tab)}
      ${list.length ? `<div class="rows">${shown.map((e) => `<div class="row sug rev">${ui.ic(e.icon)}<span class="t"><b>${ui.esc(e.name)}</b><span>${[e.label, ui.esc(e.whose || '')].filter(Boolean).join(' · ')}<br>${gone ? 'Deleted' : 'Archived'} ${ui.date(e.at)} · ${ui.esc(e.by)}${gone ? ` · ${e.left} ${e.left === 1 ? 'day' : 'days'} left` : ''}</span></span><span class="btns">${e.del ? `<button class="btn s sm tap" type="button" data-kdel="${ui.esc(String(e.key))}">Delete</button>` : ''}<button class="btn p sm tap" type="button" data-kback="${ui.esc(String(e.key))}">Restore</button></span></div>`).join('')}</div>` : ui.empty(gone ? 'trash' : 'archive', gone ? 'Nothing deleted' : 'Nothing archived')}
      ${list.length > shown.length ? '<button class="btn s w tap" type="button" data-kmore>Show More</button>' : ''}`;
  };
  K.count = (archived, deleted) => `${archived} Archived · ${deleted} Deleted`;
})();
