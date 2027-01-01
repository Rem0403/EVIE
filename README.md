# EVIE: Shared Care Timeline

EVIE is one shared timeline for families caring for someone with epilepsy and autism. Parents, siblings and caregivers log seizures, medications, sleep and behavior from their phones. Everyone sees the same live record, and in two taps it becomes a summary a neurologist can read.

## The problem

Care information ends up scattered across group texts, paper notes and a camera roll full of seizure videos. When the neurologist asks "how many seizures this month, and what happened before them?", nobody has the whole picture.

## What EVIE does

- **One-tap seizure timer.** Tap the round **Seizure** button in the middle of the bottom bar and the timer starts at once, since you may only have one hand free. Afterwards, add the type, the possible triggers, whether rescue medication was given, notes and a video clip. If the page reloads or the phone closes the app mid-seizure (for example while filming), the timer and every answer so far are kept.
- **A 5-minute alert.** At 5 minutes the timer turns red and a reminder to follow the seizure plan appears. Android phones also vibrate; iPhones don't let web apps do that. The screen stays on while the timer runs.
- **The timer on the lock screen.** Turn on **More → Seizure timer on lock screen**, and while a timer is running EVIE's icon has a badge and, if you leave the app, a notification says when it started and when 5 minutes is. It doesn't tick or alert: web apps can't.
- **Guided seizure details.** After the timer stops, four short steps ask what it looked like, whether rescue medication was given, possible triggers, and how they are now. Every step can be skipped and Save is always on screen. Each seizure type has a one-line description. An **i** button opens a fuller guide to seizure types, recovery and first aid, adapted from Wikipedia. Each type folds open on tap; first aid and when to call 911 always show.
- **Quick logs.** Medication (given, missed or rescue), side effects, sleep, behavior, goal practice and notes each take a few taps, with big buttons designed for stressful moments.
- **Care plan.** An "About" page for the person: the local emergency number, their seizure plan, allergies, emergency contacts, diagnoses (the conditions most often seen alongside epilepsy and autism are listed first), how they communicate, what helps them, what to avoid, their daily routine, and the daily medications with what each is for. Everyone in the circle sees it, and the diagnoses print on the doctor summary.
- **Medicine list.** **+ → Medication** lists the daily medicines. Tap one to see its amount, times, what it's for, notes and who gave it last, then log it. **+ New medication** adds one to the care plan from the same page.
- **Refills.** Enter how many are left and a refill date, and each dose logged lowers the count. Home says when it's running low.
- **Medicine photos.** Take a photo of a bottle or pill in the care plan, and everyone in the circle sees it beside the dose on Home and on the emergency info. The app reminds you to keep names and prescription numbers out of the frame.
- **Reads the label for you.** Tap **Scan label** when you add or log a medicine and hold the bottle up to the camera. An outline in your palette's color follows the bottle, and a light sweeps it, while the phone looks, until it has read the same name and strength twice, and once you've checked them, fills them in. Then slide, tap − and +, or type how much was given. Nothing the camera sees is saved or sent anywhere, and it works offline after the first time. A photo of the label works too.
- **Medication changes and side effects.** When you save the care plan with a new dose, time or medicine, EVIE asks whether it's a real change or just a correction. A real change goes on the timeline with its date and who recorded it, like *Keppra: 500 mg → 750 mg*. **+ → Side effect** logs what you noticed, such as sleepiness, mood or a rash. The care summary puts both together, marks the change on the seizure chart, and **Ask the doctor about this** adds a question to your list. EVIE never says what caused a side effect.
- **Attachments and documents.** Notes can hold several photos, PDFs or documents (drag and drop, or tap to choose; up to 10 files, 25 MB each). The care plan has a **Documents** section for the doctor's seizure plan, letters, the IEP and test results, which also appears in Emergency info. Files stay on the phone that added it; others see the list and whose phone has each file, and can ask for it to be shared.
- **Emergency info.** One tap from the timeline, and from the seizure timer without stopping it: a button for the local emergency number (911, 112, 999…), their seizure plan, contacts with tap-to-call, allergies, diagnoses, how to communicate with them, and their medications. It works offline and can be printed for the fridge.
- **Caregiver schedule.** A weekly schedule of who is with them when (paid caregivers, family, respite), including overnight shifts. It opens on **On now** (who is with them and until when, then who's next today), then a month with a dot in each person's color on the days they come. Tap a day for its shifts, a shift to edit it, or **+ Add shift**. Shifts repeat every week. The handoff banner shows who is scheduled now.
  - **Send to Google Calendar** copies the shifts into a separate "EVIE – <name> care shifts" calendar in your own Google account, as weekly repeating private events with no reminders, then offers **Open Google Calendar**. Send again after changing the schedule.
  - **Import from Google Calendar** shows a calendar's next 7 days so you can tick the care shifts, then opens them in the editor to check before saving. Event descriptions aren't imported.
  - It's the family's own plan, not a timesheet. The app says that Medicaid-paid personal care has to be recorded in the state's electronic visit verification (EVV) system.
- **Availability.** In the caregiver schedule, each person can set the hours they're free each week, and a free time becomes a shift in one tap.
- **Reminders.** **More → Reminders** adds medicine times, Support follow-ups and the shifts you pick to an "EVIE – <first name> reminders" calendar in your own Google account, so your phone's Google Calendar alerts you.
  - Alerts come at each dose time (optionally again 30 minutes later, to check it was logged), at 9 AM on the day a follow-up is due, and 30 minutes before a shift. Titles show only the first name and what it's about, never medicine names.
  - Reminders are a copy, so when the medication schedule, follow-ups or shifts change, EVIE says "Your reminders are out of date" there and on Today's meds.
  - On iPhone, the Google account must be added in Settings → Calendar, or Google Calendar installed.
  - There are no alerts yet when something happens (a seizure logged, someone taking over): that needs a server (see `docs/DECISIONS.md`).
- **Since you last looked.** Opening EVIE shows what others logged since your last visit on this phone: seizures, missed doses, the latest handoff and follow-ups that came due.
- **Today's meds.** Each scheduled dose appears on the timeline with **Given** and **Missed** buttons. Once a dose is logged, everyone sees who gave it and when, so caregivers don't double-dose or both skip it.
- **Handoff.** A banner shows who is with the person now and until when. **Take over** shows what happened since the last handoff (seizures, doses, meltdowns) and lets you leave a note for everyone.
- **Behavior logs built for autism.** Log a meltdown, shutdown, self-injury, anxious time or good day, and optionally what happened before (sensory, change of routine, hunger, tiredness, pain…), what helped, how long it lasted and how intense it was.
- **Goals.** **More → Goals** keeps what they're working on, like new words, asking for help or getting dressed, apart from general notes. Type a goal and tap **Add**. After each try, one tap logs it as *on their own*, *with help* or *not yet* (with Undo), and the last two weeks show as a row of dots. Tapping a goal's name opens its latest tries, its status (working on it, paused, met), a form for another day or a note, and **Edit goal** for its area (speech and communication, social, daily living, coping and calming, movement, school), who it's worked on with and details. The care summary and PDF list practice per goal.
- **Questions for the doctor.** Anyone in the circle adds a question when they think of it, from the care summary or **More → Questions for the doctor**. The ones still to ask print at the top of the care summary PDF, numbered, with lines to write on. At the visit, tap a question, type what the doctor said if you like, and tap **Asked**: it moves to a folded list with its answer (with Undo).
- **Guided start.** Starting a circle takes two steps: its icon, then names. Once it exists, EVIE shows the invite code and asks who else helps care for them (with phone numbers, so they show on the emergency info) and about daily medications. Each can be skipped, and closing EVIE halfway keeps what was typed. Then it offers a short tour that lights up each part of Home; the **i** at the top right opens it again.
- **Support.** A shared list of the family's programs, services and groups: where things stand with each one, contact details, and a dated next step ("Call to check our place on the waiting list"). Follow-ups that are due show on the timeline. A **Start here** guide explains what to ask about at each stage (just diagnosed, school years, turning 18, friends and support), with links to official sources.
- **A shared, live timeline.** Everyone in the family "care circle" sees new entries as they're logged, grouped by day and showing who logged what. The **+** on Home's Seizures and Sleep cards logs a past seizure or last night's sleep. The timeline is an **Activity** calendar with **Month** and **Year** views.
  - A day on a month page has a dot in the color of each kind of entry logged. Pick one kind in **Filter** and days are shaded in its color instead, stronger for busier. A year shows twelve small months on one scale; tap one to open it.
  - Swipe sideways or use ‹ › to move between months or years. These swipes don't switch screens.
  - Tapping a day opens its entries in a card. Swipe or use ‹ › there to step to the previous or next day with entries, and close it with ×, Escape or a tap outside.
  - The calendar follows the filter, which takes several kinds at once, and never shades days that haven't fully loaded.
  - It opens on the last 30 days. **Show older entries** goes further back, up to two years, and so does paging back through the calendar. The care summary loads the history it needs.
- **A doctor summary.** Choose the last 7, 30 or 90 days to see:
  - seizure count, average length, longest seizure and rescue medication uses
  - seizures of 5 minutes or longer, and clusters (2 or more within 24 hours)
  - how many there were in the previous period, and the number of seizure-free days
  - how often each trigger was noted, and how many seizures happened during sleep
  - how many scheduled doses were logged as given
  - medication changes, marked on the chart, and the side effects logged
  - behavior counts, what most often came before a hard time, and what helped
  - whether meltdowns, shutdowns, self-injury or anxious times often came in the 24 hours before or after seizures
  - a bar chart of seizures over time (per day, or per week for 90 days), also drawn into the PDF
  - a day-by-day list (folded away until you open it; Print and the PDF show every day)
  - pattern observations such as "3 of 4 seizures came within 24h of a missed dose"
  - the full seizure list

  The screen keeps it short and leaves out what wasn't logged; the PDF spells everything out, starting with the questions still to ask the doctor. It can be downloaded as a PDF or a CSV file, or printed. The patterns describe what was logged; they aren't medical advice.
- **Works offline.** Entries save on the phone and sync when the connection returns.
- **No accounts needed.** Anonymous sign-in plus a shared join code that starts with the person's name (for example `MAYA-7KQ4-M2XP`). Nobody has to create a login or remember a password. **Continue with Google** (or **More → Save with Google**) is optional: it keeps the same identity, so a new phone gets back to the circle. Once signed in, **Sign out** is on the welcome screen, in your profile (tap your picture) and in More.
- **Easy invites.** The **Add a caregiver** button on the home screen (also in More) shows the code with **Copy code** and **Share invite link**. The link opens EVIE with the code already filled in.
- **Try it without setting anything up.** **Try a demo with sample data** on the welcome screen makes a practice circle for one of ten made-up people, someone different each time, with ten days of entries, a care plan, a schedule, goals, questions for the doctor and resources. They range from a 6-year-old with autism to a 72-year-old with epilepsy after a stroke. **End demo** on the home screen leaves it.
- **A circle icon.** The first step in starting a circle is choosing its icon: one of 56 Font Awesome symbols on a soft color or any color at all, or a photo framed with **Move and scale**. It shows at the top left of the home screen for everyone in the circle; anyone in it can tap it to change it. Circles made before icons show the EVIE mark until one is chosen.
- **Profile pictures.** Everyone in the circle sees each person's photo next to their name (on the home screen, in More and in People). Add one while starting or joining a circle, or later by tapping your picture on the home screen or the top row of More. With Google sign-in, your Google picture is used until you choose another; **Remove photo** shows your initials instead. After choosing a photo, **Move and scale** frames it in the circle: drag to move and pinch to zoom (or use the slider, or the arrow and +/- keys). Photos are shrunk to a small 240px square on the phone before saving.
- **Exit.** **More → Exit EVIE** syncs any changes still waiting to upload, then shows that it's safe to close. (Changes are kept on the phone even if the app is just swiped away.)
- **Private video.** Clips and photos stay on the phone that recorded them, and other family members see "Clip saved on Remy's phone". **Share clip** sends a clip from that phone through its share menu, for example to the neurologist.
- **Installs like an app.** It can be added to the home screen and opens without a signal once it has been used online. The bottom of **More** shows when the running copy was built, so a phone still on an old version is easy to spot.
- **One tap to anywhere.** A floating bar on every screen (except the seizure timer) has Home, Care summary, the round Seizure button, Log (+) and More. More holds the care plan, goals, questions for the doctor, schedule, support, invites and an **Appearance** setting: System, Light or Dark mode, and a choice of soothing color palettes (Lavender, Cream, Soft blue, Sage, Soft pink).
- **Calm, accessible design.** Soft neutral colors, epilepsy-awareness purple, large touch targets and text contrast that meets WCAG AA. Dark mode follows the phone's setting, and animation turns off when the phone's reduced-motion setting is on.

## Tech stack

| Part | Choice |
|---|---|
| Frontend | React 18 and Vite, with plain CSS |
| Backend | Firebase (anonymous Authentication with optional Google sign-in, and Cloud Firestore with an offline cache), on the free Spark plan |
| Media | IndexedDB, so clips and photos stay on the device |
| PDF | jsPDF, loaded only when a PDF is downloaded |
| Label reading | [PP-OCRv6 tiny](https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_rec_onnx) by PaddlePaddle (Apache 2.0), two small neural networks run in the browser by ONNX Runtime Web (MIT), loaded only when a label is scanned or photographed. Thank you, PaddlePaddle |
| Font | Lexend, bundled with the app (SIL Open Font License, see `src/assets/fonts/Lexend-OFL.txt`) |
| Icons | Font Awesome Free Solid icons from the `@fortawesome/free-solid-svg-icons` package (icons CC BY 4.0, code MIT, https://fontawesome.com/license/free), drawn as inline SVG by `src/components/Icon.jsx`, plus EVIE's own seizure mark. Only the icons used are bundled; no icon font is loaded |
| Tests | Vitest and Testing Library (1,090 tests), plus 73 security-rules tests on the Firestore emulator |
| Deployment | Docker (nginx) or Firebase Hosting |

## Getting started

### 1. Prerequisites
- Node.js 22 (the version the Docker build uses)
- A Firebase project on the free Spark plan. In the Firebase console:
  - **Authentication:** open **Sign-in method** and enable **Anonymous** and **Google**. Your Hosting domains (`<project>.web.app`, `<project>.firebaseapp.com`) and `localhost` are in **Settings → Authorized domains** by default; add any other domain you serve EVIE from.
  - **Firestore Database:** create a database in production mode.
  - **Project settings:** under **Your apps**, add a web app and copy its config values.

- **Google Calendar (optional).** In the [Google Cloud console](https://console.cloud.google.com/) for the same project:
  - **APIs & Services → Library:** enable the **Google Calendar API**.
  - **OAuth consent screen → Data access:** add `https://www.googleapis.com/auth/calendar.app.created`, `https://www.googleapis.com/auth/calendar.calendarlist.readonly` and `https://www.googleapis.com/auth/calendar.events.readonly`.
  - **OAuth consent screen → Audience:** while the app is unverified, add each tester's Gmail under **Test users** (up to 100). They'll see Google's "unverified app" warning, which is expected. A public launch needs Google's OAuth verification for these scopes.
  - To check it: open the schedule, tap **Send to Google Calendar** and approve; Google Calendar shows "EVIE – <name> care shifts". Then add a test event this week, tap **Import from Google Calendar**, pick the calendar, tick the event and check it appears in the editor.

### 2. Configure
```bash
git clone https://github.com/Rem0403/EVIE.git
cd EVIE
npm install
cp .env.example .env.local   # then fill in the values from your Firebase web app
```

### 3. Deploy the security rules
```bash
npx firebase login
npx firebase use --add        # choose your project
npx firebase deploy --only firestore:rules
```

### 4. Run
```bash
npm run dev
```
Open http://localhost:5173. The terminal also prints a **Network** address you can open on a phone connected to the same network. Your firewall has to allow the port.

To try it with sample data, tap **Try a demo with sample data** on the welcome screen. To add the sample week to a circle you made yourself (as in the stage demo), open `http://localhost:5173/?demo=1` and tap **More → Load demo week**.

### Feedback form
**Contact** (on the welcome and Privacy pages, and in More) links to a Google Form once this is set up.
1. Open [script.google.com](https://script.google.com) in the Google account that should own the form, and choose **New project**. Use a personal account: a school or work one can show its name on the form, or only let its own people answer.
2. Replace what's there with [docs/feedback-form.gs](docs/feedback-form.gs), save, tap **Run** and allow it.
3. Copy the `VITE_FEEDBACK_FORM_URL=` line it prints into `.env`, then build and deploy.
4. Open the edit link it prints, then **Published → Manage** and set **Responders** to **Anyone with the link**. Check it by opening the form in a private window: it shouldn't ask you to sign in.
5. To get an email for each answer, open the form's edit link, then **Responses → ⋮ → Get email notifications for new responses**.

### Feedback by email
This is the other way: a message box inside EVIE. The form is used if both are set up.

**More → Send feedback**, and a message form in **Contact** (on the welcome and Privacy pages), appear once this is set up. Until then, Contact only says to send a DM on Reddit. Messages go to the Google account that owns the script, and your address is never in the app.
1. Signed in to the Google account that should get the emails, open [script.google.com](https://script.google.com) and choose **New project**.
2. Replace what's there with [docs/feedback-email.gs](docs/feedback-email.gs) and save.
3. **Deploy → New deployment → Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**, then **Deploy** and allow it to send email as you.
4. Copy the web app URL into `.env` as `VITE_FEEDBACK_URL=`, then build and deploy.

### Medicine list
The medication picker searches a list built from the U.S. National Library of Medicine's [RxTerms](https://lhncbc.nlm.nih.gov/MOR/RxTerms) (free from NLM, whose terms ask for the credit on EVIE's Privacy page; currently the December 2026 release). To refresh it, download the newest `RxTermsYYYYMM.zip`, unzip it, then run:
```bash
node scripts/build-medicines.mjs path/to/RxTermsYYYYMM.txt "RxTerms YYYYMM"
```
This rewrites `src/data/medicines.json`. Update the date in the Privacy page's medicine-list line to match, then run `npm test`: it checks that the brands picked by hand (`BRAND` and `NO_BRAND` in `src/lib/medicines.js`) still fit the list.

## Run with Docker

```bash
docker compose up -d --build    # build and start
docker compose down             # stop
```
The app is then served at http://localhost:8080. Your `.env.local` values are built into the image, so rebuild after changing them or the code.

## Deploy to Firebase Hosting (optional)

```bash
npm run build
npx firebase deploy --only hosting
```
This gives an HTTPS link that works on any phone and network.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server, reachable on your local network |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run the tests in watch mode |
| `npm run test:rules` | Test `firestore.rules` on the Firestore emulator (needs Java). On Windows the emulator can keep running afterwards; if the next run says port 8088 is taken, end that `java` process |

## Project structure

```
src/
  App.jsx          screen routing and the sign-in and circle session
  screens/         Welcome, Setup, Onboarding, Timeline (home), LogSeizure, QuickLog, EntryDetail, Summary, CarePlan, Emergency, Schedule, Reminders, Goals, GoalForm, Questions, Support, ResourceForm, People, Help, Privacy
  components/      shared pieces: the bottom bar and its menus, home cards, medicine and dose fields, photos, skeletons, icons
  data/            Firestore access (circles, entries, goals, questions, resources, medicine photos), on-device clips, demo circles and the medicine list
  lib/             logic, mostly pure: formatting, summary and patterns, medication schedule and changes, medicine search, label reading, care plan, caregiver schedule, handoff, reminders and Google Calendar, goals, questions for the doctor, ID-number guard, resources and support guide, exports (CSV and PDF), seizure guide, demo data; plus small React hooks
  styles.css       design tokens (light and dark) and all styles
public/            web app manifest, icon, link preview image and offline service worker
scripts/           medicine list builder, and the build step that adds the label reader's files
test/              security-rules tests (run with npm run test:rules)
firestore.rules    security rules: only circle members can read a circle or its entries
DEMO.md            5-minute demo script, pre-stage checklist and smoke test
docs/DECISIONS.md  settled technical and product decisions, and why
docs/brand-guidelines.md  voice, messaging and visual identity
.github/workflows/ unit tests, build and rules tests on every push (GitHub Actions)
```

## Privacy and security

- Only members of a circle can read the circle or its entries. Circles can't be listed or searched (see `firestore.rules`).
- Join codes are the person's first name plus 8 random characters (`MAYA-7KQ4-M2XP`). The name is only a label; the 8 random characters (about 850 billion possibilities) are what make a code impossible to guess. Codes aren't case-sensitive, and spaces or dashes are optional. Older `EVIE-` codes keep working. A code can only be looked up by its exact value, and joining is refused unless it matches the circle's current code. Joining puts you last in the list: only the first person, who started the circle, can remove people or delete it.
- Saved resources are private to the circle. The security rules only accept ordinary `http(s)` web addresses as links, and the app rebuilds every link before showing it, so a saved link can never run code.
- EVIE refuses to save text that looks like a Social Security, Medicaid, Medicare or insurance number, because everyone in the circle can read it. Names and phone numbers of case workers are fine.
- Members can edit the care plan, medication schedule, goals, questions for the doctor and resources. A logged entry is a record: it carries the author's account and the name they joined with, the rules refuse anything else, and nobody can rewrite it afterwards (only note that a clip or photo was attached). Only its author, or whoever started the circle, can delete it; its video and files are then deleted from the phone that has them.
- The rules also check every write's fields, types and sizes, so a member writing straight to the database can't store fields the app doesn't use. Whatever is inside the care plan is checked again as it's read (`src/lib/safeData.js`), so junk from one member can't crash the others' phones.
- **People** (in More) lists who's in the circle. Whoever started it can remove someone, which changes the join code in the same step; anyone can **Get a new code** from the invite sheet. **Leave this circle** takes you out for real and clears this phone's copy. Whoever started the circle can **delete it for everyone**; demo circles are deleted when the demo ends.
- Replaced join codes are deleted, since they include the person's first name. Invite links put the code after `#`, which browsers never send to the server.
- The site sends security headers (no framing by other sites, `nosniff`, a strict referrer policy, a permissions policy) and a Content-Security-Policy that stops scripts and connections EVIE doesn't use; see `firebase.json`.
- App Check (reCAPTCHA Enterprise) starts when `VITE_APPCHECK_SITE_KEY` is set, so only the real app can use the database.
- CI fails on known vulnerabilities in shipped dependencies and pins every GitHub Action to an exact commit; Dependabot proposes updates. CodeQL static analysis runs through GitHub's Default setup (repo Settings → Code security), not a workflow file: GitHub refuses to run both.
- Unit tests run with the Firebase config blanked (`vite.config.js`), so a test that forgets to mock the data layer fails locally just as it would in CI.
- The **Privacy** page (More, and the welcome screen) says what's kept, where, who sees it, and how to remove it.
- Circles created before the longer codes get a new code the first time a member opens the app. The old 4-digit code then stops working for new joins.
- Videos and photos never leave the phone they were added on, apart from profile pictures, circle icons and medicine photos, which the circle shares. Medicine labels are read on the phone.
- Google Calendar send and import happen only when tapped, use a short-lived token that isn't stored, and ask for the narrowest scopes: EVIE can write only to the calendar it creates, and only reads the calendar you pick (see `docs/DECISIONS.md`).
- The Firebase web config in `.env.local` is designed to be public; access is controlled by the security rules. For a public deployment, also restrict the API key to your domains in the Google Cloud console.

## Roadmap

- A plain-language monthly summary for the doctor
- Optional shared video storage for families who want it
- Alerts when something happens (a seizure logged, a timer passing 5 minutes, someone taking over), which needs push from a server on the paid Blaze plan
