# LandTracker: handover for Claude Code

Owner: Aaron Francis Taremwa
Repository: https://github.com/AaronFrancis05/LandTracker
Written: 24 December 2026, from `main` (`e87f29f`) and `dev` (`0384935`)

## Start here

**Aaron:** copy this file into the root of the project on the `dev` branch, open Claude Code there, and paste this:

> Read HANDOVER.md in full. Do Phase 0 only, on a new branch from `dev` called `phase-0-repair`. Follow the order given. Run every check in the Phase 0 "Done when" list and show me the results. Do not start Phase 1 until I say so.

Use the same prompt for each later phase, changing the number. For the development prediction model, use this one any time after Phase 0:

> Read HANDOVER.md in full. Do step G0 of the Growth Map track only, on a branch called `growth-g0`. Work only inside `ml/`. Show me the data you found, its limits and its licences before training anything.

**Claude Code:** sections 1 to 6 say what to build and which rules apply. Section 7 is the work. If this file and the code disagree, trust the code and tell Aaron. If this file and the README disagree, trust this file: the old README describes a different product (section 3).

---

## 1. The end goal

> **Land sellers and buyers in Uganda meet directly, and before any money moves, both can see what has been checked, what has not, and who else has a claim.**

LandTracker does two jobs that depend on each other:

1. **Verify first.** Test whether the land is real, whether the seller has the right to sell it, and whether anyone else has a claim or a dispute.
2. **Then connect.** Link buyers with owners and land organisations whose land has been through those checks.

**How it earns:** a commission from the seller when a sale completes, and only if the checks were completed first. **No verified deal, no commission.** A marketplace without checks would only help fraud move faster.

**What "verify" means here.** LandTracker compares the seller's claims with official records, documents and what is on the ground, and shows the evidence. It cannot declare that a title is valid. Only the land registry and the courts can. So the work is verification, but the words on screen are facts: "Search letter bought by LandTracker on 3 Dec 2026 shows the seller as owner".

LandTracker keeps one **land file** for each piece of land. The file holds the location, the type of ownership, the people involved, the documents, and a list of checks that changes with the type of land. It ends in a plain result and a report that can be shared with family, a lawyer or a bank.

### Why this goal

"Solve Uganda's land problems" is the mission. It is too wide to build. This goal is the part an independent app can deliver first, for these reasons:

1. **The harm is large and rising.** Police recorded 663 land fraud cases in 2025, up from 397 in 2024 [1]. In a 2022 survey, 23% of people said their household had been in a land dispute in the past five years [2].
2. **It is cheapest to stop before payment.** Afterwards the choices are court, police or loss.
3. **The register does not show everything.** The government portal (UgNLIS) sells a title search for UGX 10,000 [3]. A search letter does not show occupants on the ground or whether a spouse agreed [4]. About 30% of land was titled by 2024 [5], so most land has no title to search.
4. **It does not compete with government.** UgNLIS is the official record. LandTracker helps people use it and records the checks it does not cover.
5. **It cuts out the weak link.** Unlicensed brokers and middlemen are widely blamed for land fraud [1]. Letting both sides deal directly, with the evidence in view, removes much of their power.
6. **Everything else grows from it.** The marketplace, dispute help, titling support and planning data all need the same well-kept land file.

### How it leads to development and growth

| Stage | What people get | What the country gets |
|---|---|---|
| 1. Protect | Problems found before money is paid | Fewer fraud cases and bad sales |
| 2. Connect | Owners and buyers deal directly, with checks in the open | A more honest land market |
| 3. Resolve | A dated record of boundaries, agreements and mediation | Disputes settled earlier, closer to home |
| 4. Grow | A file ready for a title or customary certificate, a loan or an investor, and a map of where development is heading | More documented land, and evidence for planning roads, services, housing and industry |

Build stage 1 now. Stage 2, the marketplace, is Phase 5 and starts after the Phase 4 pilot shows that the checks work. Stage 3 follows. For stage 4, the **Growth Map**, which predicts where development is heading, can be researched in parallel because it uses public data (section 7, Growth Map track).

### Who it is for

- **First user:** a person about to buy a plot in or near Kampala, including Ugandans abroad buying through relatives.
- **Seller:** an individual owner, a family, or a land organisation with land to sell (Phase 5).
- **Helper:** the person assisting a buyer, such as a relative, a lawyer or a paralegal.
- **Later:** rural customary landholders, reached **through trained helpers**. A 2026 study put rural smartphone ownership at 10%, against 34% in towns [6]. An app alone will not reach them.

### What the goal looks like when it is working

There are two ways in: land found somewhere else, and land listed on LandTracker.

**Land found somewhere else**

Sarah wants to buy a plot in Mukono. The seller says it has "no problems".

1. She opens LandTracker and creates a land file. She answers: "What is the seller selling?" and picks **Kibanja on mailo land**.
2. The app lists the checks for a kibanja, not a general list. One is the landlord's written consent.
3. She visits, takes photos, and marks who lives or farms there. The app works without internet and saves later.
4. The app explains how to buy the official search on UgNLIS. She uploads the search letter.
5. The landlord has not consented. The result turns to **Stop: problem found** and says why, what it means and who to see.
6. She shares the report with her brother in London. She does not pay.

```
+----------------------------------+
|  Plot at Seeta, Mukono           |
|  Kibanja on mailo land           |
|                                  |
|  STOP: PROBLEM FOUND             |
|  The landlord has not agreed     |
|  to this sale in writing.        |
|  [ What to do next ]             |
|                                  |
|  Checked OK            6         |
|  Problem               1         |
|  Not checked yet       5         |
|                                  |
|  [ Continue checks ]  [ Share ]  |
+----------------------------------+
```

**Land listed on LandTracker**

