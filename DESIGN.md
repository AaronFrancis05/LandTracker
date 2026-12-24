# LandTracker design

Calm and official, easy for anyone, readable outside in the sun on a low-cost phone.

- **The plot boundary** (`components/PlotBoundary.tsx`) is the one memorable thing. Each check is one stretch: solid when done, dashed when left, red for a problem. The boundary closes only when every check is done. It is never the shape of the real land.
- **Colours, text sizes, corners and spacing** come only from `constants/theme.ts`. Green is the brand and the buttons. Red and amber are kept for problems and warnings. `__tests__/theme.test.ts` checks contrast.
- **Type** is Public Sans: made for government services, tells I, l and 1 apart, and has ŋ for Luganda. Nothing is smaller than 15.
- **One main button** on each screen, fixed at the bottom where a thumb reaches it.
- **Lists, not stacks of cards.** Rows go in a `Group`. Do not put a panel inside a panel.
- **Status is always a word and an icon**, never colour alone.
- **Touch areas** are 48 px or more.
- **Extra detail stays closed** in a `Disclosure` until someone wants it.
- **Words** are short and plain, and in `i18n/en.ts`.

Avoid: gradients, shadows, all-capital labels, decoration that carries no information.
