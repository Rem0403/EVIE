# EVIE decision log

Settled choices and why. Reopen one only with new evidence, and record the change here.
**Final** = don't revisit without a strong reason. **Revisitable** = expected to change when the stated trigger happens.

## Platform

**Firebase (anonymous Auth + Cloud Firestore) as the backend.** Final. 2026-09-26.
- **Why:** It's free on the Spark plan, has an offline cache and real-time sync built in, and needs no server of our own.
- **Alternatives:** Supabase, or a custom API.
- **Tradeoffs:** Authorization lives in `firestore.rules`, so every rules change needs emulator tests.

**Firebase Hosting for deployment. Docker (nginx) kept for local use and as a demo backup.** Revisitable if EVIE ever needs its own backend server. 2026-09-28.
- **Why:** EVIE is a static app. Hosting is free on Spark, gives HTTPS (needed for installing to the home screen) and a CDN, and deploys with the same tool as the rules.
- **Alternatives:** Railway (no permanent free plan, and built for servers EVIE doesn't have).
- **Tradeoffs:** None significant at this size.

**No push notifications for now.** Revisitable when a paid plan is acceptable. 2026-09-26; reminders added 2026-12-19.
- **Why:** Push needs Cloud Functions, which require the paid Blaze plan.
- **Tradeoffs:** Live updates only reach phones that have the app open. Scheduled reminders now go through Google Calendar instead (see "Reminders through Google Calendar" below).

**A running seizure timer can show on the lock screen: a notification and an icon badge, from the phone itself.** On trial, until it's been tried on a real iPhone. 2026-12-30.
- **Why:** Remy asked for the timer to keep showing after EVIE is closed, like Apple's Clock. That's a Live Activity, which only a native iPhone app can start, so this is the closest a web app gets.
- **How it works:** `src/lib/timerNotice.js`. **More → Seizure timer on lock screen** turns it on, off by default, so the permission question never comes up during a seizure. The badge goes on when the timer starts. As EVIE leaves the screen, the service worker posts "Seizure timer running. Started 12:41 PM. 5 minutes is at 12:46 PM."; coming back, Stop or Cancel takes it away, and opening EVIE with no timer clears a leftover. It's silent and names nobody. No server, so it isn't push and works on the free plan.
- **Tradeoffs:** it can't tick, and **nothing alerts at 5 minutes while EVIE is closed**; it only says when that is. It's posted in the moment EVIE leaves the screen, so a phone that stops the app too fast could miss it. Reports conflict on whether iPhones allow a notification without push.
- **Alternatives:** wrapping EVIE as a native app with a Live Activity, which ticks and can schedule the 5-minute alert (needs a Mac or an online build service, and Apple's paid developer account); push from Cloud Functions (project E, paid plan).

**Reminders through Google Calendar; alerts when something happens wait for Blaze (project E).** Revisitable when a paid plan is acceptable. 2026-12-19.
- **Why:** Dose times, follow-up dates and shifts are known in advance, so a calendar can carry them, and each person's own Google Calendar already notifies their phone. No server, so EVIE stays on the free Spark plan. Each person sends their own, which makes it opt-in per person.
- **How it works:** **More → Reminders** sends an "EVIE – <first name> reminders" calendar with the same `calendar.app.created` scope and browser-only token as Send to Google Calendar (`sendReminders` in `src/lib/googleCalendar.js`, events from `src/lib/reminders.js`). Titles carry the first name and what it's about, never medicine names, doses, programs or notes, because they show on lock screens. The phone keeps a fingerprint of what it sent and says "Your reminders are out of date" (on Reminders and Today's medications) when the circle no longer matches.
- **Since you last looked:** this card on Home stands in for live alerts. It goes by when an entry was *logged*: new entries carry `createdAt` (the phone's clock, apart from `occurredAt`), so a dose marked missed at noon for 8 AM still shows. The rules accept it as an optional timestamp and never check it against the server's time, so a wrong phone clock can't get a seizure log refused.
- **Alternatives:** Blaze with Cloud Functions and Firebase Cloud Messaging (works when the app is closed, needs a card on file, and Home Screen install on iPhone); notifications from the page only while EVIE is open (unreliable once the phone closes the app).
- **Tradeoffs:** Reminders are a copy: someone has to tap Update after changes. The "was the dose logged?" check comes every day, because a calendar can't see the log. Nothing alerts anyone when a seizure is logged, a timer passes 5 minutes or someone takes over until project E. People without a Google account get no reminders.

## Identity and security

**No accounts required: anonymous sign-in plus a shared join code, with optional Google sign-in.** 2026-09-26, Google added 2026-09-30.
- **Why:** A grandparent or respite worker can join in 30 seconds. Reviewer feedback and the new-phone problem made Google worth adding, but only as an option.
- **How Google works:** it is *linked* to the phone's anonymous account (`linkWithPopup`), so the uid doesn't change and the rules, `createdBy` and memberships all stay the same. On another phone, signing in with the same Google account switches to that identity (after a warning if this phone is in a circle) and opens the newest circle it belongs to. That lookup is a `memberIds array-contains uid` query, which the existing read rule allows only for your own uid (emulator test added). No rules change.
- **Alternatives:** Email or Google accounts for everyone; email-link sign-in (more setup, more steps for the person).
- **Tradeoffs:** Without Google, clearing the browser or changing phones still gives a new identity. Clips stay on the phone that recorded them either way. Popup sign-in needs pop-ups allowed.

**The circle's icon can be any color, from a picker in its own tab.** Revisitable. 2026-12-30.
- **Why:** six soft colors weren't enough, and choosing the icon took scrolling. Symbol, Color and Photo are now three tabs under one preview, so each fits on a phone's screen.
- **How it works:** after beui.dev's Color Picker, in plain CSS (`ColorPicker.jsx`): a square, a rainbow bar and a code to type. A color is saved as `#rrggbb`, a soft one still by its name; the rules accept nothing else. The symbol turns dark or white, whichever shows up better, so it always has at least 3:1.
- **Symbols:** 56, up from 24. The infinity sign is there for autism acceptance and the ribbon for epilepsy awareness. Still no puzzle piece and nothing that looks like an alert.
- **Tradeoffs:** the rules have to be deployed before the site, or a new symbol or color is refused. A phone still running an older version shows a picked color as lavender, and a new symbol as EVIE's own mark, until it updates.
- **Alternatives:** beui's version opens over the page from a small chip; a tab keeps everything in place and leaves nothing to close.

**"Try a demo" opens a different made-up person each time: ten people, not only Maya.** Revisitable as families say what's missing. 2026-12-30.
- **Why:** Maya alone made EVIE look like it's only for a child with epilepsy and autism. The ten run from age 6 to 72: autism without seizures, a first job, an adult living alone, a group home, Rett and Lennox–Gastaut syndromes, absence and teenage epilepsy, epilepsy after a stroke. Each has their own medicines, care plan, schedule, goals, resources and ten days of entries. Remy chose the names; the people and their details are invented.
- **How it works:** `src/lib/demoPeople.js` holds the people and `demoBuild.js` turns one into entries. What makes each story (seizures, missed doses, short nights) always happens, so the patterns on the Care summary hold; times, a few everyday moments and goal practice vary. Nobody repeats until all ten have been shown (kept in `sessionStorage`). Doses are meant to be ordinary ones for someone of that age, but no clinician has reviewed them.
- **Tradeoffs:** you can't choose the person. Days are counted back from today, so a school moment can land on a weekend. **Load demo week** (`?demo=1`) is still always Maya, so the stage demo doesn't change.
- **Alternatives:** a list to pick from (one more step before seeing anything); fully random data (it wouldn't make medical sense).

**"Try a demo" makes a real, throwaway circle.** Revisitable if demo circles pile up. 2026-09-30, deleted on End demo since.
- **Why:** Reuses the real app and the existing demo week, so what people try is exactly what they'd use. A fake offline mode would need a second data layer.
- **How it ends:** **End demo** clears the phone and goes back to the welcome page. The circle and everything in it are deleted in the background (2027-01-01): waiting for it took 24 to 44 seconds in Safari's engine. Deleting uses Firestore Lite's plain requests (`src/data/deleteCircle.js`), as **Delete circle** does, and one that's cut off is finished the next time EVIE opens (`src/lib/endedDemos.js`).
- **Tradeoffs:** A demo never ended, or ended on a phone that never opens EVIE again, leaves its small circle in Firestore. Add a cleanup if storage ever matters.

**Goals are their own collection (`circles/{id}/goals`), practice is a `goal` entry.** 2026-09-30.
- **Why:** Tester feedback: families working on speech and other skills need goals apart from general notes, often several at once. One doc per goal (like Support resources) means two caregivers editing different goals can't overwrite each other, which an array on the circle would allow. Practice as an entry puts it on the shared timeline, in handoffs, the CSV and the summary with no new sync code.
- **How it works:** Any member can add, edit or remove a goal; `createdBy` is set once, like resources (rules + emulator tests). Each entry stores `goalTitle` as well as `goalId`, so practice still reads correctly after a goal is renamed or removed. Results are *on their own*, *with help* or *not yet*.
- **Tradeoffs:** Goals load with the circle (no paging); fine for the handful a family works on.

**Goals are added and tracked on the Goals page itself.** 2026-12-30.
- **What changed:** Remy asked to type goals in and keep track of them there. Adding was a separate form and each try took another page. Now a goal needs only a title, typed at the top, and one tap on its card (*On their own*, *With help*, *Not yet*) logs a try for right now, with Undo.
- **Progress** is a dot per try over the last two weeks, oldest first: full, half or empty, so it doesn't depend on color, with the counts in words under it. EVIE doesn't say whether that's good or when a goal is met; a person marks it.
- **Behind the title:** area, who it's worked on with, details, the last five tries, the status, **Other day or note** (the full log form) and **Edit goal**. Met and paused goals are one line each, at the bottom.
- **Tradeoffs:** a stray tap logs a try everyone sees; Undo or deleting the entry takes it back, and a second tap within 0.7 seconds is ignored. A goal typed quickly has no area until someone edits it.

**The app review guide (a friend's 7 pages).** 2026-12-31. What changed, and what didn't.
- **Setup is two steps, and the rest comes after the circle exists** (`screens/Onboarding.jsx`): invite code, who else helps, daily medications. Typed answers are kept on the phone (`lib/onboarding.js`), because people leave to look up a number or a dose. Replaces the 2026-09-30 decision below to write the circle only at the end.
- **The tour is offered once by itself**, after starting or joining a circle, and lights up the real part of Home it's talking about (`components/Tour.jsx`, `spotAround` in `lib/tour.js`). beUI's free set has no such tour, so this is EVIE's own. The i button still opens it.
- **The unfiltered calendar has a dot per kind of entry** instead of the palette's accent, which on Lavender was the seizure purple. The seizure mark is a bar, not a dot, so it shows without its color, and sleep and handoff moved away from purple (to blue and pink). This ends the "deliberate exception" of 2026-12-12.
- **A past seizure can be logged** from the + on Home's Seizures card, with the length left out if nobody timed it; averages skip those. A visible + was chosen over press-and-hold, which nobody finds and some hands can't do.
- **Google's button is Google's own picture** (`assets/google-*.png`), because its branding rules fix the logo, words, colors and proportions. "Save with Google" wasn't allowed wording.
- **Left alone:** the icon step still starts with one chosen (the review called it minor). Contacts aren't texted an invite: a wrong number would let a stranger into the circle, and the phone number is there for the Call button on Emergency info.

**A tour only behind the i button.** 2026-12-30, changed 2026-12-31 (above). Replaces the "New to EVIE?" card on Home and the button in Help.
- **What it is:** Remy asked for it to open only from an info button at the top right of Home, asking "Would you like a small tour of the app and what each feature does?" Then one card for each feature, with Back and Next or a swipe.
- **beUI:** its free set has no tour (a Product Tour is in its paid set), so this is its Center Morph Modal, which EVIE already had for a day's entries, with cards inside (`components/Modal.jsx`).
- **Tradeoffs:** nobody new is told a tour exists. Help still lists the main things to do.

**Setup asks for the care team and medications, and writes the circle only at the end.** 2026-09-30, replaced 2026-12-31.
- **Why:** Tester feedback: creating a circle was too bare. The care team becomes the care plan's contacts (they need a phone, since they make up the emergency info), and medications become the daily schedule, using the same editors and validation as the care plan, including the ID-number guard. Writing once at the end means leaving halfway doesn't leave an empty circle.
- **Tradeoffs:** Setup doesn't invite the people it lists; the invite code is shown straight after.

**Security review, 2026-09-30 (Microsoft SDL).** Findings and what was done:
- **Stored XSS through a resource link (high):** React 18 renders `javascript:` links. Fixed in both places: the rules accept only `http(s)` links, and Support rebuilds every link (`safeUrl`, `mailtoHref`, `telHref`) before showing it.
- **Entries can't be rewritten:** after creation, only the clip and photo status fields can change (attaching media, from any member's phone). The author's name must match their member record, except in circles from before member records existed. Every collection has a field allow-list, types and size limits.
- **Leaving and signing out clear the phone:** Firestore's offline copy, the media kept only on this phone and EVIE's saved settings (not appearance), after syncing. It is never done automatically on an error: a misconfigured App Check also returns "permission denied", and wiping then would destroy unsynced logs and phone-only videos. A removed member lands on the welcome screen, which offers **Clear EVIE data from this phone**.
- **Deleting a circle:** whoever started it deletes everything in batches of 400, then the circle last (the rules check membership against it). That person can therefore delete others' entries too; they're the family's data owner.
- **Deleting an entry deletes its video and files (2026-12-30):** they used to stay on the phone, with nothing left to open them from. The phone that deletes clears its own copy at once, so it works offline. Any other phone clears its copy when the entry leaves its list, but only once the server confirms the entry is gone: Firestore also drops entries a phone has lost access to, and a phone-only video can't be brought back. A phone that isn't showing that far back keeps an old entry's video until it does, or until it's cleared.
- **Headers:** enforced, the CSP too since 2027-01-01 (see that day's attack test). The script in `index.html` is allowed by its hash, so changing it means changing `firebase.json`; `src/csp.test.js` checks. `Cross-Origin-Opener-Policy` is `same-origin-allow-popups` because `same-origin` breaks Google's sign-in pop-up.
- **CodeQL runs through GitHub's Default setup,** not `.github/workflows/codeql.yml` (removed 2026-09-30): with Default setup on, GitHub rejects results from a workflow file, which failed every run. Default setup is maintained by GitHub and needs no pinned versions; set its query suite to Extended.
- **Tests blank the Firebase config** (`vite.config.js` `test.env`): a test that loaded the real Firebase passed locally, using `.env.local`, and failed in CI.
- **Not done in code (console work):** turning on App Check enforcement, a usage budget alert, and GitHub secret scanning. An optional app lock (PIN) is a possible later feature.

**Attack test, 2027-01-01.** EVIE was attacked on the local emulator as a stranger, someone with an invite code, and a hostile member. What got through, and the fix:
- **Taking over a circle (high):** the join rule didn't check where the new person landed in `memberIds`, and the first one can remove everyone and delete the circle. Someone with an invite code could join as first. They can now only be added last.
- **Old codes (high):** a 4-digit code could still be guessed and used to join. Only the 8-character codes let anyone in now; an old circle gets one when a member opens it.
- **Crashing everyone's phone (medium):** a member writing past the app could save a list where a name belongs, and Home or Emergency info wouldn't open for anyone. `src/lib/safeData.js` leaves out values of the wrong type as they're read. The rules don't check inside the lists: they can't loop, and a rule that's too strict could refuse a real seizure log.
- **CSP:** now enforced. Checked with the built app in Chromium and WebKit: setup, the tour, logging, files, PDF, CSV, the label reader, and opening Google's sign-in window. Finishing a Google sign-in and Send to Google Calendar need a real account, so check those on the live site.
- **Held:** reading or listing circles from outside, logging as someone else, rewriting a log, script links, web pages and SVGs as files, formulas in the CSV, source maps, and the API key used from another site.
- **Left out on purpose:** hiding the code, jailbreak checks and certificate pinning don't apply to a public web app, and signing people out when idle could lock them out during a seizure.

**Exit syncs, then shows a closing screen.** 2026-09-30.
- **Why:** Browsers only let a page close itself in a few installed-app cases. Firestore already keeps unsynced writes on the phone, so exit only needs to flush them (`waitForPendingWrites`, up to 8 seconds) and say whether they reached the server.

**Join codes are the person's first name plus 8 random characters (`MAYA-XXXX-XXXX`), each stored in `joinCodes/{code}`.** Final. 2026-09-28, name prefix 2026-09-30.
- **Why:** The old 4-digit codes, and circles readable by anyone, let a stranger list every circle.
- **How it works:** A code can be fetched by its exact value but never listed. Joining must prove the circle's current code in the same batch. Old circles upgrade automatically.
- **Name prefix (2026-09-30):** Replaced the fixed `EVIE-` so a code is easy to type and says whose circle it is. The name adds no security (it's guessable), so the random part stays 8 characters. The name is the first word of the person's name in plain capitals (accents dropped, up to 10 letters); `EVIE` if it has no Latin letters. Older `EVIE-` codes still work, and typing just the 8 random characters assumes `EVIE`.
- **Tradeoffs:** Longer codes to type. A code shows the person's first name, which anyone who has the code can already see in the circle.

**Firestore rules are the authorization boundary.** Final. 2026-09-28.
- **Rules:** `createdBy` must equal the signed-in user and can't change later. Only whoever started a circle (the first in `memberIds`) can remove people, one at a time and with a new join code in the same write; anyone can leave. Every rules change adds emulator tests in `test/firestore.rules.test.js`.
- **Changed 2026-09-30 (security review):** members used to be unremovable and "Leave" only forgot the circle on the phone, so access could never be revoked. There are still no admin roles: whoever started the circle is the one person who can remove others, and if they leave, the next member takes over.

**No ID numbers in EVIE.** Final. 2026-09-28.
- **Why:** There are no passwords, so anyone in the circle, or holding one of its phones, can read everything.
- **How it works:** `src/lib/privacy.js` refuses text that looks like a Social Security, Medicaid, Medicare or insurance number in the care plan, schedule, resources and quick-log notes. It skips seizure notes so saving a seizure is never blocked.
- **Tradeoffs:** Pattern matching can't catch every format, and a phone number written without dashes next to "Medicaid" is refused, with a message saying to add dashes.

**Profile pictures are shared with the circle, stored in the member record as a small JPEG.** Final. 2026-09-30.
- **Why:** Caregivers asked to see who is who. A 240px square JPEG is 10–30 KB, so it fits in the member document without Cloud Storage (which needs the Blaze plan).
- **How it works:** You frame the photo in **Move and scale** (`src/components/PhotoCropper.jsx`, math in `src/lib/crop.js`); the phone then crops and shrinks it (`src/lib/avatar.js`). `members/{uid}.photo` holds that JPEG as a data URL, the Google account picture's URL, or `''` once removed. The rules accept only those forms, at most 60,000 characters, and only on your own record. Everyone in the circle can read it. With Google sign-in, the Google picture is set once unless you have a photo or removed yours.
- **Circle icon photos** (`circles/{id}.iconPhoto`) work the same way: a small JPEG made by the app, or `''`, at most 60,000 characters, set by any member. It may well be a photo of the person the circle is for, so like everything in the circle it's visible only to its members.
- **Tradeoffs:** A photo is sent to Firestore, unlike seizure clips and entry photos, which stay on the phone (see the decision below; this only covers caregivers' own profile pictures). A Google picture loads from Google's servers. Leaving a circle deletes your member record and your photo with it.

**Photos of medicines are shared with the circle, each in its own small record.** 2026-12-29.
- **Why:** Whoever gives a dose can check they have the right bottle or pill. That only works if every phone has the picture, so unlike log photos it can't stay on one phone.
- **How it works:** The care plan and setup offer **Take photo** (the phone's back camera) and **Choose photo**, then **Move and scale** with a reminder to keep the full name, address and prescription number out of the frame. The JPEG (480px, at most 60,000 characters) goes in `circles/{id}/medPhotos/{photoId}`, and the medicine in `meds` holds only `photoId`. One record each keeps the circle document far below Firestore's 1 MB limit. Records are never edited: a new photo is a new record, and the old one is deleted. Photos load only when a medicine has one. They show beside a dose on Home, on Emergency info and in the care plan.
- **With a logged dose:** **Log medication** has the same buttons, at the top. That photo's record uses the entry's own id and the entry says `photoStatus: 'shared'`, so it needed no rules change, and a refused photo never blocks the dose from being logged. It loads only when the entry is opened, and is deleted with it. It doesn't become the medicine's photo in the care plan.
- **Tradeoffs:** The rules must be deployed with the app. If they aren't, the medicine still saves and only its photo is refused. A phone on an older copy of the app that saves the care plan drops the photo's link.

**After a seizure, one menu says how they are now.** Revisitable. 2026-12-30.
- **Why:** the step asked "How are they now?" but offered only "Happened while asleep". Remy asked for more choices, a dropdown, and **Other:** for the family's own.
- **How it works:** entries store `after` (a list, like triggers); the family's own words are kept in `profile.seizureAfter`. "Happened while asleep" is in the same menu but still saved as `duringSleep`, so the summary's count is unchanged. The security rules had to learn `after`, so they deploy first.
- **When it matters:** "Trouble breathing" and "Won't wake up" close the menu and show **Call 911** (the circle's emergency number); "Hurt" and "Weak on one side" say to follow the seizure plan or call. [CDC's seizure first aid](https://www.cdc.gov/epilepsy/first-aid-for-seizures/index.html) lists trouble breathing or waking, and being hurt, as reasons to call. One-sided weakness can follow a seizure, but can also be a stroke (general medical knowledge, not from that page).

**Labels are scanned live, inside EVIE; a photo is the fallback.** Revisitable. 2026-12-30.
- **Why:** Remy had trouble adding medicines from a photo. A photo means leaving for the camera, framing it, and one try at reading; and an iPhone can reload a web app while its camera is open, which would lose a half-filled form.
- **How it works:** `LabelScanner.jsx` shows the camera behind a frame and reads one look after another. `labelScan.js` settles only when two separate looks agree on the medicine and strength. If just the name holds up for 8 seconds, the strength is asked for. The person still confirms, as with a photo.
- **What's kept:** nothing. A label shows a full name, address and prescription number, so the scan is never saved. **Add photo** is separate, for a picture the circle can see.
- **Close focus:** newer iPhones can't focus up close, so it zooms to 2x where the browser allows, and the bottle can be held further away. Not yet tried on a real iPhone.
- **Why not the barcode:** pharmacy bottles carry the store's own code, not the medicine's, and Safari has no barcode reader.

**Setup, joining, contacts and medications look like the Log pages.** Revisitable. 2026-12-30.
- **How it works:** labels beside their boxes, and dropdowns (`PickMenu`) for your role, who a contact is and what kind of doctor. "How are you involved with them?" became **Your role**.

**A photo of a label fills in the medicine and its strength. The phone reads it, and a person confirms it.** 2026-12-30.
- **Why:** Medicine names are hard to spell, and some caregivers can't type well. EVIE didn't read labels at first, because a misread strength is a dosing error. So the reader only suggests: nothing is filled in until someone taps **Yes, fill it in**.
- **How it works:** `src/lib/ocrWorker.js` runs PP-OCRv6 tiny, two small neural networks (one finds the lines of text, one reads them), in the browser, apart from the page. Its files come from EVIE's own site (`scripts/ocr-assets.mjs`), so neither the photo nor its text goes anywhere to be read. They're about 9.5 MB, downloaded the first time a phone photographs a label and then kept for offline use. `src/lib/labelReader.js` looks in the text for a name from the medicine list, with its release letters (XR, DR), form and strength. When the strength wasn't read clearly, or the text fits more than one medicine, the card asks.
- **The outline (2027-01-01):** The scanner draws a line round the bottle it sees, in the palette's color, instead of a fixed square. `src/lib/bottleOutline.js` tries every cap-and-body shape on a picture 54 pixels wide and keeps the one lying on the most edges, so it needs no download. It shows only when several looks agree; until then it's a guide to hold the bottle in. It's for show: half the looks read the middle of the picture wherever the outline is.
- **How much is never read.** A person sets it with the slider, − and +, or by typing, and can't save until they have. Amounts in the directions ("1,000 mg total") are kept apart from the strength, because taking one for the other could double a dose. A medicine they already take keeps its name and usual dose from the care plan, so the dose counts for its slot.
- **Why this reader:** It replaced Tesseract on 2027-01-01, because Tesseract needs straight, flat, dark-on-light print. On 31 photos of real packaging PP-OCRv6 tiny got 15 names and strengths right, asked for 5 strengths and found nothing on 11; Tesseract got 7, 11 and 13. It's twice the download, once.
- **How well it reads:** Measured 2027-01-01. Of 64 drawn labels, 58 were right, 6 asked the person to choose, and none were missed or wrong. Of 105 manufacturers' label texts, 98 were right, 7 asked for the strength, and none were wrong. Few of the photos were U.S. pharmacy labels. Glare and labels that wrap around a bottle are its weak spots.
- **Alternatives:** A cloud AI would read more labels, but sends the photo to another company. Gemini's free tier, the only one on the Spark plan, says not to give it personal information and may use what it's given to improve Google's products.
- **Tradeoffs:** Reading takes a few seconds and stops after 25. `src/lib/labelReader.test.js` holds the labels that were once misread; add to it when another is.

**Medications and contacts are short rows that open one at a time.** 2026-12-29.
- **Why:** Every saved item used to show all its fields, so the care plan was mostly boxes nobody was changing. Medications also moved up, right after contacts, because they change most.
- **Unsaved changes:** The bar, More and Cancel ask before dropping care plan changes. The Seizure button never asks.

**Video and photos stay on the phone that recorded them (IndexedDB).** Revisitable: optional shared storage if families ask for it. 2026-09-26.
- **Why:** Privacy, and Cloud Storage needs the Blaze plan.
- **Tradeoffs:** Only that phone can play the clip. **Share clip** sends it to a doctor.

## Data

**Entries load as a time window that starts at 30 days and widens on demand.** 2026-09-28, window changed 2026-09-30.
- **Why:** A count cap (the newest 500) could silently undercount a summary. The fixed 200-day window cost about 1,000 reads per app open, so about 50 opens a day would use up the free plan's 50,000 reads for everyone.
- **How it works:** The timeline opens on 30 days; **Show older entries** steps to 90, 180, 365 and 730. A summary of N days asks for 2N + 30 days, because its comparison with the previous period only counts once there's an entry older than that period. It waits for the server's answer (not the phone's cache, which may only hold the narrower window) before showing numbers or allowing export.
- **Tradeoffs:** A handoff, or a goal's last practice, older than the window doesn't show until older entries are loaded.

**The care plan (`profile`) and schedule (`meds`) live on the circle doc, and any member can edit them.** Revisitable if roles become necessary. 2026-09-28.
- **Tradeoffs:** Two people editing at once. The form warns before replacing a plan someone else saved.

**A scheduled dose is a med entry with `slot: 'HH:MM'`.** Final. 2026-09-28.
- **How it works:** A dose counts for a slot if it's the exact slot, or the same medication within 3 hours of it. This stops a quick-logged dose from being offered again. A medicine's other name counts as the same one: a dose logged as "levetiracetam (Keppra)" counts for "Keppra", but "Keppra XR" doesn't.
- **Tradeoffs:** A dose given after midnight counts toward the next day.

**The caregiver schedule is a month calendar.** Revisitable. 2026-12-30.
- **Why:** a first tester found the list of seven days squished and hard to read, and asked for a calendar. The month shows a dot in each person's color; the day you tap lists its shifts, and each opens on its own to edit, instead of every shift in one long form.
- **Tradeoff:** shifts still repeat every week, so there's no one-time shift or day off yet. The stored data didn't change.

**A family can add its own choices to the behavior and side effect menus.** Revisitable. 2026-12-30, What happened and Side effect added 2026-12-31.
- **Why:** the same tester wanted something specific to the person ("vacuum cleaner").
- **How it works:** up to 20 each, in `profile.behaviorKind`, `behaviorBefore`, `behaviorHelped` and `sideEffects` on the circle, so everyone sees them and no rules change was needed. An entry stores the words themselves, so it still reads right after a choice is taken off the list. The care plan's Save keeps them. A typed rash, hives, aggression or self-harm still shows the line about calling the doctor. Words typed but not added are kept when the menu closes.

**Neurologist is a kind of doctor, not a role beside it.** Final. 2026-12-30.
- **Why:** the tester read "Doctor" and "Neurologist" as the same thing. Picking Doctor now asks which kind (`doctorType`). Contacts saved with the old role show and edit as Doctor, Neurologist.

**The caregiver schedule is the family's own plan, not a timesheet.** Final. 2026-09-28.
- **Why:** Medicaid personal care services must be recorded in the state's electronic visit verification (EVV) system (42 U.S.C. § 1396b(l)), so EVIE must never look like a record of hours or pay.
- **How it works:** A weekly schedule is stored on the circle (`schedule`), and the Schedule screen says this at the top. There's no clock-in, clock-out or hours total.

**Emergency info is built from the care plan and shown three ways:** as a screen, printed, and as a sheet over the seizure timer. Final. 2026-09-28.

**Handoff is an entry type (`handoff`). The newest one says who is with the person now.** Final. 2026-09-28.

**Resources are a subcollection, `circles/{id}/resources`. Any member can edit, and only http or https links are stored.** Final. 2026-09-28.

**Medicine list: NLM RxTerms bundled in the app.** Revisitable when RxTerms updates (README, "Medicine list", has the refresh command). 2026-12-14.
- **Why:** Families asked for medicine names, brand and generic, and a slider for common strengths. A missing medicine is worse than a slightly larger download.
- **How it works:** `scripts/build-medicines.mjs` turns the RxTerms release into `src/data/medicines.json` (9,422 names, about 183 KB gzipped), one row per name and form with its other name and its strengths as RxTerms text. The app loads it the first time a medication field is focused (a separate hashed file the service worker keeps offline) and searches on the phone. A pick fills the existing `name` and `dose` text fields as "Keppra (levetiracetam)" and "1000 mg (2 × 500 mg tablets)"; both stay editable, nothing new is stored, and the rules don't change. A generic with several brands shows the best-known one, or none when they're different products (`BRAND` and `NO_BRAND` in `src/lib/medicines.js`). EVIE never proposes a dose: the count starts at 1, ml at 5, and the slider at the lowest strength; after a label, the count and ml start empty. The Privacy page carries NLM's credit statement, the list's date and NLM's disclaimer; NLM's name appears nowhere else.
- **Alternatives:** A hand-picked list (smaller, but misses medicines); NLM's live RxNav API (always current, but needs a signal and sends what's typed to NLM).
- **Tradeoffs:** The list is as current as the last rebuild. Until it loads, or if it can't, the fields work as plain text.

## App structure

**Plain React state, with screen switching in `App.jsx`. No router or state library.** Revisitable when screens need deep links or grow much larger. 2026-09-26.
- **Why:** The app is small, and this keeps it simple.
- **Tradeoffs:** No URL for each screen.

**Pure logic lives in `src/lib`, Firestore access in `src/data`, and UI in `screens/` and `components/`.** Final.

**jsPDF for the PDF, loaded only when someone taps PDF. The CSV is built by hand.** Final. 2026-09-27.

**A hand-written service worker, with no PWA plugin.** Revisitable if offline caching needs to go further. 2026-09-27.
- **Tradeoffs:** Offline works from the second launch, not the first.
- **Caching (2026-09-29):** `firebase.json` sends `no-cache` for pages and `sw.js`, and a one-year immutable cache for hashed `/assets/`. Firebase's default one-hour cache kept phones on an old version after a deploy.

**Sliding tabs (`components/Tabs.jsx`), adapted from beui.dev's tabs in plain CSS, with no motion, lucide or Tailwind.** Final. 2026-09-29.
- **Why:** The Care summary's date range and Support's two sections are views of one screen, so they should read as tabs rather than filters. The component follows the ARIA tabs pattern: arrow keys, Home and End, and each tab linked to its panel.
- **Tradeoffs:** There are no overflow arrows. The highlight slides (now 400ms, `--dur-slide`) with an even ease-in-out and no spring, because the app's shared ease made it look like a jump. It's off under reduce motion. The bottom nav's highlight circle uses the same slide between its buttons, and stays on the button a page was opened through. Appearance mode (System / Light / Dark) uses the same control with `radio`, so screen readers hear a choice rather than tabs. Form choices and the timeline filters stay as chips, because they can pick several or filter a list.

## Product and content

**Titles only: no explanatory line under a title, button or menu row.** Final. 2026-12-30.
- **Why:** Remy asked for the text below the bold titles to go, across the whole app, and for nothing to be overexplained.
- **What stays under a title:** real information (doses, dates, "Still to add: allergies"), why something can't be used, errors, and safety or privacy wording, kept short: check the label, first aid and seizure type descriptions, "Not a timesheet", "Anyone with this code can see everything", "No ID numbers or insurance cards", and the Privacy page.
- **Tradeoffs:** someone new gets less help on the page. The optional tour and More → Help are there for that.

**EVIE is built for caregivers, not the patient.** Final. 2026-09-28.
- **Why:** This is the difference from Epsy: shared doses, handoffs, autism behavior logs.

**Extend EVIE rather than pivot, after a parent interview (the Support layer).** Revisitable after 5–10 more interviews. 2026-09-28.

**Medical and program content only states what its cited sources say.** Final. 2026-09-28.
- **Rules:**
  - Seizure information comes from Wikipedia's Epilepsy article.
  - Conditions come from Wikipedia's Epilepsy and Autism articles and its list of neurological conditions.
  - Support programs come from official sources.
  - Disclaimers are shown with the content.
- **Deliberate omissions:**
  - SUDEP isn't shown in the interface.
  - No new seizure types without a clinician's review.

**UI follows Yoo et al. 2020 (usability study of an epilepsy app).** Final. 2026-09-27.
- **Rules:** Main tasks are one tap from home. Detailed seizure entry is guided, one question at a time. Visuals stay calm.

**Palette: epilepsy purple + autism gold.** Final. 2026-09-28.
- **Why:** Purple is the epilepsy awareness color (Purple Day). Gold ("Au") is the autism color many autistic advocates prefer.
- **Alternatives:** The red/yellow/blue/green "autism color palette". It matches the 1999 puzzle-piece awareness ribbon, which Wikipedia notes "is controversial among autism advocates and rejected by many".
- **Tradeoffs:** Gold is less widely recognized by the general public than the puzzle ribbon.

**Seizure drafts are kept in localStorage, with a 12-hour expiry.** Final. 2026-09-28.
- **Why:** sessionStorage is lost when a phone closes the app, which often happens while the camera is open to film a seizure.
- **What's kept:** the timer and every answer given after Stop.

**The bottom nav is on every screen except the seizure timer. The theme can be System, Light or Dark.** Final. 2026-09-28.
- **How it works:** the theme choice is stored per phone and applied before the first paint.
- **Log and More light up too** (2026-12-30): the gold circle slides to + or ⋯ while its sheet is open and back to the page when it closes. Tapping it again closes the sheet; a second tap within 0.4 seconds is ignored, so a shaky double tap still opens it. Buttons sink when pressed.
- **The lit button shows its name** (2026-12-31), centered under its icon, and Log and More open out of the bar and wrap around it, after beui.dev's Expandable Tabs, which Remy chose. Only the lit one is named, as there. Each side of the bar keeps its width, so the Seizure button never moves. The Expandable Action Bar was left out: on a phone its first tap only opens it.
- **Each icon moves in its own way as it lights up** (2027-01-01, `components/NavIcon.jsx`): the house hops and its door opens, the graph's bars grow, the plus spins half a turn and the dots hop in turn, once each. The plus and the dots no longer become a ×, which looked the same on both; the sheets have their own ×, and tapping the lit button still closes them. The bars come from beui.dev's Loader, the plus and dots from its Arc Dock. beUI has an icon set (icons.beui.dev), but its icons don't move.
- **It stays lit inside** (2026-12-30): every page belongs to the button it was opened through, like tabs on a phone (`lib/navTab.js`), so ⋯ stays gold in Goals, a goal, or Invite, and + stays gold on the page you're logging on. A page opened from a card on Home keeps Home lit, even one that's also in More. Before, the highlight disappeared on pages not in the bar.
- **Why not beui.dev's Arc Dock,** which Remy suggested: its center button opens a menu, and ours has to start the seizure timer in one tap; it holds three actions without words, and Log has five with a line each; and it opens with a long sweep and a ripple of light. The sinking buttons, the spin and the hopping dots are what we took from it. The Seizure button is unchanged, and the highlight passes behind it.

**Soothing color palettes as a per-phone setting.** Final. 2026-09-28.
- **Options:** Lavender (the default), Cream, Soft blue, Sage and Soft pink, each in light and dark. (Cream replaced Earth on 2026-12-12.)
- **What changes:** neutral surfaces, links, the hero card, the nav and, since 2027-01-01, the Seizure button and the screens it opens.
- **The Seizure button takes the palette's color** because Remy asked for it: tan on Cream, blue, green, and a deep pink; Lavender keeps the purple. Stop and the opening screen match it. The text on each is 4.5:1 or better, and each is 3:1 or better against the page, which a test checks. Tan is the exception (2.3:1 on the cream page), so Stop gets a darker outline there. Remy chose tan with dark text over a caramel with white text, which looked brown, and a lighter cream, where Stop faded into the page. It always keeps its place, its size, the brain and bolt and the word "Seizure", so nobody has to know its color. Tradeoff: two phones in one circle can show it in different colors.
- **The timer and the questions after it match the button** (2027-01-01), because Remy asked for it: the time, its bar, the card, the steps, the chosen answer and the i button. Once saved, a seizure is purple everywhere, in every palette, so the timeline, calendar and charts mean the same on every phone.
- **What never changes:** meaning colors, meaning the purple of saved seizure entries, emergency red, gold, and the entry types.
- **How it's built:** the palette CSS is generated from the contrast-checked values.

**Smooth scrolling for in-app jumps only, using the browser's own smooth scroll.** Final. 2026-09-28.
- **Where it applies:** a stat tile down to the timeline, and Home back to the top. Off under reduce motion.
- **Why not Lenis:** it takes over wheel scrolling (about 1.2s), does nothing on phones, needs two packages, and can trigger motion sickness.
- **Tradeoffs:** the glide takes roughly 300–500ms and only follows the person's own tap.
- **Revisited 2026-09-30:** Remy asked for beui.dev's Lenis scroll component so the timeline's "time sections" feel smooth, and for slower, more noticeable animations. The reasons above still hold (and by default it only smooths mouse wheels, not phones), so instead: timeline days glide in as they scroll into view using CSS scroll-driven animations (`animation-timeline: view()`, no script; browsers without it just show the days), each day's heading stays pinned (both went when the timeline became a calendar), and animation times went from 180–200ms to 140ms press / 320ms change / 400ms slide. The 200ms cap is retired; everything stays off under reduce motion.

**Loading animation: beui.dev's "dots", rebuilt in CSS (`components/Loader.jsx`).** 2026-09-30.
- **Why dots:** nine of its 17 designs (dither, dot-matrix, scramble, the five ASCII frame sets and percent flicker) change brightness or glyphs rapidly, which an epilepsy app must never show. Metaballs, helix, morph, newton and comet are busy, bars looks like an audio meter, and a constant spinner is what motion-sensitive people like least. Dots is calm and reads as "working" straight away.
- **Changes from the original:** no opacity pulse (movement only), a 1.4s cycle, still dots under reduce motion (the original pulses instead; a looping animation under the global duration override would also jitter), always a visible label, and no Motion library.
- **Where:** clearing the phone, deleting a circle, exiting, People and the care summary's history. The timeline keeps its skeleton cards, which hold the layout.

**Opening EVIE: the brain and bolt fills up, then fades into the app (`index.html`, `lib/splash.js`).** 2026-12-30.
- **What it does:** Remy asked for the Seizure button's symbol filling up in place of the dots, and a small transition instead of a pop-in, easy on the eyes. The symbol fills with the button's purple, then the whole screen fades over 500ms to a page that's already drawn behind it.
- **How it works:** it's markup in `index.html` over `#root`, so it's there before any script and React starting up can't restart it. The level rises to about three quarters and slows until the app is ready (or 1.5s after sign-in, if the timeline is slow), then fills the rest. The finished picture is set before the last fill starts: an iPhone otherwise fell back to the slow rise, half full, just before the fade.
- **Seizure safety:** one rise and one fade; no loop, pulse or flash. Under reduce motion the symbol is simply full and still. A small script in `index.html` sets the saved colors before the first paint, because Safari showed a dark page before a light one; its hash is in `firebase.json`.
- **Tradeoffs:** opening takes about a second longer than the app needs. A tap goes straight in, and a seizure being timed never waits for the fill.

**The app icon is the brain and bolt.** Final. 2027-01-01.
- **Why:** the old icon was a placeholder "E". Remy chose the brain and bolt after comparing it with three care-themed marks (a care circle, an E made of a timeline, and a person being held). It says epilepsy at a glance, and it's already the opening screen's symbol.
- **How it works:** `public/icon.svg` is the main icon, `favicon.svg` is a simpler drawing with a bigger bolt that still reads at 16px, and the PNGs are for home screens (iPhones don't use an SVG there). The PNGs are full squares, because phones cut their own corners. `og.png` shows the same mark.
- **Tradeoffs:** it's also the Seizure button's symbol, so it says seizure more than care. A phone that already has EVIE on its home screen may keep the old icon until it's added again.

**Questions for the doctor are one shared list, printed at the top of the care summary PDF.** 2026-12-30.
- **Why:** Remy asked for it after reading what people with epilepsy say about daily life. Questions come up between visits, to whoever is there, and the PDF is what goes to the visit.
- **How it works:** `circles/{id}/questions`, one document per question, so two people adding at once never overwrite each other. Any member can add, edit, answer or remove one. The PDF and Print list the open ones oldest first, whatever the date range, with two writing lines each (one when there are more than five). **Asked** folds a question away with what the doctor said.
- **Nothing goes missing quietly:** the PDF and Print wait until every question has loaded, and if they can't be, the page says some may be missing. If two people answer the same question, the second sees the first's answer before replacing it.
- **Left out for now:** which doctor a question is for, reminders, suggested questions, and questions in the CSV.
- **Tradeoff:** the new collection needs its rules deployed with the app; until then the page says it couldn't load all the questions.

**Medication changes and side effects go on the timeline. EVIE shows them together and never says one caused the other.** 2026-12-30.
- **Why:** side effects and dose changes come up repeatedly in the published studies of what people with epilepsy ask about online, and a doctor needs the dates. Changing a dose in the care plan used to leave no trace.
- **How it works:** saving the care plan compares each medicine's dose and times with what is saved now (`src/lib/medChanges.js`). If something differs, one step asks *Real change* or *Just a correction*, because fixing a typo is not a change in treatment. Real changes become `medchange` entries in the same write as the care plan, so there is never one without the other. A circle's first list of medicines starts on *Already taking it*. Side effects are their own quick log, with the medicine optional, since families often don't know which it is.
- **Wording:** "logged since the change", never "caused by" or "because of". There is no count of seizures before and after a change: a few weeks can't show that a dose worked, and it would read as advice.
- **Safety lines:** *Don't stop or change a medicine without talking to their doctor* is always on the page. *Rash* and *Mood or behavior* add when to call. The wording follows MedlinePlus for [levetiracetam](https://medlineplus.gov/druginfo/meds/a699059.html), [lamotrigine](https://medlineplus.gov/druginfo/meds/a695007.html) and [phenytoin](https://medlineplus.gov/druginfo/meds/a682022.html), read on 2026-12-30. A clinician hasn't reviewed it yet.
- **Left out:** step-by-step dose schedules, reminders about a change, and side effect warnings per medicine.
- **Tradeoffs:** the rules must be deployed with the app, or saving a real change is refused. A phone still running an older version shows these entries as "Entry" until it updates.

**The care summary is one card, a short list and two folded lists. The PDF keeps the full wording.** 2026-12-30.
- **What changed:** Remy asked for the cleanest page possible, with fewer words and only what's needed. Eight boxes and seven headed sections became one seizure card (count, seizure-free days, chart, six numbers), patterns if there are any, one line for each other thing that was logged, then **Day by day** and **Seizure list**. A circle with one seizure and one goal fits a large phone without scrolling.
- **Empty lines are left out:** the lines about no patterns, no behavior, no goals and not enough history are gone, and so are days with nothing logged. The count of every kind of log went too; the CSV has the entries themselves. With no seizures, the chart and the six numbers go.
- **What stays for the doctor:** the PDF is unchanged, and still says what wasn't logged. Print uses the page, plus the diagnoses, when it was made, every day, and each pattern as a whole sentence ("other hard time" on the screen means a shutdown, self-injury or anxious time).
- **Tradeoffs:** a missing row can't be told from a feature someone hasn't found. "×1" is left off, so "Focal" alone means one.

**Refills: a count that goes down with each dose.** 2026-12-30.
- **How it works:** each medicine can have how many are left, how much one dose uses, and a refill date. They're on the circle as `supply`, apart from the care plan's list, and changed by adding and subtracting (`increment`), so two phones logging at once both count. Deleting a log puts its amount back.
- **The dose comes first:** the count is saved separately, so if it can't be saved the dose still is.
- **What isn't counted:** missed doses, and doses from before the count was entered, since those were already out of the bottle.
- **Low** means 7 days or less left, or a refill date within 7 days. Then it also shows on Home.
- **Tradeoffs:** a dose nobody logs isn't taken off, so the count can drift; entering it again fixes it.

**Deleting asks first, in a modal.** 2026-12-30. After beui.dev's Delete Button, rebuilt in CSS: a bin, a question, then a check that draws itself. Its spinner was left out, because nothing here takes long enough to wait for. Used for medicines and logged entries.

**Medicine names start with a capital.** 2026-12-30. "tramadol (Ultram)" is shown and saved as "Tramadol (Ultram)" (`capitalName`). Older ones are capitalized as they're read, so nothing had to be rewritten. When a typed name matches nothing, the list asks "Did you mean" with names a letter or two away; it never changes a name itself, because some medicines' names really are that close.

**Availability is apart from shifts.** 2026-12-30. After beui.dev's Availability Scheduler. Each person sets their own weekly hours. A day in the schedule lists who's free under its shifts, and tapping one starts a shift with their name and hours filled in. It's never treated as someone being on duty.

**Feedback by email goes through the owner's own Google Apps Script.** 2026-12-30.
- **Why:** EVIE has no server, and putting an address in the app would show it to everyone. The script (`docs/feedback-email.gs`) runs in the owner's Google account and emails them, so no new company sees the messages.
- **What's sent:** the message, the app's version and, if they type one, an email address to reply to (2027-01-01). Nothing about the person or circle.
- **Where (2027-01-01):** also **Contact** on the welcome and Privacy pages. Before, the only contact was a public GitHub issue, where someone could post health details. Contact also says to DM from the Reddit post, without a username.
- **Tradeoffs:** the script's URL is public, so someone could send junk; it only ever emails the owner, and Google stops it at about 100 a day.

**Contact can link to a Google Form.** 2027-01-01. A script (`docs/feedback-form.gs`) makes the form, so it can be made again or changed in one place. It asks what kind of thing it is, which part of EVIE, what happened, the device, and a Reddit username for a reply. It never asks for a name, an email address or health details. It opens in its own tab rather than inside EVIE, which would need the security policy loosened.

**Each circle has its own emergency number.** 2027-01-01.
- **Why:** the call button always dialed 911, which doesn't work everywhere.
- **How it works:** setup asks for it, filled in from the phone's time zone where one number is known to reach an ambulance and left blank elsewhere, since a wrong guess is worse than none. It's in the care plan (`profile.emergencyNumber`), so everyone in the circle calls the same one, offline too. Older circles keep 911. The samples in a demo use the number where the phone is.
- **Tradeoffs:** it doesn't change when someone travels; it has to be changed in the care plan.

**Setup asks who the circle is for first.** 2027-01-01. "I am them" was hidden in the role menu, and many people with epilepsy look after themselves. Words that took for granted the reader is someone else ("their seizure plan") are now neutral, or say "you" when the circle is for the reader.

**The welcome page says it's an early test.** 2027-01-01. Ages 18 and up, and not medical advice or an emergency service. It's on the join form too, because an invite link opens that first.

**Log medication opens as a list of the care plan's medicines.** 2026-12-30.
- **What changed:** it used to open with the last medicine filled in. Now you tap one to see all of it (amount, times, what it's for, notes, last given), then log it. **Change** gives a different amount this time and leaves the care plan alone.
- **+ New medication** adds one to the care plan. It never logs a dose, so "added" can't be read as "given". As in the care plan, only one they just started goes on the timeline.
- **Added, not replaced:** the medicine is added to whatever list is saved (`addMedicine` in `data/entries.js`), so two people adding at once keep both.
- **Tradeoffs:** one more tap to log the same medicine as last time. Home still logs a scheduled dose in one.

**Log medication lines up in one column.** 2026-12-30.
- **What changed:** Remy found the boxes odd: each started wherever its label ended. The labels now share one column as wide as the longest (a subgrid), so every box starts and ends in line, and Given / Missed / Rescue med split the row evenly. With large text or a very narrow phone, labels go above.
- **Note** says "Optional" inside its box, because "Note (optional)" would have made that column, and so every box, narrower.
- **The date box:** an iPhone gives it its own width, past the edge of the page, so its own styling is off and the row sets its size.
- **Log behavior** uses the same column. All five of its questions are menus that drop over the page (`components/PickMenu.jsx`; until 2026-12-30 only the two long lists were), so it fits a phone and the choices never move under a finger. Before and What helped take several, shown as chips with an × each in one line that swipes sideways, so every box is the same size, after beui.dev's Multi Select; its search box was left out, because it would open the keyboard over nine choices or fewer. They're after beui.dev's Dropdown Menu, which Remy asked for, rebuilt in CSS without its sounds, submenus and Motion library. Tradeoff: one more tap to answer each question.

**The dose sliders move like two of beui.dev's Range Sliders, rebuilt in CSS (`components/SlideBar.jsx`).** 2026-12-30.
- **What moves:** Remy asked for the animations on beui.dev's Range Slider page. Strengths use *Stepped*: the fill and handle glide from stop to stop, and the handle stretches while it's held. The ml of a liquid use *Fluid*: a pill that fills up and swells 3% while it's held. They look different on purpose, so a strength isn't mistaken for an amount. This replaces the thin rail, round thumb and "no spring" of the 2026-12-14 spec.
- **How it works:** plain CSS with beui's springs as `linear()` curves (its code is MIT licensed, © 2026 Saurabh Chauhan), and no Motion library. The glide has no bounce, so the handle never swings past a dose; only its height does. Off under reduce motion.
- **What was left out:** *Wave* and *Ruler* move a row of bars or lines, and moving stripes can be a trigger for some people with photosensitive epilepsy. *Ruler* also coasts after a flick, so the dose would keep changing once the finger is up. *Bubble* would cover − and +, and the amount is already written above the bar. *Inline* puts the amount in the bar, under the finger.
- **Touch:** a tap or a sideways drag works anywhere on the bar; an iPhone's own slider moves only by its thumb. A scroll that starts on the bar, or a touch that stops a moving page, never changes the dose, and an interrupted slide puts back what was there. The browser's own slider, used until now, jumped at the first touch on Android: with a finger scrolling the page from its far end, 250 mg became 1,000 mg. It still covers the bar, invisible, for the keyboard and screen readers, so someone exploring by touch finds its name and amount there, but it no longer reacts to a finger itself.
- **Tradeoffs:** iPhones before iOS 17.2 get a plain ease instead of the springs, and the drag code is EVIE's to maintain.

**Page skeletons when switching pages (`components/PageSkeleton.jsx`, `lib/usePageSwitch.js`).** 2026-12-29.
- **How it works:** Remy asked for a skeleton on every page switch. Pages are already on the phone and open instantly, so the skeleton is a deliberate 350ms hold (`PAGE_SWITCH_MS`), not a real wait.
- **Exceptions:** the seizure timer and Emergency info always open at once, as do Help's jumps to a card on Home.
- **No shimmer:** the shapes hold still, like every skeleton in EVIE (seizure safety).

**Attachments stay on the phone that added them, like clips.** Final. 2026-09-29.
- **How it works:** notes hold several files, and the care plan has a Documents list. Firestore stores only the name, type, size and whose phone has each file.
- **What was left out:** the reference component's simulated upload progress (nothing is uploaded), its audio and link attachments, and its spinner and spring animations.
- **Only photos, PDFs and documents (added 2026-12-30):** checked by type, or by the name's ending when the picker gives none, and again before **Open**. A web page or SVG can carry code that would run as EVIE and read its data. The picker's own filter is only a suggestion, and drag and drop skips it.
- **Tradeoffs:** other caregivers see the list and ask the owner to share the file.

**Lexend is the only UI font, bundled with the app.** Final. 2026-09-29.
- **Why:** Guidance for autism, dyslexia and photosensitive epilepsy favors clean sans-serifs with consistent strokes and no crowding. Lexend was designed for that.
- **How it's bundled:** served by EVIE itself under the SIL Open Font License (`src/assets/fonts/Lexend-OFL.txt`), falling back to Verdana, then Arial.
- **Also changed:**
  - No serifs, italics or negative tracking.
  - Line height 1.5.
  - No small all-caps.
  - The timer uses fixed-width Verdana/Arial digits.
- **Alternatives:** Verdana/Arial only (no download, but Android has neither and falls back to Roboto), and the old system fonts plus serif titles.

**Google Calendar: send and import from the browser, with no server.** Final. 2026-12-10.
- **Why:** Families asked to see shifts in Google Calendar and to bring in shifts already there. EVIE has no server and stays on the free Spark plan.
- **How it works:** a short-lived token from the Google popup (`googleAccessToken` in `src/firebase.js`), kept in memory only. **Send** writes a separate "EVIE – <name> care shifts" calendar with the `calendar.app.created` scope, so EVIE can only touch calendars it made; sending again deletes and recreates it. **Import** reads with `calendar.calendarlist.readonly` and `calendar.events.readonly`, and the person ticks which events become shifts. Getting a token never switches EVIE identity.
- **Alternatives:** an auto-updating subscribe link (needs Cloud Functions on the paid Blaze plan); a downloaded .ics file (a one-time copy).
- **Tradeoffs:** Google doesn't update until someone sends again. Until Google verifies the app, only test users added in the console can use it, and they see an "unverified app" warning.

## Process

**Testing: Vitest and Testing Library for units and components, the emulator for rules, and GitHub Actions running both on every push.** Final. 2026-09-28.

**No deploy, push or merge without explicit approval. Rules and app deploy together.** Final. 2026-09-28.
