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

**Reminders through Google Calendar; alerts when something happens wait for Blaze (project E).** Revisitable when a paid plan is acceptable. 2026-12-19.
- **Why:** Dose times, follow-up dates and shifts are known in advance, so a calendar can carry them, and each person's own Google Calendar already notifies their phone. No server, so EVIE stays on the free Spark plan. Each person sends their own, which makes it opt-in per person.
- **How it works:** **More → Reminders** sends an "EVIE – <first name> reminders" calendar with the same `calendar.app.created` scope and browser-only token as Send to Google Calendar (`sendReminders` in `src/lib/googleCalendar.js`, events from `src/lib/reminders.js`). Titles carry the first name and what it's about, never medicine names, doses, programs or notes, because they show on lock screens. The phone keeps a fingerprint of what it sent and says "Your reminders are out of date" (on Reminders and Today's medications) when the circle no longer matches. Home's **Since you last looked** card stands in for live alerts. It goes by when an entry was *logged*: new entries carry `createdAt` (the phone's clock, apart from `occurredAt`), so a dose marked missed at noon for 8 AM still shows; the rules accept it as an optional timestamp and never check it against the server's time, so a wrong phone clock can't get a seizure log refused. See `docs/superpowers/specs/2026-12-19-calendar-reminders-design.md`.
- **Alternatives:** Blaze with Cloud Functions and Firebase Cloud Messaging (works when the app is closed, needs a card on file, and Home Screen install on iPhone); notifications from the page only while EVIE is open (unreliable once the phone closes the app).
- **Tradeoffs:** Reminders are a copy: someone has to tap Update after changes. The "was the dose logged?" check comes every day, because a calendar can't see the log. Nothing alerts anyone when a seizure is logged, a timer passes 5 minutes or someone takes over until project E. People without a Google account get no reminders.

## Identity and security

**No accounts required: anonymous sign-in plus a shared join code, with optional Google sign-in.** 2026-09-26, Google added 2026-09-30.
- **Why:** A grandparent or respite worker can join in 30 seconds. Reviewer feedback and the new-phone problem made Google worth adding, but only as an option.
- **How Google works:** it is *linked* to the phone's anonymous account (`linkWithPopup`), so the uid doesn't change and the rules, `createdBy` and memberships all stay the same. On another phone, signing in with the same Google account switches to that identity (after a warning if this phone is in a circle) and opens the newest circle it belongs to. That lookup is a `memberIds array-contains uid` query, which the existing read rule allows only for your own uid (emulator test added). No rules change.
- **Alternatives:** Email or Google accounts for everyone; email-link sign-in (more setup, more steps for the person).
- **Tradeoffs:** Without Google, clearing the browser or changing phones still gives a new identity. Clips stay on the phone that recorded them either way. Popup sign-in needs pop-ups allowed.

**"Try a demo" makes a real, throwaway circle.** Revisitable if demo circles pile up. 2026-09-30.
- **Why:** Reuses the real app and the existing demo week, so what people try is exactly what they'd use. A fake offline mode would need a second data layer.
- **Tradeoffs:** Each demo leaves a small circle (about 40 entries) in Firestore after **End demo**. Members can't delete circles under the rules; add a cleanup if storage ever matters.

**Goals are their own collection (`circles/{id}/goals`), practice is a `goal` entry.** 2026-09-30.
- **Why:** Tester feedback: families working on speech and other skills need goals apart from general notes, often several at once. One doc per goal (like Support resources) means two caregivers editing different goals can't overwrite each other, which an array on the circle would allow. Practice as an entry puts it on the shared timeline, in handoffs, the CSV and the summary with no new sync code.
- **How it works:** Any member can add, edit or remove a goal; `createdBy` is set once, like resources (rules + emulator tests). Each entry stores `goalTitle` as well as `goalId`, so practice still reads correctly after a goal is renamed or removed. Results are *on their own*, *with help* or *not yet*.
- **Tradeoffs:** Goals load with the circle (no paging); fine for the handful a family works on.

**An optional tour, asked once, instead of automatic onboarding.** 2026-12-29. Replaces the Getting started list, the Welcome card and the tip bubble over the Seizure button.
- **Why:** Remy wants nobody put through a tutorial, and the tip bubble covered Emergency info. Home asks once ("New to EVIE?", Start tour / No thanks); More → Help starts it any time. It runs as a card at the top of Home, in the page's own flow, so it can't cover anything and doesn't break when the layout changes. Steps still missing from the circle's setup (medications, seizure plan, invite) come last, only for whoever started the circle or helps with care.
- **Tradeoffs:** Someone who taps No thanks isn't told what's left to set up; the Medications card still offers it. Remembered per phone, not per person.

