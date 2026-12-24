# Businesses and locations

One list answers "who do we shop with, eat at, pay, call or work for", and one answers "where is it" (decisions 186–189, Jen, Dec 23). Everything else keeps an id and reads the rest. The tables are in `02-data-model.md`.

## Each fact is entered once

| Fact | Lives on | Read by |
| --- | --- | --- |
| Name, main phone, website, category, charge descriptors, provider kind, In Retailer Totals, Convenience Run, Kids can see | business | everything below |
| Address, position, radius, that site's own phone | location | Places, Providers, arrivals, the directions to a doctor |
| Policy and account numbers, covers, renewal | providerDetails | Providers, renewals on the calendar |
| Amount, date and account of a purchase | transaction | quick logs, bill payments |

- **A link is the id, never a copy of the name.** Renaming a business renames it everywhere, past records included.
- **A link that can be worked out isn't stored.** A loan or card bill gets its business from the loan's or card's account. A promotion gets its bank and owner from its account. A location gets its business's category. A transaction's location is the one its quick log's visit was at.
- **Copies are allowed in two cases only**, both because a kid's phone can't open the original: the job and site label on a shift, and the stored totals in `12-records-and-conventions.md`. The app writes them; nobody types them.
- **A link leads to one record, never to nowhere.** Deleting a business or location with links asks for a replacement. That is also how two duplicates become one.
- **Two phones adding the same business save one**: its id comes from its name.

## Businesses

- **The whole list** opens from a Businesses tile on Money, adults only (decision 191).
- **Views, not lists.** Providers shows the businesses with a provider kind; Retailer Totals shows those with In Retailer Totals on. Adding from either opens the same form.
- **Add Business** is on the details of a charge with no business, adults only (decision 192). It opens the form with the name and descriptor filled in from the bank's wording. When the business is already on the list under other wording, picking it there adds this descriptor to it instead of making a second one. Charges that match, past ones included, then link by themselves.
- **Which charge is whose.** A charge belongs to the business whose descriptor its wording contains, the longest when several do. Spaces, punctuation and capitals don't count, and a descriptor starts at the start of a word. Every wording the charge has had counts, so one that posts under another keeps its business. An adult's phone works it out again whenever something changes, so a new descriptor reaches earlier charges. Descriptors have at least three characters, and no two businesses share one.
- **On a charge**, the list shows the business's name and its details show the bank's wording too (decision 190). Where a kid can't see the business, they see the bank's wording.
- **Its category** is on its charges unless an adult picked another on the charge. It's read from the business, not copied.
- **Archived**, a business keeps the charges it has and leaves the lists to pick from. **Deleted**, its charges, nights and descriptors go to the one picked in its place; restored, it takes its descriptors back, and its charges with them.
- **Charge descriptors** find its charges on every account, so a bill needs no statement name of its own. A bill or subscription keeps one only to tell two at the same business apart.
- **Who sees it**: Kids can see on, the kids' money key; off, the money key. Every phone holds the kids' money key, so kids still see providers' names, phones and addresses, never `providerDetails`. An employer added from a job starts with it off, since jobs are adults-only.
- **Dining Out** in Waste View is every charge in the Dining category (decision 189). Convenience Run stays a setting on the business, since no category says it.
- **Favorite restaurant and Favorite store** on a profile stay as typed and are matched by name, as Favorite dinner is to meals (decision 176).

## Locations

- **A location may name a business; it doesn't have to.** The Sam's on Elm St names Sam's Club. Home, a park and a relative's house name none.
- **Home** is a location, marked as home; there is one. It's first under Saved Places. Its position is set by standing there and tapping **Use Current Location**, which works in Chrome and in the Android app and sends nothing to a map service. Leaving and arriving there is what the trip reminder watches (decision 185).
- **Tracked** is a switch: a doctor's address is a location without being a geofence. Those not tracked fold under **Not Tracked**. Android's limit of 100 counts tracked ones.
- **Who sees it**: the same key as its business; with no business, Home included, the money key, as saved places were planned.
- **Visits** name the location, never the business too.
- **Calls** keep the number called and name the business; when the number is one location's own, that says which.
- **Job sites** are locations, and may name the employer.
