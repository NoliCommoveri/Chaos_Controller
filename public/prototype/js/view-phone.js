/* Who sees what on the More tab's screens. Adults see everything. Kids see their own and their siblings'
   screen time (never the adults'), quick log buttons and logs without amounts, and the general part of
   providers (no policy details, covers or calls). Waste view, places, arrivals and matching are adults only.
   Tested in tests/prototype.test.js. Plan: docs/plan/06-phone-and-waste.md, docs/plan/04-family.md, CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});

  CC.viewPhone = (data, viewerId) => {
    const viewer = data.people.find((p) => p.id === viewerId);
    const adult = !!viewer.adult;
    const screenIds = Object.keys(data.screen.people).filter((id) => data.people.some((p) => p.id === id) && (adult || !data.screen.people[id].adult));
    // What waits on a place goes with it when it's archived, and comes back with it; past logs and arrivals stay
    const placed = (id) => data.places.some((p) => p.id === id);
    const logPlace = (id) => data.quickLogs.find((q) => q.id === id)?.place;
    return {
      adult,
      waste: adult ? data.waste : null,
      limits: adult ? data.limits : data.limits.filter((l) => l.kind === 'time'),
      // Viewer first, then the rest in the family's order
      screenIds: screenIds.sort((a, b) => (a === viewerId ? -1 : b === viewerId ? 1 : 0)),
      places: adult ? data.places : [],
      arrivals: adult ? data.arrivals.filter((a) => a.status !== 'open' || placed(a.place)) : [],
      quickButtons: data.quickButtons.filter(placed),
      matches: adult ? data.matches.filter((m) => placed(logPlace(m.log))) : [],
      unlogged: adult ? data.unlogged.filter((u) => placed(u.place)) : [],
      quickLogs: data.quickLogs.map((q) => (adult ? q : { id: q.id, place: q.place, who: q.who, date: q.date })),
      providers: data.providers.map((p) => (adult ? p : { id: p.id, kind: p.kind, name: p.name, icon: p.icon, phone: p.phone, address: p.address, portal: p.portal })),
      calls: adult ? data.calls : [],
      phones: adult ? data.phones : [],
      phoneNotices: adult ? data.phoneNotices.filter((n) => n.by !== viewerId) : [],
    };
  };
})();