**Setup asks for the care team and medications, and writes the circle only at the end.** 2026-09-30.
- **Why:** Tester feedback: creating a circle was too bare. The care team becomes the care plan's contacts (they need a phone, since they make up the emergency info), and medications become the daily schedule, using the same editors and validation as the care plan, including the ID-number guard. Writing once at the end means leaving halfway doesn't leave an empty circle.
- **Tradeoffs:** Setup doesn't invite the people it lists; the invite code is shown straight after.

**Security review, 2026-09-30 (Microsoft SDL).** Findings and what was done:
- **Stored XSS through a resource link (high):** React 18 renders `javascript:` links. Fixed in both places: the rules accept only `http(s)` links, and Support rebuilds every link (`safeUrl`, `mailtoHref`, `telHref`) before showing it.
- **Entries can't be rewritten:** after creation, only the clip and photo status fields can change (attaching media, from any member's phone). The author's name must match their member record, except in circles from before member records existed. Every collection has a field allow-list, types and size limits.
- **Leaving and signing out clear the phone:** Firestore's offline copy, the media kept only on this phone and EVIE's saved settings (not appearance), after syncing. It is never done automatically on an error: a misconfigured App Check also returns "permission denied", and wiping then would destroy unsynced logs and phone-only videos. A removed member lands on the welcome screen, which offers **Clear EVIE data from this phone**.
- **Deleting a circle:** whoever started it deletes everything in batches of 400, then the circle last (the rules check membership against it). That person can therefore delete others' entries too; they're the family's data owner.
- **Headers:** enforced now; the CSP is report-only until it's been checked in a phone's browser console with Google sign-in, App Check and sync, then it moves to `Content-Security-Policy`. `Cross-Origin-Opener-Policy` is `same-origin-allow-popups` because `same-origin` breaks Google's sign-in pop-up.
- **CodeQL runs through GitHub's Default setup,** not `.github/workflows/codeql.yml` (removed 2026-09-30): with Default setup on, GitHub rejects results from a workflow file, which failed every run. Default setup is maintained by GitHub and needs no pinned versions; set its query suite to Extended.
- **Tests blank the Firebase config** (`vite.config.js` `test.env`): a test that loaded the real Firebase passed locally, using `.env.local`, and failed in CI.
- **Not done in code (console work):** turning on App Check enforcement, restricting the API key, a usage budget alert, and GitHub secret scanning. An optional app lock (PIN) is a possible later feature.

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
- **How it works:** You frame the photo in **Move and scale** (`src/components/PhotoCropper.jsx`, maths in `src/lib/crop.js`); the phone then crops and shrinks it (`src/lib/avatar.js`). `members/{uid}.photo` holds that JPEG as a data URL, the Google account picture's URL, or `''` once removed. The rules accept only those forms, at most 60,000 characters, and only on your own record. Everyone in the circle can read it. With Google sign-in, the Google picture is set once unless you have a photo or removed yours.
- **Circle icon photos** (`circles/{id}.iconPhoto`) work the same way: a small JPEG made by the app, or `''`, at most 60,000 characters, set by any member. It may well be a photo of the person the circle is for, so like everything in the circle it's visible only to its members.
- **Tradeoffs:** A photo is sent to Firestore, unlike seizure clips and entry photos, which stay on the phone (see the decision below; this only covers caregivers' own profile pictures). A Google picture loads from Google's servers. Leaving a circle deletes your member record and your photo with it.

**Photos of medicines are shared with the circle, each in its own small record.** 2026-12-29.
- **Why:** Whoever gives a dose can check they have the right bottle or pill. That only works if every phone has the picture, so unlike log photos it can't stay on one phone.
- **How it works:** The care plan and setup offer **Take photo** (the phone's back camera) and **Choose photo**, then **Move and scale** with a reminder to keep the full name, address and prescription number out of the frame. The JPEG (480px, at most 60,000 characters) goes in `circles/{id}/medPhotos/{photoId}`, and the medicine in `meds` holds only `photoId`. One record each keeps the circle document far below Firestore's 1 MB limit. Records are never edited: a new photo is a new record, and the old one is deleted. Photos load only when a medicine has one. They show beside a dose on Home, on Emergency info and in the care plan.
- **With a logged dose:** **Log medication** has the same buttons, at the top. That photo's record uses the entry's own id and the entry says `photoStatus: 'shared'`, so it needed no rules change, and a refused photo never blocks the dose from being logged. It loads only when the entry is opened, and is deleted with it. It doesn't become the medicine's photo in the care plan.
- **Tradeoffs:** The rules must be deployed with the app. If they aren't, the medicine still saves and only its photo is refused. A phone on an older copy of the app that saves the care plan drops the photo's link.

**A photo of a label fills in the medicine and its strength. The phone reads it, and a person confirms it.** 2026-12-30.
- **Why:** Medicine names are hard to spell, and some caregivers can't type well. EVIE didn't read labels at first, because a misread strength is a dosing error. So the reader only suggests: nothing is filled in until someone taps **Yes, fill it in**.
- **How it works:** `src/lib/ocr.js` runs Tesseract, a small neural network that reads print, in the browser. Its files come from EVIE's own site (`scripts/ocr-assets.mjs`), so neither the photo nor its text goes anywhere to be read. They're about 4.4 MB, downloaded the first time a phone photographs a label and then kept for offline use. `src/lib/labelReader.js` looks in the text for a name from the medicine list, with its release letters (XR, DR), form and strength. When the strength wasn't read clearly, or the text fits more than one medicine, the card asks.
- **How much is never read.** A person sets it with the slider, − and +, or by typing, and can't save until they have. Amounts in the directions ("1,000 mg total") are kept apart from the strength, because taking one for the other could double a dose. A medicine they already take keeps its name and usual dose from the care plan, so the dose counts for its slot.
- **How well it reads:** Measured 2026-12-30. Of 64 drawn labels, 55 were right, 7 asked the person to choose, 2 weren't found and none were wrong. Of 22 photos of real packaging, 10 were right, 8 asked for the strength, 4 weren't found and none were wrong. Hardly any of those were U.S. pharmacy labels. White print on a color, glare, and labels that wrap around a bottle are its weak spots.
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

**jsPDF for the PDF, loaded only when someone taps Download PDF. The CSV is built by hand.** Final. 2026-09-27.

**A hand-written service worker, with no PWA plugin.** Revisitable if offline caching needs to go further. 2026-09-27.
- **Tradeoffs:** Offline works from the second launch, not the first.
- **Caching (2026-09-29):** `firebase.json` sends `no-cache` for pages and `sw.js`, and a one-year immutable cache for hashed `/assets/`. Firebase's default one-hour cache kept phones on an old version after a deploy.

**Sliding tabs (`components/Tabs.jsx`), adapted from beui.dev's tabs in plain CSS, with no motion, lucide or Tailwind.** Final. 2026-09-29.
- **Why:** The Care summary's date range and Support's two sections are views of one screen, so they should read as tabs rather than filters. The component follows the ARIA tabs pattern: arrow keys, Home and End, and each tab linked to its panel.
- **Tradeoffs:** The highlight slides (now 400ms, `--dur-slide`) with an even ease-in-out (the app's shared ease made it look like a jump), with no spring and no overflow arrows, and it's off under reduce motion. The bottom nav's highlight circle uses the same slide between Home and Care summary, and fades out on other screens. Appearance mode (System / Light / Dark) uses the same control with `radio`, so screen readers hear a choice rather than tabs. Form choices and the timeline filters stay as chips, because they can pick several or filter a list.

## Product and content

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

**Soothing color palettes as a per-phone setting.** Final. 2026-09-28.
- **Options:** Lavender (the default), Soft blue, Sage, Soft pink and Earth, each in light and dark.
- **What changes:** only neutral surfaces, links, the hero card and the nav.
- **What never changes:** meaning colors, meaning seizure purple, emergency red, gold, and the entry types.
- **How it's built:** the palette CSS is generated from the contrast-checked values.

**Smooth scrolling for in-app jumps only, using the browser's own smooth scroll.** Final. 2026-09-28.
- **Where it applies:** a stat tile down to the timeline, and Home back to the top. Off under reduce motion.
- **Why not Lenis:** it takes over wheel scrolling (about 1.2s), does nothing on phones, needs two packages, and can trigger motion sickness.
- **Tradeoffs:** the glide takes roughly 300–500ms and only follows the person's own tap.
- **Revisited 2026-09-30:** Remy asked for beui.dev's Lenis scroll component so the timeline's "time sections" feel smooth, and for slower, more noticeable animations. The reasons above still hold (and by default it only smooths mouse wheels, not phones), so instead: timeline days glide in as they scroll into view using CSS scroll-driven animations (`animation-timeline: view()`, no script; browsers without it just show the days), each day's heading stays pinned, and animation times went from 180–200ms to 140ms press / 320ms change / 400ms slide. The 200ms cap is retired; everything stays off under reduce motion.

**Loading animation: beui.dev's "dots", rebuilt in CSS (`components/Loader.jsx`).** 2026-09-30.
- **Why dots:** of its 17 designs, dither, dot-matrix, scramble, the five ASCII frame sets and percent flicker (rapid brightness or glyph changes), which an epilepsy app must never show; metaballs, helix, morph, newton and comet are busy; bars reads as an audio meter; a constant spinner is what motion-sensitive people like least. Dots is calm and instantly read as "working".
- **Changes from the original:** no opacity pulse (movement only), a 1.4s cycle, still dots under reduce motion (the original pulses instead; a looping animation under the global duration override would also jitter), always a visible label, and no Motion library.
- **Where:** clearing the phone, deleting a circle, exiting, People and the care summary's history. The timeline keeps its skeleton cards, which hold the layout.

**Opening EVIE: the brain and bolt fills up, then fades into the app (`index.html`, `lib/splash.js`).** 2026-12-30.
- **What it does:** Remy asked for the Seizure button's symbol filling up in place of the dots, and a small transition instead of a pop-in, easy on the eyes. The symbol fills with the button's purple, then the whole screen fades over 500ms to a page that's already drawn behind it.
- **How it works:** it's markup in `index.html` over `#root`, so it's there before any script and React starting up can't restart it. The level rises to about three quarters and slows until the app is ready (or 1.5s after sign-in, if the timeline is slow), then fills the rest. The finished picture is set before the last fill starts: an iPhone otherwise fell back to the slow rise, half full, just before the fade.
- **Seizure safety:** one rise and one fade; no loop, pulse or flash. Under reduce motion the symbol is simply full and still. A small script in `index.html` sets the saved colors before the first paint, because Safari showed a dark page before a light one; its hash is in `firebase.json`.
- **Tradeoffs:** opening takes about a second longer than the app needs. A tap goes straight in, and a seizure being timed never waits for the fill.

**Log medication lines up in one column.** 2026-12-30.
- **What changed:** Remy found the boxes odd: each started wherever its label ended. The labels now share one column as wide as the longest (a subgrid), so every box starts and ends in line, and Given / Missed / Rescue med split the row evenly. With large text or a very narrow phone, labels go above.
- **Note** says "Optional" inside its box, because "Note (optional)" would have made that column, and so every box, narrower.
- **The date box:** an iPhone gives it its own width, past the edge of the page, so its own styling is off and the row sets its size.
- **Log behavior** uses the same column. Its two long optional lists (what happened before, what helped) are menus that drop over the page (`components/PickMenu.jsx`), so it fits a large phone and nothing moves when one opens. They're after beui.dev's Dropdown Menu, which Remy asked for, rebuilt in CSS without its sounds, submenus and Motion library. The short choices stay as buttons. Tradeoff: one more tap to reach those two lists.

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
- **How it works:** a short-lived token from the Google popup (`googleAccessToken` in `src/firebase.js`), kept in memory only. **Send** writes a separate "EVIE – <name> care shifts" calendar with the `calendar.app.created` scope, so EVIE can only touch calendars it made; sending again deletes and recreates it. **Import** reads with `calendar.calendarlist.readonly` and `calendar.events.readonly`, and the person ticks which events become shifts. Getting a token never switches EVIE identity. See `docs/superpowers/specs/2026-12-10-schedule-readability-google-calendar-design.md`.
- **Alternatives:** an auto-updating subscribe link (needs Cloud Functions on the paid Blaze plan); a downloaded .ics file (a one-time copy).
- **Tradeoffs:** Google doesn't update until someone sends again. Until Google verifies the app, only test users added in the console can use it, and they see an "unverified app" warning.

## Process

**Testing: Vitest and Testing Library for units and components, the emulator for rules, and GitHub Actions running both on every push.** Final. 2026-09-28.

**No deploy, push or merge without explicit approval. Rules and app deploy together.** Final. 2026-09-28.
