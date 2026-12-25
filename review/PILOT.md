# Before and during the pilot

The app is built. These steps need people. The full reasons are in [HANDOVER.md](../HANDOVER.md), Phase 4 and Phase 5.

## Before anyone uses it

- [ ] Choose the pilot area and the advocate.
- [ ] Send the advocate [ADVOCATE.md](ADVOCATE.md). For each approved item, set `reviewedBy` and `reviewedOn` in `content/`. The live app then shows it.
- [ ] Fill in the square brackets in the sign-up text (`content/consent.ts`): the company's legal name, address, contact, and the companies that host the service. Nobody can sign in to the live app until the text is approved.
- [ ] Register with the Personal Data Protection Office.
- [ ] Give a Luganda translator [luganda.csv](luganda.csv). A person translates it, not a machine alone. Lines with a note can still change: translate those last. Luganda appears in Settings when every line is done.
- [ ] Make a build (Android package `com.ttaka.app`) and test it on a low-cost phone:
  - [ ] sign in, sign out and sign in again
  - [ ] make a full land file in flight mode, with photos, then reconnect: nothing is lost
  - [ ] read the screens in bright sun
- [ ] Set up sign-in emails (README, "Sign-in codes") and web hosting for report links.
- [ ] Delete a test account and see that its files are gone.

## During: 20 to 30 real purchases

Ask for consent first. Watch people use the app; do not only ask them. For each person, write down without names:

| Number | Type of land | Where did they stop or hesitate? | Problem found? | Before paying? | What do they say "Checks complete" means? |
|---|---|---|---|---|---|
| 1 | | | | | |

`supabase/pilot.sql` counts the rest. It shows totals only.

## Go on only if

- at least 60% answered every critical check
- at least 3 buyers found a serious problem **before** paying
- **no one** read "Checks complete" as "guaranteed"

If people stop halfway, fix the checks. Do not add features.

## Before the first public listing

- [ ] Written legal advice: is Ttaka a real estate agent, and must it register with the Financial Intelligence Authority? The questions are at the end of ADVOCATE.md.
- [ ] The seller agreement, finished by an advocate. The square brackets in `content/seller-terms.ts` are business decisions: rate, time limits, refunds, contact. Tax and invoices, checked by an accountant.
- [ ] Published terms, a complaints process and a way to appeal.
- [ ] Who reviews listings, and how many a day. Set `role` to `reviewer` in `profiles` for each of them, by hand.
- [ ] How long seller ID records are kept.
- [ ] Turn on `marketplace_enabled`, with 10 to 20 invited sellers. Commission stays off until the legal steps are done.

## Before the Growth Map is shown

See [ml/README.md](../ml/README.md): 20 places to check, and whether a map that ends in June 2023 helps people.
