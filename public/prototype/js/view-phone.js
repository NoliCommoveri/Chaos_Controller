/* Who sees what on the More tab's screens. Adults see everything. Kids see their own and their siblings'
   screen time (never the adults'), quick log buttons and logs without amounts, and the general part of
   providers (no policy details, covers or calls). Waste view, locations, arrivals and matching are adults only.
   Tested in tests/prototype.test.js. Plan: docs/plan/06-phone-and-waste.md, docs/plan/04-family.md, CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});

  CC.viewPhone = (data, viewerId) => {
    const viewer = data.people.find((p) => p.id === viewerId);
    const adult = !!viewer.adult;
    const screenIds = Object.keys(data.screen.people).filter((id) => data.people.some((p) => p.id === id) && (adult || !data.screen.people[id].adult));
    // What waits on a business or location goes with it when it's archived, and comes back with it; past logs and arrivals stay
    const listed = (id) => data.businesses.some((b) => b.id === id && (adult || b.kids)), at = (id) => data.locations.some((l) => l.id === id);
    const logBusiness = (id) => data.quickLogs.find((q) => q.id === id)?.business;
    // A provider is a business with a provider kind; its address is its location's
    const provider = (b) => ({ id: b.id, kind: b.kind, name: b.name, icon: CC.providerIcon(b), phone: b.phone, address: data.locations.find((l) => l.business === b.id)?.address, portal: b.web, ...(adult && { details: data.providerDetails[b.id] || {} }) });
    return {
      adult,
      waste: adult ? data.waste : null,
      limits: adult ? data.limits : data.limits.filter((l) => l.kind === 'time'),
      // Viewer first, then the rest in the family's order
      screenIds: screenIds.sort((a, b) => (a === viewerId ? -1 : b === viewerId ? 1 : 0)),
      // Home first, then tracked ones, by name
      locations: adult ? [...data.locations].sort((a, b) => !!b.home - !!a.home || CC.nameOf(a, data).localeCompare(CC.nameOf(b, data)) || a.id.localeCompare(b.id)) : [],
      arrivals: adult ? data.arrivals.filter((a) => a.status !== 'open' || at(a.location)) : [],
      quickButtons: data.quickButtons.filter(listed),
      matches: adult ? data.matches.filter((m) => listed(logBusiness(m.log))) : [],
      unlogged: adult ? data.unlogged.filter((u) => listed(u.business)) : [],
      quickLogs: data.quickLogs.map((q) => (adult ? q : { id: q.id, business: q.business, who: q.who, date: q.date })),
      providers: data.businesses.filter((b) => b.kind && (adult || b.kids)).map(provider),
      calls: adult ? data.calls : [],
      phones: adult ? data.phones : [],
      phoneNotices: adult ? data.phoneNotices.filter((n) => n.by !== viewerId) : [],
    };
  };
})();
