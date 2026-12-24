# LandTracker

LandTracker helps people in Uganda check land before they pay for it. Each piece of land gets one land file: the type of ownership, the people involved, the documents, the checks, and a plain result that can be shared.

LandTracker is not the land registry and cannot guarantee ownership. It shows what was checked, by whom, and when.

**Status:** early development. The project has been cleaned and builds, but no land feature exists yet and sign-in is a placeholder.

- [HANDOVER.md](HANDOVER.md): the full plan, land rules and phases
- [CLAUDE.md](CLAUDE.md): the short rules for anyone, or any AI tool, working on the code

## Run it

You need Node.js 22 and, to see it on a phone, an Android phone with Expo Go or an Android emulator.

```bash
npm ci
npm start
```

Scan the QR code with the phone, or press `a` for an emulator.

No environment variables are needed yet. When they are, copy `.env.example` to `.env`. Never commit `.env`.

## Check it

```bash
npm run verify
```

This runs the type check, lint, tests, a style compile and an Android bundle. It also runs on every pull request. Do not use `expo export` alone as proof that the app builds: it can report success without producing a bundle.

## Where things are

| Folder | Contents |
|---|---|
| `app/` | Screens and navigation (Expo Router) |
| `constants/theme.ts` | The only place colours and spacing are defined |
| `global.css` | Shared style classes (NativeWind) |
| `scripts/` | The style and bundle checks used by `verify` |
| `__tests__/` | Tests |
