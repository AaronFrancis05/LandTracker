# Ttaka design

A white page, large pictures and numbers, very few words. Green is on chosen things, never behind everything. Easy for anyone, readable outside in the sun on a low-cost phone. The best ideas come from Aaron's UX Pilot screens (December 2026); what breaks CLAUDE.md there was left out.

- **The mark** (`components/Mark.tsx`, `constants/mark.ts`) is a magnifying glass held over a home and its land, with the height lines behind it. That is what the app does: it looks closely at land before anyone pays. It is the app icon, the opening, sign-in, "How it works" and the waiting sign. It shows looking, not a result. Never put a tick, a shield or a badge on it: that would say the land is good. Aaron does not want a location pin.
- **Two things to remember.** The plot (`components/PlotBoundary.tsx`): each check is one thick, round stretch of its line. Green when done, amber to be careful, red for a problem, light grey when left, and closed only when every check is done. Inside it is a very large number (`PlotCount`): "4 of 15". It is never the shape of the real land. The second is the opening, where the same line draws itself around the glass.
- **The page is white.** What belongs together is on a warm grey tile (`surface`) with large round corners. White (`paper`) is for icons on a tile and for what floats. One tile on a screen is green (`primary`) or pale yellow (`beacon`), for the thing to look at first. Never a green page.
- **Not the same box again and again.** A page has one large thing at the top (a plot, a photo, a price), then a change: tiles to slide, pictures beside each other, a few rows. Photos and guides lie straight on the page, without a box around their words.
- **What floats** has the one shadow, `lift`: the bar with the tabs (`components/TabBar.tsx`, only the open tab says its name), "Map" on Find land, and the cards over a map. A page with `tab` leaves room under itself for the bar.
- **Checks are a list, not a wall of icons.** `CheckGroups` (`components/CheckMark.tsx`) puts the checks under how they stand: one small round sign, the status in words, the number, then the names under it with who checked and when. The status is said once, not on every line. What needs work comes first, and what is done starts closed. Each status has its own shape, so colour is never alone. On a listing the words are about what the seller has shown, and pressing a check explains it in a `Sheet`.
- **The result is said in words.** "Stop. Do not pay." stands on the card in bold, red or amber when there is something to do and never green (white on the green card). No hand, badge or sign beside it. In the land file it is a heading with one short line under it.
- **Room to breathe.** 16 at the sides, 20 inside a tile, more space above a heading than under it. When a screen feels full, cut words or put them in a `Sheet` or a `Disclosure`. Do not shrink anything.
- **Photos.** Two kinds, never mixed:
  - *Ours* (`components/Photo.tsx`, files in `assets/photos`): pictures made with an image generator, given by Aaron. They set the scene on the first screen, guides and empty lists. They never stand for a real plot, and never appear on a listing or a land file.
  - *Theirs*: photos the seller or buyer took. Only these are on a listing or a land file.
  - *From above* (`components/market/AerialPhoto.tsx`): one extra photo from the seller, such as a drone photo, with the land outlined by the seller (`app/file/[id]/aerial.tsx`). The land stays bright and the ground around it goes darker. In a list the place is written over it and the price stands on the land on a white sign. The name goes under the photo when it does not fit above the sign (a long name, large text) or when the line would run through it. No map pin, no phone number and no words like "title ready". The line is white dashes without corner marks, so nobody takes it for the boundary of the checks. `listing.aerialNote`, or `listing.drawn` in a list, always stands near it: the seller drew the line, it is not a survey. It never replaces the photos taken at the land.
  - A photo at the top goes from edge to edge and the page slides over it (`photo` on `Screen`).
- **Colours, text sizes, corners and spacing** come only from `constants/theme.ts`. Red and amber are only for problems with land and warnings. The brighter `mark` colours are for signs and lines, never for words. `__tests__/theme.test.ts` checks contrast.
- **A note** (`Notice`) is a grey tile. A warning is pale yellow, a problem with the land pale red, both with dark words and one small plain icon. When the app itself fails, use `ErrorState`. Use a note only when someone must read it now.
- **A `Pill` says a plain fact**, like "Under offer". Never "verified", "approved" or anything like it.
- **Type** is Manrope: round and clear, tells I, l and 1 apart, and has ŋ for Luganda. Titles, numbers and prices use `font-display`. `4xl` and `5xl` are only for the one number or title that is seen first. Nothing is smaller than 15.
- **Facts** such as size and price stand on lines: the name in grey on the left, the value in bold on the right. No icon in front of them.
- **The way in** (`app/welcome.tsx`, `app/sign-in.tsx`): the opening, one page that says what Ttaka does, then the account. The account page has no pictures. Google or Apple comes first, then email and password, then one main button. The Google "G" and Apple's button keep their own look, as those companies ask.
- **Icons** are Phosphor, one set, through `Icon`. Filled for the open tab, lines for things to do. To add one, put its name in `scripts/icon-paths.mts` and run `npm run icons`. An icon alone is only for what everyone knows (back, filter, send, share, information) and always has a label for screen readers.
- **One main button** on each screen, round, at the bottom where a thumb reaches it.
- **Choosing:** `Choices` for a list with explanations (the chosen one turns green), `Chips` for a few short words, `Segments` to change what the screen shows, a `Sheet` for more choices.
- **Maps** show an area, never a point. The tiles are made paler so our squares stand out, and the OpenStreetMap credit always shows. When the map cannot load, it says so and never stays an empty box.
- **Touch areas** are 48 px or more.
- **Draft legal text** always shows its draft label before the text.
- **Movement** (`components/motion.tsx`, times in `motion` in the theme) shows what changed or answers a finger. It never makes anyone wait.
  - *Opening:* the line of a plot is drawn around an empty glass, the glass goes over the land and finds a home on it, the name comes up, and the page opens out of the glass. When the phone asks for less movement, the line is still drawn and the name is there at once, but nothing moves. The phone's own splash screen shows the same empty glass in the same place, so there is no jump.
  - *How it works* (`components/Workflow.tsx`): plays once when it comes into view, then stops. A step can be pressed to see it again.
  - *Land file and My land:* the line is drawn and the number goes up when the file opens. After a check is done, only the new stretch is drawn.
  - *Bar:* the open tab grows to show its name, and the others make room.
  - *Steps:* the next question comes from the right, the one before from the left, and the line of the step fills.
  - *Small things:* buttons and cards give way under the finger, trays slide, photos move slower than the page, lists come up in turn.
  - Use `transform` and `opacity` only. Everything stands still when the phone asks for less movement (`useReducedMotion`), and what comes in uses `Enter`, never `entering` on its own. Nothing plays on its own for longer than its story, except the waiting sign.
- **Words** are short and plain, and in `i18n/en.ts`.

After a change to the mark, make the app icons again: `node --experimental-strip-types scripts/make-icons.mts`.

Check a change at 360 px wide with a long land name, with no internet, and with large text.
