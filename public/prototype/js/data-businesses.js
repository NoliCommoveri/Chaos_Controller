/* Sample businesses and locations: the one list of who the family shops with, eats at, pays, calls or works for, and the
   one list of where things are. Every other sample record keeps only an id from here (decisions 186-189); a test holds
   that. "Today" is Dec 19, 2026. Plan: docs/plan/13-businesses-and-locations.md, docs/plan/02-data-model.md */
(() => {
  const d = globalThis.CC.data;
  // words, online: in-store and online charge descriptors. kind: a provider's. retailer: in Retailer Totals.
  // convenience: a Convenience Run (decision 60). mark: its color (decision 48); a provider has an icon instead.
  const b = (id, name, category, words, more = {}) => ({ id, name, category, words, online: [], kids: true, ...more });
  d.businesses = [
    b('walmart', 'Walmart', 'Shopping', ['WAL-MART', 'WM SUPERCENTER'], { mark: '#2a7de1', online: ['WALMART.COM', 'WM.COM'], web: 'walmart.example', retailer: true }),
    b('amazon', 'Amazon', 'Shopping', ['AMZN', 'AMAZON'], { mark: '#f08a1c', alwaysOnline: true, web: 'amazon.example', retailer: true }),
    b('sams-club', "Sam's Club", 'Shopping', ["SAM'S CLUB"], { mark: '#1f5fb4', online: ['SAMSCLUB.COM'], retailer: true }),
    b('target', 'Target', 'Shopping', ['TARGET'], { mark: '#d9283a', online: ['TARGET.COM'], retailer: true }),
    b('total-wine', 'Total Wine', 'Shopping', ['TOTAL WINE'], { mark: '#7a2a4a', kids: false, retailer: true }),
    b('taco-bell', 'Taco Bell', 'Dining', ['TACO BELL'], { mark: '#7b3fe4' }),
    b('pizza-hut', 'Pizza Hut', 'Dining', ['PIZZA HUT'], { mark: '#e0203a' }),
    b('chick-fil-a', 'Chick-fil-A', 'Dining', ['CHICK-FIL-A'], { mark: '#d9283a' }),
    b('quiktrip', 'QuikTrip', 'Gas', ['QUIKTRIP'], { mark: '#e0203a', convenience: true }),
    b('walgreens', 'Walgreens', 'Shopping', ['WALGREENS'], { mark: '#d9283a', convenience: true }),
    b('dollar-general', 'Dollar General', 'Shopping', ['DOLLAR GENERAL'], { mark: '#f2c316', convenience: true }),
    // Providers
    b('lakeshore', 'Lakeshore Auto Insurance', 'Other', ['LAKESHORE AUTO INS'], { kind: 'Insurance', phone: '(555) 201-4400', web: 'lakeshoreauto.example' }),
    b('prairie', 'Prairie Health Plan', 'Other', ['PRAIRIE HEALTH'], { kind: 'Insurance', phone: '(555) 318-2000', web: 'prairiehealth.example' }),
    b('electric', 'Electric Company', 'Utility', ['ELECTRIC CO'], { kind: 'Utilities', icon: 'bolt', phone: '(555) 640-1100', web: 'electric.example' }),
    b('city-water', 'City Water', 'Utility', ['CITY WATER'], { kind: 'Utilities', icon: 'drop', phone: '(555) 640-2300', web: 'citywater.example' }),
    b('brightline', 'Brightline Fiber', 'Utility', ['BRIGHTLINE'], { kind: 'Utilities', icon: 'wifi', phone: '(555) 772-9000', web: 'brightline.example' }),
    b('riverbend', 'Riverbend Pediatrics', 'Other', ['RIVERBEND PED'], { kind: 'Doctors', phone: '(555) 455-3200', web: 'riverbendpeds.example' }),
    b('bright-smile', 'Bright Smile Dental', 'Other', ['BRIGHT SMILE'], { kind: 'Doctors', phone: '(555) 455-8810', web: 'brightsmile.example' }),
    b('summit-auto', 'Summit Auto Loan', 'Loan Payment', ['SUMMIT AUTO'], { kind: 'Loans', icon: 'bank', phone: '(555) 920-6100', web: 'summitbank.example' }),
    b('cornerstone', 'Cornerstone Mortgage', 'Loan Payment', ['CORNERSTONE MTG'], { kind: 'Loans', icon: 'home', phone: '(555) 920-7700', web: 'cornerstone.example' }),
    // Banks
    b('cardmember', 'Cardmember Services', 'Card Payment', ['CARDMEMBER SERV'], { mark: '#3a4a7a' }),
    b('summit-bank', 'Summit Bank', '', [], { mark: '#1f8a8a' }),
    b('harbor-cu', 'Harbor Credit Union', '', [], { mark: '#1f5fb4' }),
    b('lakeside-bank', 'Lakeside Bank', '', [], { mark: '#18b876' }),
    // Employers start with Kids can see off
    b('sentinel', 'Sentinel Security', '', [], { mark: '#3a4a7a', kids: false }),
    b('ironside', 'Ironside Protection', '', [], { mark: '#7a2a4a', kids: false }),
    b('maple-clinic', 'Maple Family Clinic', '', [], { mark: '#18b876', kids: false }),
    // Subscriptions
    ...[['netflix', 'Netflix', '#e0203a'], ['disney', 'Disney+', '#1f5fe0'], ['adobe', 'Adobe Express', '#d9283a'], ['spotify', 'Spotify', '#1db954'], ['hulu', 'Hulu', '#18b876'],
      ['paramount', 'Paramount+', '#2a6af0'], ['peacock', 'Peacock', '#f2c316'], ['audible', 'Audible', '#f2a516'], ['claude', 'Claude', '#d97757'], ['xbox', 'Xbox', '#107c10']]
      .map(([id, name, mark]) => b(id, name, 'Subscription', [], { mark, online: [name.toUpperCase().replace(/[^A-Z ]/g, '')] })),
  ];

  // name: only when it isn't called what its business is. tracked: a geofence, 100 at most; a doctor's address needn't be
  // one. at: its position, set by standing there. Who sees one follows its business; with none, adults only.
  const l = (id, business, address, more) => ({ id, business, address, ...more });
  d.locations = [
    { id: 'home', name: 'Home', home: true, address: '1418 Juniper Ln', at: [35.52917, -97.61842], tracked: true },
    l('sams-elm', 'sams-club', 'Elm St', { tracked: true }), l('taco-main', 'taco-bell', 'Main St', { tracked: true }), l('quiktrip-9', 'quiktrip', 'Hwy 9', { tracked: true }),
    l('pizza-oak', 'pizza-hut', 'Oak Ave', { tracked: true }), l('walgreens-5th', 'walgreens', '5th St', { tracked: true }), l('dollar-4', 'dollar-general', 'Route 4', { tracked: true }),
    l('lakeshore-harbor', 'lakeshore', '400 Harbor Rd'), l('prairie-commerce', 'prairie', '12 Commerce Way'), l('electric-power', 'electric', '900 Power Ln'), l('water-main', 'city-water', 'City Hall, 1 Main St'),
    l('brightline-tower', 'brightline', '55 Tower Rd'), l('riverbend-river', 'riverbend', '210 River St, Suite 4'), l('smile-maple', 'bright-smile', '78 Maple Ave'),
    l('summit-plaza', 'summit-auto', '1 Summit Plaza'), l('cornerstone-keystone', 'cornerstone', '300 Keystone Blvd'),
    // Job sites
    { id: 'harbor-medical', name: 'Harbor Medical' }, { id: 'port-terminal', name: 'Port Terminal' }, { id: 'city-hall', name: 'City Hall' }, { id: 'lakeside-mall', name: 'Lakeside Mall' }, { id: 'first-street', name: 'First Street Bank' },
  ];
})();
