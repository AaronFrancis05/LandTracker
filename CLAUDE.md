# Ttaka

Helps people in Uganda check land before they pay for it. One land file per piece
of land: tenure, people, documents, checks, result, shareable report.
The full plan is in HANDOVER.md. Work on one phase at a time.

## Never break these
1. Never say or imply that land is "safe", "verified" or "genuine", or that the app
   confirms ownership. Say what was checked, by whom, and when.
2. Ttaka is not the land registry. Do not scrape UgNLIS, automate its login,
   or store anyone's UgNLIS password.
3. Never invent a law, fee, notice period or office. Legal content lives in
   `content/` with a source, a review date and a reviewer. Unreviewed text is
   shown only with a label that says an advocate has not reviewed it (Aaron, 25 Dec 2026).
4. Land files are private by default. The only public view is a listing the seller chose
   to publish, and it shows an approximate area. No search of people or owners.
5. Never ask buyers for a National ID. Seller ID (Phase 5 only) sits in separate,
   restricted storage and is never shown to anyone but the reviewer.
6. A phone GPS outline is a sketch, not a survey. Always label it that way.
7. No secrets in Git or in `EXPO_PUBLIC_` variables.
8. Growth Map: areas only, never plots, owners or prices. Always show confidence and the
   date the data ends. Never train on private land files.
9. Marketplace: no land file, no listing. A person approves every listing. Seller proof
   never counts as a buyer's check. The land price never passes through the app.
10. No verified deal, no commission. Commission status comes only from `lib/commission/`.
   Reviewers never see the price or commission. No paid ranking.

## Code
- Expo Router app in `app/` (no `src/`). Lowercase route files. TypeScript strict, no `any`.
- Check rules are pure functions in `lib/checks/`, with tests. Screens never decide results.
- Every table has row level security, with a test proving user B cannot read user A's data.
- All visible text goes through `i18n/`. English first, then Luganda.
- Money in UGX, no decimals. Dates as `24 Dec 2026`.
- Colours and spacing come only from `constants/theme.ts`.
- Every screen has loading, empty, error and offline states.

## Before you say it is done
- `npm run verify` passes: types, lint, tests, styles, bundle.
- `expo export` can exit 0 with no output. The bundle check must confirm that an
  `.hbc` file exists.
- Work on a branch. Never push to `main`. Ask before deleting data or changing
  database rules.
