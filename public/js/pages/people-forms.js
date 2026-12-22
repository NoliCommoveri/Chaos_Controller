// Adding a person, from Settings and from the end of setup. Plan: docs/plan/02-data-model.md (People)
const { views: V } = globalThis.CC;

export function addPerson(app) {
  app.sheet('Add a person', V.addPerson(app.list), (body, close) => {
    const ok = body.querySelector('[data-ok]');
    ok.addEventListener('click', async () => {
      const n = V.readPerson(body, app.today());
      if (!n) return;
      ok.disabled = true;
      try { await app.people.add(n); } catch (e) { ok.disabled = false; body.querySelector('#pErr').textContent = app.says(e); return; }
      await app.load();
      close(); app.refresh(); app.toast(`${n.name} added`); app.syncNow();
    });
  });
}
