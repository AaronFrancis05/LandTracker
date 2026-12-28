# Ttaka design

Land first: real ground, a map-like pattern and calm sage around it. Official, easy for anyone, readable outside in the sun on a low-cost phone.

- **The mark** (`components/Mark.tsx`, `constants/mark.ts`) is a magnifying glass held over a home and its land, with the height lines behind it. That is what the app does: it looks closely at land before anyone pays. It is the app icon, the opening, sign-in, "How it works" and the waiting sign. It shows looking, not a result. Never put a tick, a shield or a badge on it: that would say the land is good. Aaron does not want a location pin.
- **Two things to remember.** The plot boundary (`components/PlotBoundary.tsx`): each check is one stretch, solid when done, dashed when left, red for a problem, and closed only when every check is done. The dark ground with height lines (`components/Contours.tsx`): what the boundary is drawn on. Neither is ever the shape of the real land. Everything around them stays quiet.
- **Where the dark ground goes:** the opening screen and sign-in (both in the green of the mark), "How it works", the land card (`components/LandCard.tsx`) at the top of a land file, a report and a listing, the small tile beside each file, the account card, and empty screens. One large dark piece on a screen, never as a background for reading.
- **Sage page, white cards.** The page is `background`. What people read or press sits on white (`Group` for rows, `Card` for text and forms, `Notice` for a note). Never a card inside a card: use `inCard` on `Choices`. `soft` is for quiet buttons, the chosen answer and the circle behind an icon. No shadows, no gradients.
- **Room to breathe.** 16 at the sides, 20 inside a card, more space above a heading than under it. When a screen feels full, cut words or close detail in a `Disclosure`. Do not shrink anything.
- **Photos.** Two kinds, never mixed:
  - *Ours* (`components/Photo.tsx`, files in `assets/photos`): pictures made with an image generator, given by Aaron. They set the scene on the first screen, guides and empty lists. They never stand for a real plot, and never appear on a listing or a land file.
  - *Theirs*: photos the seller or buyer took. Only these are on a listing or a land file.
  - *From above* (`components/market/AerialPhoto.tsx`): one extra photo from the seller, such as a drone photo, with the land outlined by the seller (`app/file/[id]/aerial.tsx`). The land stays bright and the ground around it goes darker. The place is written over it and the price stands on the land on a white sign. The name goes under the photo when it does not fit above the sign (a long name, large text) or when the line would run through it. No map pin, no phone number and no words like "title ready". The line is white dashes without corner marks, so nobody takes it for the boundary of the checks. `listing.aerialNote` always stands near it: the seller drew the line, it is not a survey. It never replaces the photos taken at the land.
  - A photo at the top goes from edge to edge and the page slides over it (`photo` on `Screen`).
- **Colours, text sizes, corners and spacing** come only from `constants/theme.ts`. Green is for headings, buttons and links. Pale yellow (`beacon`) is for the corner marks and a `Pill`, on dark or on a photo. Red and amber are kept for problems with land and warnings. "Not ready" is not a warning, so it is grey. `__tests__/theme.test.ts` checks contrast.
- **Label cards** (`Notice`, and the foot of the land card). Never a pale pink, yellow or green box.
  - *Problem:* a solid red sign with white words and a large white icon on the right. Only for something wrong with the land or the listing. When the app itself fails, use `ErrorState`.
  - *Warning:* on the dark ground, with the icon in a pale yellow circle.
  - *A note:* on white, with the icon in a sage circle.
- **A `Pill` says a plain fact**, like "Under offer". Never "verified", "approved" or anything like it.
- **Type** is Manrope: round and clear, tells I, l and 1 apart, and has ŋ for Luganda. Nothing is smaller than 15, except the five names in the bottom bar, which are 13 so they fit on a small phone.
- **Icons** are Phosphor, one set, through `Icon`. A thing or a place has a soft circle behind it (`RoundIcon`). A status has none, and is filled. To add one, put its name in `scripts/icon-paths.mts` and run `npm run icons`. An icon goes with words; an icon alone (`IconButton`) is only for back, filter, send and information, and always has a label for screen readers.
- **One main button** on each screen, fixed at the bottom where a thumb reaches it. On a land file it names the next check.
- **Choosing:** `Choices` for a list with explanations, `Chips` for a few short words, `Segments` to change what the screen shows.
- **Status is always a word and an icon**, never colour alone.
- **Maps** show an area, never a point. The tiles are made paler so our squares stand out, and the OpenStreetMap credit always shows. When the map cannot load, it says so and never stays an empty box.
- **Touch areas** are 48 px or more.
- **Draft legal text** always shows its draft label before the text.
- **Movement** (`components/motion.tsx`, times in `motion` in the theme) shows what changed or answers a finger. It never makes anyone wait.
  - *Opening:* an empty glass goes over the land and finds a home on it, the name comes up, and the page opens out of the glass. The phone's own splash screen shows the same empty glass in the same place, so there is no jump.
  - *How it works* (`components/Workflow.tsx`): plays once when it comes into view, then stops. A step can be pressed to see it again.
  - *Land file:* the boundary is walked when the file opens. After a check is done, only the new stretch is walked.
  - *Steps:* the next question comes from the right, the one before from the left, and the line of the step fills.
  - *Small things:* buttons and cards give way under the finger, trays slide, photos move slower than the page, lists come up in turn.
  - Use `transform` and `opacity` only. Everything stands still when the phone asks for less movement (`useReducedMotion`). Nothing plays on its own for longer than its story, except the waiting sign.
- **Words** are short and plain, and in `i18n/en.ts`.

After a change to the mark, make the app icons again: `node --experimental-strip-types scripts/make-icons.mts`.

Check a change at 360 px wide with a long land name, with no internet, and with large text.
