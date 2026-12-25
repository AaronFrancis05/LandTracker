# Putting Ttaka on Google Play and the App Store

Rules read on 25 December 2026. Check the links again before you submit, because stores change them.

## Before you submit to either store
- [ ] Fill in the company blanks in `content/consent.ts`. Apple says placeholder text must be removed.
- [ ] Put the web version of Ttaka online. Use its `/privacy` page as the privacy link. Both stores ask for one. Settings in the app shows the same text.
- [ ] Make a test account for the reviewers in the Supabase dashboard, with a long password. Give them its email and password in the store form, and tell them to press "I was given a password" on the sign-in screen. Put only made-up land files in it, and never make it a reviewer in Ttaka.
- [ ] Set up email sending in Supabase, with the code in the message.
- [ ] Test on real phones.
- [ ] Say in the store description that Ttaka is a private app, not the land registry and not part of the government. List the main sources with links.
- [ ] Never write "safe", "verified" or "genuine" about land in the description or screenshots.

## Google Play
- [ ] Open an organization account. Google says to choose one for business use. It needs a D-U-N-S number, which is free.
- [ ] With a personal account instead: run a closed test with at least 12 people for 14 days in a row before applying to publish.
- [ ] Give the `/delete-account` page of the web version as the account deletion link. The button in the app is not enough.
- [ ] Fill in the Data safety form and the Government apps declaration.

## App Store
- [ ] Open an Apple developer account. Apple says apps that need sensitive user data should come from a company, not one person.
- [ ] Deleting an account inside the app is required. Ttaka has this in Settings.
- [ ] Test on an iPhone and an iPad, because the app is set to support both.

## Sources
- Google: [account type](https://support.google.com/googleplay/android-developer/answer/13634885), [testing](https://support.google.com/googleplay/android-developer/answer/14151465), [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111), [government information](https://support.google.com/googleplay/android-developer/answer/9514050)
- Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), sections 2.1 and 5.1.1
