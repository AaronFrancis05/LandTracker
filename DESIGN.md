# Ttaka design

This follows the design files that Aaron approved on 31 Dec 2026 (110 screens). A warm off-white page, deep green, the letters of Archivo, real photos of land in Uganda, few words. Easy for anyone, readable outside in the sun on a low-cost phone. Where the design files and `CLAUDE.md` do not agree, `CLAUDE.md` wins.

## What people should remember

- **Is it ready to pay for?** Every land file says it first, in one large line: "Do not pay yet", "Stop. Do not pay." or "All checks answered". Under it is what to do next. The result comes only from `lib/checks/`. The words and signs for it are in `components/LandResult.tsx`.
- **An answer is not a proof.** An answer without a photo or a paper is "Told to us, no proof". "All checks answered" always says how many have proof.
- **The logo** is a house over ploughed land (`components/Logo.tsx`, `constants/logo.ts`). The app icon is still the older magnifying glass, until Aaron says yes to a new one.

## Colours, letters and room

- Colours, text sizes, corners, shadows and spacing come only from `constants/theme.ts`. `__tests__/theme.test.ts` checks the contrast.
- **Green** (`primary`) is for what can be pressed and for what is chosen. **Red** (`destructive`) is only for a problem with the land, an error, and deleting. A warning is dark grey on a soft sand box. No amber, no second green for buttons.
- The page is `background`. Cards and lists are `paper` with a thin edge and a very soft shadow. Never a card inside a card.
- **Archivo** in four weights, made narrower as in the design (`npm run fonts` makes the files from `assets/fonts/archivo.woff2`). Use the weight classes, never `fontFamily`. A page title is 28 to 36, a heading 19, words 18, details 16, and nothing is under 15.
- 22 at the sides of a page. No page is wider than 480, also on a computer.

## Parts

All parts are in `components/ui`. Use them before making a new one.

- **Screen:** `tab` for the five main pages, `photo` for a photo from edge to edge with the page lying over its lower edge, `large` for a page with one task, `step` for a few questions in a row, `middle` for one thing to say. The main button is in `footer`, where a thumb reaches it. One main button on a page.
- **Group and Row** for lists. A status stands under the name with a small sign (`StatusLine`): a green tick, a grey "!", a red eight-sided stop, or an empty ring. The word is always there, so nobody needs the colour.
- **Notice** for what must be read now, with a title: `attention`, `stop` or `done`. **Hint** for one quiet line with an icon. **Point** for a short reason with an icon.
- **ChoiceCards** for a question with a few answers, `Choices` for a longer list, `Chips` for short words, `Segments` to change what the page shows.
- **Icons** are Lucide, as plain lines, in `components/ui/icons.ts`. An icon never stands in a circle or a square of its own. When a path is added there, each new line in it must start with a capital `M`.
- **Touch areas** are 44 px or more.

## Photos

- *Ours* (`components/Photo.tsx`): the photos of the design. They set the scene on the first pages, in guides and on cards that start something. They never stand for a real plot.
- *Theirs*: photos that the buyer or seller took. Only these are on a land file or a listing. Without one there are soft height lines and a map icon.
- *From above* (`components/market/AerialPhoto.tsx`): the seller's own photo with the land outlined in white dashes. "The seller drew this line. It is not a survey." always stands near it.

## Marketplace

- A card shows the photo, the price, the place, the size and what is being sold. It never has a badge that says something good about the land. "Newest first. Nobody can pay for a better place." is always at the end of the list.
- The map shows prices. The circle around the chosen one is the general area, about 1 km wide, never the plot. The map says "General area only".
- A listing always says "Do not pay yet", with how many of the seller's checks have a warning or are open. What the seller showed never counts as a check of the buyer.
- Saved land (`lib/market/saved.ts`) and which messages were read (`lib/market/read.ts`) are kept on the phone only.
- A message that asks for a deposit gets a stop notice right under it.

## Movement

`components/motion.tsx`, with the times in `motion` in the theme. First ask if it should move at all. What people do all day (tabs, choosing, opening a list) answers at once. The rest starts fast and comes to rest softly, in 300 ms or less.

- *Opening:* the logo comes up 18 px over the photo, once. The phone's own splash screen shows the same logo on green.
- *Steps:* the line of the step fills. *Progress:* the line grows only when the number has changed.
- *A new message* comes up 12 px. What was there when the page opened does not move.
- *The last check is answered:* paper falls once, the first time only. It means that the work is finished, not that the land is good.
- *Price line:* the knob follows the finger and goes to the nearest price when it is let go.
- Use `transform` and `opacity` only. Everything stands still when the phone asks for less movement, and what comes in uses `Enter`, never `entering` on its own.

## Always

- **Loading** (`components/Skeleton.tsx`): the outline of the page itself, after 200 ms, with one slow pulse. A wheel is only for a busy button and for pulling a page down.
- **Something went wrong:** few dark words, and only the sign is red. A field says it under itself, a button above itself (`error` on `Screen`), and a page that did not load has a button to try again.
- **Nothing typed is lost** (`lib/useDraft.ts`), except a password, a code or an ID.
- **Every field** has a label above it and an example in it. Dates and times use the phone's own pickers. Commas are put into an amount while it is typed.
- **A field is never in a `Sheet`**: on Android the keyboard would cover it.
- **Back** goes one step: from a step to the one before, from the map to the list.
- **Large text** that is already large uses `LargeText`, which grows only a little. Two buttons side by side (`Pair`) go under each other.
- **An email** stays on one line and loses its middle (`Email`). A result or a warning is never cut.
- **Draft legal text** always shows its draft line before the text.
- **Words** are short and plain, and in `i18n/en.ts`. Never "safe", "verified" or "genuine" about land.

Check a change at 360 px wide with a long land name, with no internet, and with large text.
