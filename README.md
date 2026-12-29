# Ttaka

Ttaka helps people in Uganda check land before they pay for it. Each piece of land gets one land file: the type of ownership, the people involved, the documents, the checks, and a plain result that can be shared.

Ttaka is not the land registry and cannot guarantee ownership. It shows what was checked, by whom, and when.

**Status:** land files, checks, offline saving, reports and sharing work. The marketplace, commission and Growth Map are built and switched off (`app_settings` in the database). The app was called LandTracker until December 2026. The folder, the saved data and the database keep the old name inside. An advocate has not reviewed the legal text yet, so the app labels it as a draft. `SHOW_DRAFTS` in `lib/content.ts` hides it again. Nothing has been tested on a real phone yet.

What people still have to do is in [review/PILOT.md](review/PILOT.md).

- [HANDOVER.md](HANDOVER.md): the full plan, land rules and phases
- [DESIGN.md](DESIGN.md): how it should look, and why
- [CLAUDE.md](CLAUDE.md): the short rules for anyone, or any AI tool, working on the code

## Run it

You need Node.js 22 and, to see it on a phone, an Android phone with Expo Go or an Android emulator.

```bash
npm ci
npm start
```

Scan the QR code with the phone, or press `a` for an emulator.

Copy `.env.example` to `.env` and fill in the two Supabase values, or nobody can sign in. Never commit `.env`.

### Sign-in

Nobody uses the app without an account. Everyone can use an email and a password. Android also has Google, and an iPhone also has Apple. The Google and Apple buttons show only after they are switched on in Supabase, so they never lead nowhere. All of this is done in the dashboards. No key goes in this repository or in `.env`.

**Email.** In Supabase, open Authentication:

1. Emails > Templates: put `{{ .Token }}` in "Confirm signup" and in "Reset password". The app asks for a code, but Supabase sends a link by default.
2. Sign In / Providers > Email: keep "Confirm email" on, and set the shortest password to 8.
3. Emails > SMTP: add your own email server before real people sign up. The built-in one sends only a few emails an hour.

Accounts made earlier with a code have no password yet. "Forgot your password?" gives them one.

**Google (Android).**

1. In the Google Cloud console, fill in the consent screen (app name, support email), then make an OAuth client of the type **Web application**. Supabase talks to Google, not the app, so it is not the type "Android".
2. As its redirect address, use the callback address that Supabase shows under Sign In / Providers > Google. It ends in `/auth/v1/callback`.
3. Put the client ID and the client secret in that same place in Supabase, and switch Google on.
4. In Supabase, open URL Configuration and add `ttaka://sign-in` to the redirect addresses.

**Apple (iPhone).** This needs a paid Apple Developer account and a real iPhone build.

1. In the Apple Developer portal, switch on "Sign in with Apple" for the app ID `com.ttaka.app`.
2. In Supabase, switch Apple on and put `com.ttaka.app` under Client IDs. The iPhone shows Apple's own sheet, so no secret key is needed.
3. Still to build before the App Store: when someone deletes their account, Apple wants the app to cancel its Apple sign-in too. `supabase/functions/delete-account` does not do that yet.

## Check it

```bash
npm run verify
```

This runs the type check, lint, tests, a style compile and an Android bundle. It also runs on every pull request. Do not use `expo export` alone as proof that the app builds: it can report success without producing a bundle.

The database has its own tests. They need Postgres with PostGIS, build a throwaway database and never touch the live one:

```bash
npm run test:db
```

## Change the database

1. Add a file to `supabase/migrations/`. Never edit one that has already been applied.
2. Turn on row level security for every new table, and add tests for what a stranger must not see.
3. Run `npm run test:db`, then apply it.

If you change which checks apply, edit `content/checks/`, raise the versions, and run `npm run rules:sql` for the matching SQL.

## Where things are

| Folder | Contents |
|---|---|
| `app/` | Screens and navigation (Expo Router) |
| `components/` | Parts shared by screens |
| `content/` | The checks and guides, with sources and who reviewed them |
| `i18n/` | Every other piece of text. `lg.ts` is waiting for a Luganda translator |
| `lib/checks/` | The rules that decide a result. No screens, fully tested |
| `lib/store/` | Saving on the phone and sending online |
| `lib/report/` | Reports and PDFs |
| `supabase/` | Database changes, server functions and database tests |
| `constants/theme.ts` | The only place colours, sizes and spacing are defined |
| `lib/market/`, `lib/commission/` | The marketplace, and when commission is due |
| `ml/` | The Growth Map batch job, its test result and its data. Never part of the app |
| `review/` | What the advocate, the translator and the pilot need |
| `scripts/` | Build checks, icons and SQL for the check rules |