1. Mr Okello wants to sell his titled plot. He makes a land file, adds a search letter, his wife's written consent and photos taken at the plot. A reviewer approves it.
2. LandTracker has bought its own search letter, which matches his. Sarah searches Mukono and finds the plot. She sees what is done, and that the boundary has not been surveyed.
3. She messages him, books a visit and gets her own land file for the plot.
4. She pays a surveyor to open the boundary and buys her own search letter. Both are fine.
5. They sign with an advocate and Sarah pays Okello directly. The transfer is lodged.
6. Every critical check was done first, so LandTracker invoices Okello for its commission. Had a problem been found, it would have earned nothing.

### How we will know

- **Main measure:** land files where a serious problem was found **before** payment.
- **Marketplace measure:** sales finished with every critical check done **before** payment.
- **Trust measure:** commission refunded because a review missed something. The target is zero.
- **Supporting measures:** files with every critical check done; reports shared; median days from creating a file to a result.
- **Not a measure of success:** downloads.

---

## 2. Where the project stands today

These points were tested on a fresh clone.

| Finding | Evidence |
|---|---|
| The code is a **subscription-tracker tutorial** with the LandTracker name on it | `constants/data.ts` holds Spotify, Notion and GitHub plans and a user called "Adrian \| JS Mastery" |
| No land feature exists yet | No parcel, title, tenure, map, document, database or land screen |
| `main` cannot build | `global.css` uses Tailwind 4 syntax with Tailwind 3 installed. `app/_layout.tsx` also loads font files that do not exist |
| `dev` cannot build | One invalid class, `tint-white`, at `global.css` line 49 |
| `dev` builds once that word is removed | Tested: Android bundle of 4.67 MB produced |
| **The build fails silently** | `npx expo export` exits with code 0 and writes no files. Do not trust the exit code |
| A clean install of `dev` fails | `npm ci` reports the lock file is out of sync (npm 10.9). The Clerk package causes the React version conflict |
| The installed Clerk package is deprecated | npm says to move from `@clerk/clerk-expo` to `@clerk/expo` |
| Two packages do not match Expo SDK 54 | `expo-secure-store` 55 (needs ~15.0.8) and `react-native-get-random-values` 2 (needs ~1.11, and is never imported) |
| `.env` is committed on `dev` | It holds a Clerk **test publishable** key. That type is made to be public, so this is not an emergency, but the habit will leak a real secret later |
| Good news | On `dev`, TypeScript and ESLint both pass. The sign-in screens have a sound structure |

Screens that exist: sign-in, sign-up, a welcome line on Home, and one-word placeholders for Search, Profile and Onboarding. There is **no way to sign out**, and sign-in shows nothing if the account needs an extra step.

---

## 3. Review of the rules

The project has no rules file and no land rules. Its "rules" are the prompts inside `README.md`, plus the choices fixed in the styles, settings and sign-in code.

### Remove

| Rule today | Where | Why it should go |
|---|---|---|
| The three `PROMPT:` blocks (Clerk auth, subscription list, create subscription) | `README.md` | **Most urgent.** An AI tool may read them as instructions and build a subscription app |
| "Do NOT install any new packages" | `README.md` | Land files need a database, camera, documents and maps |
| "Study `src/components/`, `src/constants/`…" | `README.md` | There is no `src` folder |
| Subscription types, sample data and helpers | `type.d.ts`, `constants/data.ts`, `lib/utils.ts` | Wrong product. Also defaults to US dollars and US dates |
| Subscription, billing and unused styles | `global.css` | 63 of its 93 custom classes are not used on `dev` |
| Company logos (Spotify, Netflix, Adobe, Canva, OpenAI and others) and Expo/React sample images | `assets/`, `constants/icons.ts` | Unused, and other companies' trademarks |
| `reset-project` script | `package.json` | It points to a file that does not exist |
| The commented-out tab code | `app/(tabs)/_layout.tsx` | Dead code |
| `.idea/` folder and `.env` | `dev` branch | Personal and environment files do not belong in Git |

### Improve

| Rule today | Problem | Better rule |
|---|---|---|
| "Track every recurring spend", "managing subscriptions", "billing history" | Wrong promise on the sign-in screens | Land wording, written for someone about to buy land |
| Email and password required (8+ characters) | Many users rely on a phone number more than email | One-time code by email first, then by phone before the pilot. No password to forget. **Changed by Aaron on 29 Dec 2026:** email and password (8+), plus Google on Android and Apple on iPhone |
| Every screen needs sign-in | People cannot judge the app before handing over details | Guides and a sample land file are open. Sign-in is needed only to save. **Changed by Aaron on 29 Dec 2026:** an account comes first. Only a shared report, the privacy page and the page about deleting an account are open |
| `.gitignore` covers `.env*.local` only | `.env` gets committed | Ignore `.env` and `.env.*`; keep a `.env.example` with names only |
| Colours and spacing are written in three places | `global.css`, `tailwind.config.js` and `constants/theme.ts` drift apart | One source: `constants/theme.ts`, imported by the Tailwind config |
| Orange `#ea7a53` used for links on cream | Contrast is 2.69:1; the accessibility minimum for text is 4.5:1 | Keep orange for button backgrounds. Use a darker shade for text |
| App name spelled `landtarcker` | Appears in `package.json` and three times in `app.json` | `landtracker`. Fix before any store release, because the link scheme depends on it |
| `any` types in the sign-in and tab code | Hides mistakes | Real types; check before use |
| Capitalised route files (`Search.tsx`, `Profile.tsx`) | Break on some systems | Lowercase route names |

### Add

These were missing and matter most. They are written out in sections 4 and 5: the land rules, the limits on what the app may claim, privacy, evidence, offline use, and tests.

---

## 4. `CLAUDE.md` to create in Phase 0

Put exactly this in the project root. Keep it short, because it is read in every session.

```markdown
# LandTracker

Helps people in Uganda check land before they pay for it. One land file per piece
of land: tenure, people, documents, checks, result, shareable report.
The full plan is in HANDOVER.md. Work on one phase at a time.

## Never break these
1. Never say or imply that land is "safe", "verified" or "genuine", or that the app
   confirms ownership. Say what was checked, by whom, and when.
2. LandTracker is not the land registry. Do not scrape UgNLIS, automate its login,
   or store anyone's UgNLIS password.
3. Never invent a law, fee, notice period or office. Legal content lives in
   `content/` with a source, a review date and a reviewer. Unreviewed = not shown.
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
```

