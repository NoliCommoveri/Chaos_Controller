/* Bottom sheets and toasts over a screen, shared by the app and the prototype. CC.sheets(root, afterUndo) gives
   { sheet, closeSheet, toast }. A sheet given onEdit has the pencil at its top left, the one place editing starts. Focus moves into a sheet, and back to what opened it on close.
   Plan: docs/design/README.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC;
  CC.sheets = (root, afterUndo) => {
    function sheet(title, html, onBind, onEdit) {
      closeSheet(true);
      const said = root.querySelector('.toast'); // a finished message never covers a form; one with Undo stays
      if (said && !said.querySelector('button')) said.remove();
      const opener = document.activeElement;
      const scrim = document.createElement('div');
      scrim.className = 'scrim';
      const el = document.createElement('section');
      el.className = 'sheet';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', title.replace(/<[^>]+>/g, ''));
      el.innerHTML = `<header class="bar">${onEdit ? `<button class="ib tap" data-pencil aria-label="Edit">${ui.ic('pencil')}</button>` : '<span></span>'}<h1>${title}</h1><button class="ib tap" data-close aria-label="Close">${ui.ic('close')}</button></header><div class="body">${html}</div>`;
      root.append(scrim, el);
      requestAnimationFrame(() => { scrim.classList.add('on'); el.classList.add('on'); });
      const close = () => closeSheet();
      scrim.addEventListener('click', close);
      el.querySelector('[data-close]').addEventListener('click', close);
      el.querySelector('[data-pencil]')?.addEventListener('click', onEdit);
      el._opener = opener;
      el.querySelector('[data-close]').focus({ preventScroll: true });
      onBind?.(el.querySelector('.body'), close);
      return el;
    }
    function closeSheet(now) {
      const el = root.querySelector('.sheet:not(.closing)');
      if (!el) return;
      const scrim = root.querySelector('.scrim:not(.closing)');
      const opener = el._opener;
      const done = () => { el.remove(); scrim?.remove(); };
      if (now) done(); else { for (const x of [el, scrim]) { x?.classList.remove('on'); x?.classList.add('closing'); } setTimeout(done, 220); }
      if (opener && root.contains(opener)) opener.focus({ preventScroll: true });
    }
    let toastTimer;
    function toast(msg, undo) {
      root.querySelector('.toast')?.remove();
      clearTimeout(toastTimer);
      const t = document.createElement('div');
      t.className = 'toast';
      t.setAttribute('role', 'status');
      t.innerHTML = `<span>${ui.esc(msg)}</span>${undo ? '<button class="btn tap" type="button">Undo</button>' : ''}`;
      root.append(t);
      if (undo) t.querySelector('button').addEventListener('click', () => { t.remove(); undo(); afterUndo?.(); });
      toastTimer = setTimeout(() => t.remove(), 5000);
    }
    return { sheet, closeSheet, toast };
  };
})();
