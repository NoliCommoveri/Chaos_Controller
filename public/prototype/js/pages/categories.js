/* Categories (adults), from Transactions (decision 166): added, changed, archived and deleted here. One in use is only
   archived. What it looks like is public/js/shared/views-categories.js. Here a transaction holds its category's name,
   so a new name goes to each. Plan: docs/plan/03-money.md ("Transactions") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const C = CC.views.categories, X = CC.views.transactions;
  const cats = (c) => X.sortedCats(c.data.categories);

  // Everything in the category takes its new name, icon and kind; returns the undo
  function follow(data, was, now) {
    const undo = [], put = (o, n) => { const b = { ...o }; undo.push(() => { Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, b); }); Object.assign(o, n); };
    for (const t of [...data.transactions, ...data.removed.filter((e) => e.kind === 'transaction').map((e) => e.rec)]) {
      if (t.cat === was.name) put(t, { cat: now.name, icon: now.icon, ...(!t.typed && was.group !== now.group && { kind: X.kindFor(now.group, t.amount) }) });
      if (t.parts?.some((p) => p.category === was.name)) put(t, { parts: t.parts.map((p) => (p.category === was.name ? { ...p, category: now.name, name: now.name } : p)) });
    }
    return () => undo.reverse().forEach((f) => f());
  }
  function form(c, x) {
    const F = CC.form, item = x && { kind: 'category', rec: x };
    c.app.sheet(x ? `Edit ${ui.esc(x.name)}` : 'Add Category', C.fields(x) + F.save(item, c, 'Add Category', x?.fixed), (body) => {
      C.bindFields(body);
      F.bindSave(body, c, item, () => {
        const { error, value } = C.read(body, cats(c), x);
        if (error) return error;
        if (x) F.change(c, x, value, 'Saved', follow(c.data, { ...x }, value));
        else F.add(c, c.data.categories, { id: 'cat' + Date.now(), ...value }, 'Category added');
      });
    });
  }

  CC.pages.categories = {
    tab: 'money',
    back: 'transactions',
    title: 'Categories',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="addCat" aria-label="Add category">${ui.ic('plus')}</button>` : '<span></span>'),
    render: (c) => (c.v.adult ? C.screen(cats(c), c.st.more) : ui.empty('lock', 'Adults only')),
    bind(m, c) {
      if (!c.v.adult) return;
      C.bind(m, (id) => form(c, c.data.categories.find((x) => x.id === id)), (k) => { (c.st.more ||= {})[k] = true; c.app.refresh(); });
      document.getElementById('addCat').addEventListener('click', () => form(c));
    },
  };
})();
