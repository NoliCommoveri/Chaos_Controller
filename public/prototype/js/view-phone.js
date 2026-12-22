/* Who sees what on the More tab's screens. Adults see everything. Kids see their own and their siblings'
   screen time (never the adults'), quick log buttons and logs without amounts, and the general part of
   providers (no policy details, covers or calls). Waste view, places, arrivals and matching are adults only.
   Tested in tests/prototype.test.js. Plan: docs/plan/06-phone-and-waste.md, docs/plan/04-family.md, CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});

  CC.viewPhone = (data, viewerId) => {
    const viewer = data.people.find((p) => p.id === viewerId);
    const adult = !!viewer.adult;
    const screenIds = Object.keys(data.screen.people).filter((id) => adult || !data.screen.people[id].adult);
    return {
      adult,
      waste: adult ? data.waste : null,
      limits: adult ? data.limits : data.limits.filter((l) => l.kind === 'time'),
      // Viewer first, then the rest in the family's order
      screenIds: screenIds.sort((a, b) => (a === viewerId ? -1 : b === viewerId ? 1 : 0)),
      places: adult ? data.places : [],
      arrivals: adult ? data.arrivals : [],
      matches: adult ? data.matches : [],
      unlogged: adult ? data.unlogged : [],
      quickLogs: data.quickLogs.map((q) => (adult ? q : { id: q.id, place: q.place, who: q.who, date: q.date })),
      providers: data.providers.map((p) => (adult ? p : { id: p.id, kind: p.kind, name: p.name, icon: p.icon, phone: p.phone, address: p.address, portal: p.portal })),
      calls: adult ? data.calls : [],
      phones: adult ? data.phones : [],
      phoneNotices: adult ? data.phoneNotices.filter((n) => n.by !== viewerId) : [],
    };
  };
})();