---

## 5. Land rules the app must follow

### The first question decides everything

Tenure and interest are different things. Store both.

- **Tenure:** mailo, freehold, leasehold, customary, not sure
- **What is being sold:** the title, a kibanja (occupancy on someone else's titled land), a lease, a customary holding, not sure

"Not sure" is a valid answer. It opens a short guide, and the result cannot be "Checks complete" until it is settled.

### Check status

`todo`, `ok`, `problem`, `not_applicable` (needs a reason)

A check marked `ok` without a photo or document is shown as **"Told to us, no proof"**.

### Result

Worked out in this order:

1. Any critical check is `problem` → **Stop: problem found**
2. Tenure is not settled, or any critical check is `todo` → **Not ready: N checks left**
3. All critical checks are `ok` or have a reasoned `not_applicable` → **Checks complete**. Always add: "This is not a guarantee of ownership. Ask an advocate before you pay."

No scores, percentages or green shields. A file at "90% safe" can still be fraud.

### Checks for version 1

All are critical unless marked. **[L]** has a legal or official source below. **[P]** is good practice. An advocate must confirm every row before launch.

| ID | Check | Applies to | Basis |
|---|---|---|---|
| `seller_identity` | The seller's ID was seen and matches the documents | All | [P] |
| `authority_to_sell` | If selling for someone else or a dead person's estate, the legal authority was seen | All | [P] |
| `family_consent` | If a family lives on the land or lives from it, the spouse consented **in writing** | All | [L] Land Act Cap 236, s. 40; without it a sale was held void [7] |
| `occupants` | Everyone living, farming or burying family there is recorded | All | [L] s. 29 protects lawful and bona fide occupants [8] |
| `site_visit` | Someone trusted visited in person | All | [P] |
| `neighbours` | Neighbours and the LC1 confirmed the boundaries and said whether there is a dispute | All | [P] |
| `disputes` | Asked about court cases, clan disputes and caveats | All | [P] |
| `protected_land` | Not in a wetland, forest or road reserve | All | [P] |
| `plot_size` | A residential or commercial plot is at least 450 m² | All | [L] Administrative Circular No. 2 of 2026 [9] |
| `subdivision` | If cut from a larger plot, the planning committee gave permission | All | [L] Same circular [9] |
| `registry_search` | An official UgNLIS search letter is attached | Title, lease, kibanja | [L] [3] |
| `title_match` | Name, plot, block or volume and folio, and size match the search letter | Title, lease | [P] |
| `encumbrances` | No unresolved mortgage, caveat or court order in the letter | Title, lease | [P] |
| `boundary_survey` | A registered surveyor opened the boundaries | Title, lease | [P] |
| `lease_terms` | Years left, ground rent and any consent needed are known | Lease | [P] |
| `landlord_consent` | The registered owner was offered first option and consented **in writing** | Kibanja | [L] s. 35 and 36; the tenancy can be lost without it [10] |
| `ground_rent` | Busuulu receipts were seen | Kibanja | [P] |
| `clan_consent` | Family and clan heads agreed, with names recorded | Customary | [P] |
| `customary_certificate` | If a certificate (CCO) exists, the issuing office confirmed it | Customary, not critical | [P] |
| `written_agreement` | An advocate prepared or reviewed the agreement, with witnesses | All | [P] |

### Rules are content, not code

Uganda's land rules changed twice in 2026 alone. The Land Act sections were also renumbered: spousal consent was s. 39 and is now s. 40. So:

- Each check is a record in `content/checks/` with: `id`, `appliesTo`, `critical`, `question`, `why`, `howTo`, `whoToSee`, `sources[]`, `reviewedBy`, `reviewedOn`, `version`.
- A land file keeps the version it was checked against.
- A search letter shows its age. Warn after 14 days. That number is a starting choice; an advocate should confirm it.

---

## 6. Design and technical decisions

### Decisions

| Topic | Choice | Reason |
|---|---|---|
| App | Keep Expo, Expo Router, NativeWind 4 | Already there and works once repaired |
| Database, files | Supabase: Postgres with PostGIS, private storage | Access rules sit beside the data |
| Sign-in | **Supabase Auth, replacing Clerk** | The Clerk package must be replaced anyway, there are no users to move, and it means one service instead of two. *If Aaron prefers Clerk, use `@clerk/expo`; both options were tested and install cleanly* |
| Offline | `expo-sqlite` for drafts and a queue of uploads | Site visits often have no signal |
| Map | One pin in version 1. Outline sketch later | A pin is enough to find the plot |
| UgNLIS | Guided steps, a link and an upload | No public API was found. Seek a formal agreement later |
| Legal or ownership AI | None | A confident wrong answer about land could cost someone their home |
| Machine learning | Growth Map only, as a separate Python batch job in `ml/` | It can be tested against what really happened. Ownership cannot |

### Data model (version 1)

```
profiles        id, display_name, language, role
land_files      id, owner_id, title, tenure, interest, district, county, subcounty,
                parish, village, block, plot, volume, folio, size_m2,
                location (point), content_version, created_at, archived_at
check_results   id, land_file_id, check_id, status, note, reason,
                checked_by_name, checked_on
documents       id, land_file_id, check_id, kind, storage_path, sha256,
                issued_on, uploaded_by
people          id, land_file_id, name, relation (seller, spouse, landlord,
                occupant, neighbour, lc1, witness, other), phone, note
events          id, land_file_id, actor_id, action, detail, created_at   (add only)
reports         id, land_file_id, snapshot (json), token_hash, expires_at, revoked_at
consents        id, user_id, text_version, given_at, withdrawn_at
```

- The result is always calculated from `check_results`. Do not store it as an editable field.
- A shared report is a **frozen copy** with an expiry date. It never gives live access, and it leaves out phone numbers and the exact pin unless the owner includes them.
- `events` cannot be edited or deleted by users, so the history can be trusted.

### Privacy

A land file says who owns what, where, and that they have cash to spend. In the wrong hands it helps a land grabber.

- Uganda's Data Protection and Privacy Act requires those who collect personal data to register with the Personal Data Protection Office [11]. **Aaron must do this before the pilot.**
- The database will sit outside Uganda. Consent is one lawful basis for that [11], so ask for it clearly at sign-up.
- People recorded in a file (seller, neighbours) did not sign up. Collect the least needed.
- Provide "download my data" and "delete my account" inside the app.
- No personal data in logs, analytics or error reports.

### Screens

| Screen | Purpose |
|---|---|
| Welcome | One sentence, a sample file, "Start a land check" |
| Home | My land files, each with its result; button to add one |
| New file | What is being sold → where → who is selling. One question per screen |
| Land file | Result at the top, then checks grouped: Problem, To do, Done |
| Check | The question, why it matters, how to do it, who to see, add proof |
| Report | Preview, share, set expiry, cancel sharing |
| Learn | Short guides to each tenure and to UgNLIS |
| Settings | Language, privacy, download data, delete account, sign out |
| Find land (Phase 5) | Search, filters and a map of approximate areas |
| Listing (Phase 5) | Photos, price, size, tenure, what was checked and what was not, "Ask the seller", "Report this land" |
| Sell land (Phase 5) | Turn a land file into a listing, see what is missing, follow the review |
| Messages (Phase 5) | Chats and visit times, grouped by listing |
| Reviewer page (Phase 5) | A simple private web page for approving listings and handling reports |

Bottom tabs to begin with: **My land, Learn, Settings**. In Phase 5: **Find land, My land, Messages, Learn, Settings**. Drop the empty Search tab until then.

**Decision, 31 Dec 2026 (Aaron):** the marketplace is switched on in the live database before the Phase 4 pilot, so all five tabs show. Commission and the Growth Map stay off. Every other marketplace rule still holds: no land file, no listing, and a person approves each one.

**Decision, 31 Dec 2026 (Aaron):** the app follows the approved design files (110 screens, from "Ttaka handoff.zip"). The rules are in `DESIGN.md`. Screens 1 to 73 and 108 are built. Later the same day he asked for the rest: screens 74 to 107, 109 and 110 (surveyors, land companies, other professionals, buyers abroad), selling in separate steps, how many people looked at a listing, a link for a listing, and alerts for new land. They are built, their four migrations (`20261231090000` to `20261231102000`) are live, and `helpers_enabled` is on. Aaron chose to switch it on before the first surveyor, company or advocate has joined, so that they can join. The text about buying and signing from abroad shows with its label that an advocate has not reviewed it.

**Decision, 31 Dec 2026 (Aaron):** live video, phone notifications and text messages are built too. The migration `20261231110000` and the functions `call-relay`, `send-notifications` and `send-text` are live. The first two do nothing useful until their keys are there, and text messages stay off. The video call is Ttaka's own: no other app opens.

| Part | How it works | What it needs outside the code |
|---|---|---|
| Video call at the land | A call belongs to one open visit of a person who may use video. WebRTC runs in a small web page (`lib/video/html.ts`), so the app has no extra package for it. The phones find each other through `call_step` in the database, which checks the permission every time, so taking video away ends the call. Nothing is recorded. | A relay for mobile networks that block direct calls: a Cloudflare Realtime TURN key as the secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` of the function `call-relay`. Without it many calls on mobile data will not get through. |
| Notifications (Android) | Rows in `notifications` for people who switched them on, sent by the function `send-notifications` through Firebase. They never say what was written, a name, a price or which land. iPhone comes with the Apple account. | A Firebase project: `google-services.json` in the build (`android.googleServicesFile` in `app.json`), its service account key as the secret `FCM_SERVICE_ACCOUNT`, and `notify_url` in `app_settings`. |
| Text messages | **Version 2, off.** The function `send-text` sends the link for a visit or an agreement through Africa's Talking, with fixed words, only to Ugandan mobile numbers, 20 a day for each person. The number is never kept. | The secrets `AT_USERNAME`, `AT_API_KEY`, `WEB_URL` and, if there is one, `AT_SENDER_ID`. Then `texts_enabled` in `app_settings`. |

**Every Android build starts with `npx expo prebuild --clean`**, in a folder with a short path such as `D:\tb`. That makes the `android` folder afresh, so never change a file in it by hand: it is lost. Changes go in `plugins/`. `with-short-paths` stops Windows from failing on long folder names, and `with-material-theme` gives the calendar and clock their colours.

**Decision, 31 Dec 2026 (Aaron):** everything that people do happens in the Ttaka app, with a Ttaka account. That includes a helper who visits land, the video call, somebody who must agree to a sale, a shared report and a listing that somebody sends. The web address only describes the app. The migration `20261231120000` puts this in the database:

- A link belongs to the first account that opens it, and works for nobody else. After that the visit or the question is on the first page of the app ("Asked of you"), and the next visits of the same helper need no link.
- The buyer sees which account took the link. They can give the visit to somebody else; what the first person did not send yet is cleared.
- The seller, their family, and anybody who also wants to buy cannot take a visit for a buyer. Two people who must agree cannot use one account.
- Without an account the database shows no report, listing, visit or question.

| Link | In the app |
|---|---|
| `/visit#…`, `/agree#…`, `/r#…`, `/land#…` | `app/+native-intent.ts` reads it. It waits on the phone until the person has signed in and agreed to the consent text (`lib/session/waitingLink.ts`), then its page opens. |

**Web page:** `npm run site` (`scripts/make-site.mts`) writes plain pages into `dist/site`: what the app does, the privacy text, how to delete an account, and one page behind the links above with the button "Open Ttaka". It needs no packages and has no sign-in, database or camera. Words are in `i18n/site.ts`; checks, privacy text, colours and logo come from the app. The app screens in `site/screens` are real screens with made-up examples: take them again when those screens change. `vercel.json` has the settings (project `ttaka`, https://ttaka.vercel.app, linked to GitHub: a push to another branch makes a private preview, a push to `main` replaces the public site). The address is in `EXPO_PUBLIC_WEB_URL` in `.env`, and goes into the Supabase secret `WEB_URL` when text messages start.

**Live since 31 Dec 2026:** the migration `20261231120000`, `send-notifications` version 2, and the web page. On 2 Jan 2027 a new Android app was built for phones and the emulator (signed with the test key, not for a store). On the emulator it opens, and a visit link asks the person to sign in. Still to test on a real phone: the camera and the sound in a video call. Apps built before this cannot open a visit or a question from a link. `send-text` still has its old words; publish it again when text messages start in version 2.

Test on a real phone before release: the helper's camera and sound in a call. The call was tested between two browser windows. The small Android emulator on this laptop stops responding when the camera opens, so the camera page inside the Android app is not proven.

Before a store release:

- Change "Ttaka is not in the app stores yet" in `i18n/site.ts` and add the store buttons.
- The page to delete an account needs an email or phone number for people who no longer have the app. The privacy text has the same gap.
- Links can open the app directly, without the page between, when there is a real release key: add `assetlinks.json` and `intentFilters` with `autoVerify`. Do not do it with the present test key, which is public.

Style: calm and official rather than playful. Short sentences, large touch areas (48 px or more), and status always shown by **word and icon**, never by colour alone. Test on a low-cost Android phone in sunlight.

---

## 7. The work

Finish and review each phase before starting the next.

### Phase 0: Repair and clean

No new features.

1. Branch from `dev`. Remove `tint-white` from `global.css`; colour the tab icons with the `tintColor` style on `Image`.
2. Run `git rm --cached .env` and `git rm -r --cached .idea`. Fix `.gitignore`. Add `.env.example`.
3. Replace `README.md` with a real one: what the app is, how to run it, a link to this file. **All `PROMPT:` blocks go.**
4. Create `CLAUDE.md` from section 4.
5. Delete everything in the "Remove" table. Before deleting an image or class, search the code to confirm it is unused.
6. Fix the name to `landtracker` in `package.json` and `app.json`. Ask Aaron for the Android package name.
7. Remove Clerk and `react-native-get-random-values`. Set `expo-secure-store` to `~15.0.8` and `babel-preset-expo` to `~54.0.10`. Delete `package-lock.json`, run `npm install`, then prove that `npm ci` works. The sign-in screens will need a temporary placeholder; keep their layout for Phase 1. *This route was tested on a scratch copy: types and lint pass, Expo reports the packages as up to date, and the Android bundle is produced.*
8. Make `constants/theme.ts` the single source of colours and spacing. Fix the link colour.
9. Add `npm run verify`: `tsc --noEmit`, lint, tests, a Tailwind compile, and an Android export **that fails if no `.hbc` file is produced**. Run it in GitHub Actions on every pull request.
10. In a **separate** pull request, move from Expo SDK 54 towards the current SDK (58 when this was written), one version at a time, running `verify` at each step. If NativeWind breaks, stop and report.

**Done when**
- `npm ci` and `npm run verify` pass on a fresh clone
- Putting `tint-white` back makes `verify` fail (then remove it again)
- `git grep -i -E "subscription|spotify|js mastery|billing|landtarcker"` finds nothing outside `HANDOVER.md`
- The app opens on an Android phone and shows Home

### Phase 1: Foundation

1. Set up Supabase with migrations in `supabase/migrations/`. Create the tables in section 6 with row level security.
2. Sign-in by emailed code. Include wrong code, expired code, resend and no internet. Add sign-out.
3. Consent screen, "download my data" and "delete my account".
4. The three tabs, `i18n/` with English, and shared parts: button, text field, status label, empty state, error state.

**Done when**
- Tests prove user B cannot read, change or guess user A's files, documents or reports
- Deleting an account removes its rows and its stored files
- Sign-in, sign-out and sign-in again work on a real phone

### Phase 2: The land file

1. `lib/checks/`: which checks apply, and the result. Pure functions. **Write the tests first.**
2. `content/checks/`: every row in section 5, marked "not reviewed".
3. New file, land file and check screens. Photo and PDF upload to private storage.
4. Offline: create a file, tick checks and take photos with no signal, then sync. If two devices changed the same check, keep both in `events` and ask the user.

**Done when**
- Tests cover every tenure and interest pair, "not sure", one problem among many OKs, and `not_applicable` without a reason
- One critical problem always gives "Stop", whatever else is done
- A full file can be made in flight mode and appears after reconnecting, with no lost photos

### Phase 3: Search guide and report

1. Step-by-step UgNLIS guide with a link to the official portal, then upload of the letter.
2. Report preview, share link and PDF. Show the date, what was checked, what was not, who said so, and the "not a guarantee" line.
3. Expiry (7 days by default) and cancel.
4. Luganda text, translated by a person and not by machine alone.

**Done when**
- An expired or cancelled link shows nothing about the land
- A stranger reading only the report can say what is still unchecked

### Phase 4: Pilot, then decide

This phase is mostly people, not code.

1. An advocate reviews every check. Record the name and date in `content/`. The live app shows reviewed checks only.
2. Register with the Personal Data Protection Office.
3. Follow 20 to 30 real purchases in one area, with consent. Watch people use it. Do not only ask them.

**Continue to stage 2 only if** (starting targets, for Aaron to adjust):
- at least 60% complete every critical check
- at least 3 buyers find a serious problem before paying
- no one read "Checks complete" as "guaranteed"

If people stop halfway, fix the checks. Do not add features.

### Phase 5: Marketplace (linking sellers and buyers)

Start with 10 to 20 invited sellers in the pilot area, including two or three land organisations. An empty marketplace helps nobody, and a small one can be checked by hand.

**The rule that makes it different: no land file, no listing.** Anyone can post land on Facebook or WhatsApp. Here, a seller must show their checks first.

#### Who can sell

| Seller | What they must show |
|---|---|
| Individual owner | ID seen, and a document linking them to the land |
| Family or estate | The above, plus legal authority to sell for the family or estate |
| Land organisation or company | Company registration, a named contact with written authority, proof that the organisation **itself** owns the land or has the owner's written authority, and planning permission if the land was subdivided |
| Agent or broker | Not in the first release. Add once the Real Estate Bill's licensing rules are known |

The organisation rule matters: a newspaper investigation found companies advertising land they did not own, or had only paid a deposit on [21].

#### Before a listing goes live

1. The land file has every **seller check** that applies done **with proof**: `seller_identity`, `authority_to_sell`, `family_consent`, `occupants`, `plot_size`, `subdivision`, `registry_search`, `title_match`, `encumbrances`, `lease_terms`, `landlord_consent`, `ground_rent`, `clan_consent`. The other checks (visit, neighbours, disputes, protected land, boundary survey, agreement) belong to the buyer and may show as "Not checked yet".
2. Photos were taken at the land, in the app.
3. No other live listing has the same block and plot, or the same pin.
4. **A person reviews it.** Nothing is published automatically.

A critical problem blocks the listing. If one appears later, the listing pauses by itself. Listings expire after 60 days unless the seller confirms them again.

#### How a sale moves

`Find → Ask → Visit → Check → Agree → Hand over`

1. **Find.** Search by area, price, size, tenure and purpose (home, farm, business, industry). Each listing shows what was checked, by whom and when, and **what is still unchecked**.
2. **Ask.** Messages stay in the app. Phone numbers stay hidden until both sides agree to share.
3. **Visit.** Book a time. The exact place is shown only after the seller accepts. Give safety advice: go in daylight, take someone, carry no cash.
4. **Check.** The buyer gets **their own land file**. The seller's documents appear in it as "From the seller" and never count as the buyer's own checks.
5. **Agree.** The app shows the checklist and says to use an advocate. **Payment happens outside the app.**
6. **Hand over.** The seller marks it sold. The buyer keeps their land file and gets the steps to register the transfer.

#### Tables to add

```
organisations   id, name, registration_no, contact_user_id, status, reviewed_at
seller_checks   id, user_id or organisation_id, check_type, result, seen_on, seen_by
listings        id, land_file_id, seller_id, price_ugx, size_m2, purpose, area_name,
                approx_location, status (draft, in_review, live, paused,
                under_offer, sold, expired, removed), reviewed_by, expires_at
enquiries       id, listing_id, buyer_id, status, created_at
messages        id, enquiry_id, sender_id, body, created_at
visits          id, enquiry_id, proposed_at, status
listing_reports id, listing_id, reporter_id, reason, status, decided_by
```

#### Marketplace rules

1. **Never show a "verified" badge.** Write facts: "Seller's ID seen 3 Dec 2026", "Landlord's consent attached", "Boundary not checked".
2. **Commission only as set out in the Commission section below.** No paid ranking.
3. Checks stay free for buyers.
4. Show the public an approximate area only. Block and plot numbers go to signed-in buyers who ask, and each request is recorded.
5. Every listing has "Report this land". A serious report pauses the listing until a person decides. Tell the seller why and let them reply.
6. Warn on messages that ask for a deposit before the checks are done.
7. Keep Growth Map areas out of listing adverts and ranking, so that the app does not push land speculation.

#### Commission: earned only on a verified deal

LandTracker earns a commission when a sale completes. Verification comes first, always. The two are tied together like this:

> **No verified deal, no commission.**

**Commission becomes due only when all four are true**

1. The listing passed review.
2. The **buyer's own** land file reads "Checks complete". The seller's proof does not count.
3. No serious report on the listing is open.
4. The sale is finished, with proof: a transfer lodged for registration, or, for a kibanja or customary land, the signed agreement with all required consents.

If the result is "Stop" or "Not ready", LandTracker earns nothing from that sale.

**Terms to start with (Aaron decides the final ones)**

| Term | Starting choice | Reason |
|---|---|---|
| Rate | 2% of the sale price | Published Ugandan agent rates run from about 3% to 10% [22]. A lower rate gives people less reason to go around the app |
| Who pays | The seller only | The buyer should never feel the app is selling to them |
| When agreed | Before the listing goes live, in a signed agreement | No surprises at the end |
| How paid | An invoice to the seller, by bank or mobile money | LandTracker receives **its own fee only**. The price of the land never passes through the app |
| Listing cost | Free, except the actual cost of the official search | Commission covers the rest |
| Refund | Full, if the seller later proves to have had no right to sell and our review missed it | Puts LandTracker's own money behind its checks |

**Keep the money away from the checks**

Commission creates a reason to approve weak land. These rules remove it:

1. **LandTracker buys its own search letter** from UgNLIS for every titled or kibanja listing. It does not rely on the one the seller uploads, because letters can be forged. A person does this by hand with LandTracker's own account.
2. Reviewers are paid the same whether they approve or reject. Their screen never shows the price or the commission.
3. Only the buyer can mark the buyer's checks. Staff cannot.
4. Every listing says: "LandTracker earns 2% from the seller if this sale completes after the checks. If we find a serious problem, we earn nothing."
5. All listings pay the same rate. No paid ranking.
6. **Close the shortcut.** If skipping checks made the sale free, sellers would push buyers to skip them. So the seller agreement charges the same amount on any sale to a buyer met through LandTracker. When the checks were not complete, LandTracker does not keep it: the money goes to a separate fund that pays for searches and surveys for people who cannot afford them. An advocate and an accountant must confirm how to set this up.

**In the code**

```
deals        id, enquiry_id, stage (talking, visiting, checking, agreed,
             completed, cancelled), sale_price_ugx, completion_proof_id
commissions  id, deal_id, rate, amount_ugx, status (not_due, due, invoiced,
             paid, refunded, sent_to_fund), checks_snapshot, decided_at
```

- `lib/commission/` is a pure function with tests: the deal goes in, the status and reason come out. No screen or person can set `due` by hand.
- Save a frozen copy of the checks when commission becomes due, so that it can be audited.
- A server setting, `COMMISSION_ENABLED`, stays **off** until the legal steps below are finished. Listings can run without commission before then.

#### Before the first public listing (Aaron, not code)

- **Assume LandTracker will count as a real estate agent**, because it brings buyers and sellers together and earns commission. Get an advocate's written advice. Real estate agents are "accountable persons" under the Anti-Money Laundering Act and must register with the Financial Intelligence Authority [19]. Do this **before the first commission**.
- Check the status of the **Real Estate Bill**. In November 2026 government said it was preparing licences for land and property brokers [20]. No sign was found that it has become law. An earlier 2020 version defined agents by exactly this kind of work, and said an unlicensed agent could not recover commission [23]. If the new law keeps that, LandTracker needs a licence to be paid.
- Decide who reviews listings and how many they can handle each day. That number is the real limit on growth.
- Settle how long seller ID records must be kept. Privacy law pushes towards less; anti-money-laundering law may require more.
- Have the seller commission agreement written by an advocate, and ask an accountant about income tax, VAT and invoices.
- Publish terms, a complaints process and a way to appeal a removed listing.

**Done when**

- A listing cannot go live without its proof and a named reviewer, even if someone calls the database directly
- A new critical problem pauses a live listing within one minute
- Tests prove that a stranger cannot get the exact place, documents or phone number
- The seller's proof never turns a buyer's check to `ok`
- Commission tests cover: all complete; one problem; one check to do; an open report; no completion proof; a refund; and a sale where checks were skipped
- With `COMMISSION_ENABLED` off, no invoice can be created
- Blocked users cannot message each other, and message text never appears in logs

**Grow beyond the pilot only if** at least 5 sales finish with every critical check done before payment, and no listing turns out to be land the seller had no right to sell. One such case means stop and fix the review step.

### Growth Map track (machine learning)

This is the part that predicts where Uganda will develop next. It uses public data, not users' land files, so it can start **any time after Phase 0**, beside the main phases. It appears in the app only after it passes the tests below. Nothing here has been trained or tested yet.

**One idea, three different tools.** They cannot share one model, because the evidence behind each is different.

| Question | Method | Why |
|---|---|---|
| Where will building grow in the next 3 years? (housing, real estate) | **Machine learning** | There are yearly building maps to learn from |
| Where is a type of business missing? (clinic, fuel, school, shop) | **Gap score:** people nearby compared with services nearby | No record of which businesses succeeded or failed, so nothing to learn from yet |
| Where could industry fit? | **Suitability score:** main road, power, water, slope, distance to town, zoning | Uganda has only about 25 planned industrial parks [17]. Too few examples to train on |

Call only the first one a "prediction". Call the other two "scores", and show how they are worked out.

**Main data:** Google Open Buildings 2.5D Temporal. It gives yearly building presence, count and height for Africa from 2016 to 2023, free to use with credit [12]. Uganda's Sunbird AI has already used Open Buildings for electricity planning and for city profiles of Jinja and Fort Portal [13], so approach them as a possible partner.

**Other inputs, licence and coverage to be confirmed in G0:** OpenStreetMap roads and services, population grids, night lights, elevation and slope, wetlands and forest reserves, official physical plans, and industrial park locations.

**Limit to state openly:** this building data stops at 2023. The first model proves whether the method works; it is not yet a forecast from today. G0 must find newer data. One candidate is TEMPO, which covers 2018 to mid-2025 [14]; check whether it can be downloaded and used.

**Code layout**

- `ml/` holds Python with its own dependencies. It never ships inside the phone app.
- It runs as a batch job, at most a few times a year, and writes to one table. The app only reads that table.

```
growth_cells   cell_id, geom, model_version, data_until, horizon_years,
               growth_band (low, medium, high), confidence (low, medium, high),
               top_reasons, constraints, published_at
```

#### G0: Is it possible?

1. Take Kampala, Wakiso and Mukono. Split them into squares of 500 m.
2. For each square and year, work out the share of land covered by buildings.
3. Write `ml/DATA.md`: each source, its licence, years, gaps, and how old it is.

**Done when** the yearly building maps look right for 20 places Aaron knows, and a source for 2024 onwards is found or its absence is recorded.

#### G1: Prove it on the past

1. **Baselines first:** (a) growth continues as it did in the last two years; (b) growth happens next to existing buildings and main roads, as an earlier Kampala study found [18].
2. Train a gradient-boosted tree model (LightGBM). No deep learning unless this fails for a clear reason.
3. **Test on time:** learn from growth up to 2021 and predict 2021 to 2023.
4. **Test on place:** also hold out whole sub-counties the model has never seen.
5. **Do not leak the future.** Use the roads and services that existed at the time, from OpenStreetMap history. Today's map would let the model cheat.

**Measures**

- Of the 10% of squares ranked highest, how many really grew the most?
- Figure of Merit, which compares predicted change with real change.
- **Do not report overall accuracy as the headline.** Most land does not change in two years, so a model that predicts "nothing happens" also scores high. Published work makes the same point [15].

**Continue only if** the model beats the better baseline by at least 10% on the first measure, on **both** the time test and the place test (starting target, for Aaron to adjust). If it does not, publish the simple baseline or stop. Do not tune until the test set agrees.

#### G2: Business and industry scores

1. Build both scores with visible weights that a user can read.
2. Mark wetlands, forest reserves and other protected land as **not suitable**, whatever the score.
3. Ask a physical planner and five business owners to review the results for places they know.

#### G3: Show it in the app

- A **Growth** screen under Learn, kept apart from listings: a map with low, medium and high areas, the reasons, the confidence, and the date the data ends.
- Every area links to "Check the land before you buy".
- Words to use: "Building has been growing here and may continue." Never "invest here", "guaranteed" or a price.
- A year later, compare the forecast with what happened and publish the result, good or bad.

#### Rules for the Growth Map

A map of where land will rise in value is also a map for land grabbers. Speculative land grabbing has already followed oil development in western Uganda [16].

1. Show areas of about 1 km² or larger. Never a plot, an owner or a price.
2. Everyone sees the same map at the same time. **Never sell early access.**
3. Do not reveal unannounced government or company projects.
4. Show residents the map too, with this message: "Land here may be rising in value. Get advice before you sell." The people already living there should benefit first.
5. Never use private land files as training data.
6. Mark areas with thin data as "Not enough data", not as "low growth".

### Later, only after the pilot

- **Resolve:** boundary agreements signed by neighbours, a mediation record, and a guide for people threatened with eviction. Ugandans more often name the clan or family (44%) than courts (22%) as best placed to settle land disputes [2], so design for elders and LC1, not lawyers alone.
- **Reach:** a helper mode for paralegals and land committees, SMS updates, more languages.
- **Grow:** checklists to prepare for a title or CCO, beside the Growth Map. Grouped figures for districts and planners, never naming anyone, and hiding any group smaller than 10.
- **Partners:** a formal data agreement with the Ministry of Lands.

---

## 8. Do not build

- An open classifieds board where anyone can post land. Listings must go through Phase 5's checks.
- Commission on a deal whose checks are incomplete, a different rate for favoured sellers, or paid placement.
- Blockchain. It cannot tell whether the first record was true.
- A public ownership map, or a database of "bad" sellers or brokers. It risks harm and defamation.
- Land price predictions (there is no reliable public record of real sale prices to learn from), AI legal advice, or automatic "title verified" badges.
- Holding or moving buyers' money.

## 9. Stop and ask Aaron

- Supabase Auth or Clerk (the default is Supabase Auth)
- Android package name, for example `ug.landtracker.app`
- The commission rate, who pays it and when; turning `COMMISSION_ENABLED` on; and who reviews listings
- Whether brokers may ever list
- Which area to pilot in, and which advocate will review the content
- Anything that costs money, publishes the app, or deletes data
- Any legal wording without a source

## 10. Sources

Read in December 2026. Items 1, 4, 6, 7, 9, 10 and 20 to 23 are news, legal commentary or summaries and not the law itself. An advocate should check the original text.

1. Land fraud cases: https://www.monitor.co.ug/uganda/news/national/inside-uganda-s-land-fraud-crisis-6899488
2. Afrobarometer AD908 (2022 survey): https://www.afrobarometer.org/publication/ad908-ugandans-see-clan-or-family-as-best-suited-to-resolve-land-disputes/
3. Ministry of Lands, UgNLIS poster: https://mlhud.go.ug/wp-content/uploads/2025/06/UgNlis-Poster-2.pdf
4. What a search letter does not show: https://globallawexperts.com/how-to-check-land-title-in-uganda-online/
5. Ministry of Finance, land administration: https://development.finance.go.ug/land-administration
6. Rural smartphone ownership (UNCDF study): https://www.monitor.co.ug/uganda/business/technology/digital-promise-meets-a-widening-user-gap-5577538
7. Family land sale voided under s. 40: https://www.lawpointuganda.com/post/high-court-voids-2001-family-land-sale-cancels-purchaser-s-title-holds-that-showing-a-purchaser-a
8. Land Act, Cap 236 (as at 31 December 2023): https://media.ulii.org/media/legislation/111703/source_file/b7f68ebe63ab0f71/1998-16.pdf
9. Administrative Circular No. 2 of 2026: https://www.monitor.co.ug/uganda/news/national/govt-issues-new-guidelines-for-land-titling-use-11245578
10. Kibanja sales without consent: https://www.scribd.com/document/961996595/Ezekiel-Kato-v-Paul-Kalyesubula-2025-UGHC-800-17-July-2025 and https://ugface.org/an-interest-in-land-can-not-be-extinguished-by-legislation-without-compensation-nampewo-v-attorney-general-const-petition-no-10-of-2020-was-wrongly-decided-by-the-constitutional-of-uganda/
11. Data protection: https://dlapiperdataprotection.com/?c=UG&t=law and https://privacymatters.dlapiper.com/2025/08/uganda-data-protection-regulator-clarifies-compliance-requirements-for-offshore-entities
12. Open Buildings 2.5D Temporal: https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1
13. Sunbird AI's use of Open Buildings: https://blog.google/innovation-and-ai/technology/research/open-buildings-ai-powered-maps-for-a-changing-world/
14. TEMPO building density maps: https://arxiv.org/pdf/2511.12104
15. Measuring urban growth models: https://arxiv.org/pdf/1711.10801
16. Oil projects and land in the Albertine region (2019 study): https://mdpi.com/2073-445X/8/7/109
17. Industrial parks programme: https://ugandainvest.go.ug/https-www-ugandainvest-go-ug-p13914/
18. Earlier Kampala growth model, 1989 to 2010: https://www.bohrium.com/paper-details/urban-growth-of-kampala-uganda-pattern-analysis-and-scenario-development/813322247543455746-2962
19. Financial Intelligence Authority, guidance for real estate agents: https://fia.go.ug/wp-content/uploads/2025/10/Guidance-notes-for-real-estate-sector-June-2020.pdf and registration: https://www.fia.go.ug/sites/default/files/downloads/Signed_FIA_Uganda_Online_Registration_Guidelines-Final_(Jan_2024).pdf
20. Plans to license land and property brokers (25 November 2026): https://nilepost.co.ug/businesses/390602/govt-moves-to-regulate-property-brokers-as-high-financing-costs-hit-real-estate-sector
21. Companies advertising land they do not own: https://www.newvision.co.ug/news/1338037/land-dealers-conning-ugandans
22. Agent commission rates: https://theafricanvestor.com/blogs/news/uganda-property-taxes-fees (3% to 5%, 2026) and https://www.rehanisoko.com/newsroom/property-laws-regulations/real-estate-agents-uganda (5% to 10%)
23. Real Estate Agents Bill 2020, as tabled: https://ugandaradionetwork.net/a/story/new-bill-proposes-penalties-for-unlicensed-fradulent-real-estate-agents
