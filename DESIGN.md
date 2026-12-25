# Ttaka design

Calm and official, easy for anyone, readable outside in the sun on a low-cost phone.

- **The plot boundary** (`components/PlotBoundary.tsx`) is the one memorable thing. Each check is one stretch: solid when done, dashed when left, red for a problem. The boundary closes only when every check is done. It is never the shape of the real land. Everything around it stays quiet.
- **White page, space and thin lines.** Rows go in a `Group`, with a line between them. The one panel colour, `surface`, is only for a note, a result or a small form (`Card`, `Notice`). Never a panel inside a panel, and never a page made of panels.
- **Room to breathe.** 24 at the sides, more space above a heading than under it. When a screen feels full, cut words or close detail in a `Disclosure`. Do not shrink anything.
- **Colours, text sizes, corners and spacing** come only from `constants/theme.ts`. Green is the brand and the buttons. Red and amber are kept for problems with land and warnings. "Not ready" is not a warning, so it is grey. When the app itself fails, use `ErrorState`, not a red panel. `__tests__/theme.test.ts` checks contrast.
- **Type** is Public Sans: made for government services, tells I, l and 1 apart, and has ŋ for Luganda. Nothing is smaller than 15, except the five names in the bottom bar, which are 13 so they fit on a small phone.
- **Icons** are Phosphor, one set, through `Icon`. Line icons for things and actions, filled icons for a status or the open tab. To add one, put its name in `scripts/icon-paths.mts` and run `npm run icons`. An icon goes with words; an icon alone (`IconButton`) is only for back, filter, send and information, and always has a label for screen readers.
- **One main button** on each screen, fixed at the bottom where a thumb reaches it. On a land file it names the next check.
- **Choosing:** `Choices` for a list with explanations, `Chips` for a few short words, `Segments` to change what the screen shows.
- **Status is always a word and an icon**, never colour alone.
- **Touch areas** are 48 px or more.
- **Photos** go edge to edge on a listing, and have round corners everywhere else.
- **Draft legal text** always shows its draft label before the text.
- **Movement** is one thing: the boundary is walked once on the first screen. It stops when the phone asks for less movement.
- **Words** are short and plain, and in `i18n/en.ts`.

Avoid: gradients, shadows, all-capital labels, boxes around everything, decoration that carries no information.

Check a change at 360 px wide with a long land name, with no internet, and with large text.
