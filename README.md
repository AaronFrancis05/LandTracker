# Ttaka

Ttaka helps people in Uganda check land before they pay for it. Each piece of land gets one land file: the type of ownership, the people involved, the documents, the checks, and a plain result that can be shared.

Ttaka is not the land registry and cannot guarantee ownership. It shows what was checked, by whom, and when.

**Status:** land files, checks, offline saving, reports and sharing work. The marketplace, commission and Growth Map are built and switched off (`app_settings` in the database). The app was called LandTracker until December 2026. The folder, the saved data and the database keep the old name inside. An advocate has not reviewed the legal text yet, so the live app hides it, and nobody can sign in to the live app until the sign-up text is approved. Nothing has been tested on a real phone yet.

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

Copy `.env.example` to `.env` and fill in the two Supabase values, or the app opens without sign-in. Never commit `.env`.

### Sign-in codes

The app asks for a code, but Supabase emails a link by default. In the Supabase dashboard, open Authentication > Emails and put `{{ .Token }}` in both the "Magic link" and "Confirm signup" templates. Add your own email server (SMTP) before real users sign in: the built-in one sends only a few emails an hour.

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
