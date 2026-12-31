# EVIE: project brief (context for an AI assistant)

Use this as background when helping with EVIE. It describes the project as of **2026-12-30**. If this brief and the code disagree, trust the code and say so.

## 1. What EVIE is

EVIE is a shared care timeline for families caring for someone with **epilepsy and autism**, often a person who can't report symptoms themselves. Parents, siblings, paid caregivers and relatives join one private "care circle" with a code. Together they log seizures, medications, sleep and behavior, coordinate who is caring and when, and produce a summary a neurologist can read.

- **Author:** Remy Jacob (student). It's built for the **Nexus Technology Cup**, and inspired by caring for their sister.
- **Pitch:** "Epsy helps a person track their epilepsy. EVIE helps a family care for someone who can't track it themselves: from the seizure, to the doctor, to finding support."
- **Differentiator vs. Epsy** (a leading epilepsy app): EVIE is built for *caregivers*. It has shared doses, handoffs between caregivers, autism behavior logs, an emergency card, and a guide to support services.
- **Repo:** https://github.com/Rem0403/EVIE
- **Live site:** https://evie-1011.web.app (Firebase project `evie-1011`). Add `?demo=1` to get a "Load demo week" button.

## 2. Tech stack

| Part | Choice |
|---|---|
| Frontend | React 18 + Vite, plain CSS (tokens in `src/styles.css`, light and dark), mobile-first, max width about 480px |
| Backend | Firebase: anonymous Auth (optional Google sign-in, linked to the same uid) + Cloud Firestore with offline cache. Free Spark plan. No server of its own |
| Media | Clips and log photos stored only on the recording phone (IndexedDB); profile, circle icon and medicine photos shared with the circle as small JPEGs |
| PDF | jsPDF, lazy-loaded when **PDF** is tapped |
| Label reading | Tesseract (tesseract.js), a small neural network that runs on the phone, loaded only when a label is scanned or photographed |
| Offline / install | Hand-written service worker (`public/sw.js`) + web manifest |
| Tests | Vitest + Testing Library (1,008 tests); Firestore rules tests on the emulator (71 tests, `npm run test:rules`, needs Java) |
| CI | GitHub Actions (`.github/workflows/ci.yml`): unit tests, build and rules tests on every push |
| Hosting | Firebase Hosting (free). Docker + nginx is kept for local use and as a demo backup |

Commands: `npm run dev`, `npm test`, `npm run test:rules`, `npm run build`, `npx firebase deploy --only firestore:rules,hosting`.

## 3. Features (all built and tested)

**During a seizure**
- One-tap timer that survives a reload, and keeps the screen awake.
- At **5 minutes**: the timer turns red, the phone vibrates (Android only), and it says "Follow their seizure plan. If you don't have one, call emergency services now."
- Optional (More): a badge and a lock screen notification while the timer runs and EVIE is closed. It says when it started, but can't tick or alert.
- An **Emergency info** sheet opens over the timer without stopping it.
- After Stop, **4 guided steps**: seizure type (large cards with plain-language summaries, plus an **i** guide adapted from Wikipedia's Epilepsy article), rescue medication yes/no, triggers, and "how are they now" (notes, clip, "happened during sleep"). Save is always visible.

**Daily care, shared**
- **Care plan** ("About {name}"): seizure plan, allergies, emergency contacts, diagnoses, communication, what helps and what to avoid, daily routine, and daily medications (dose, times, purpose, notes).
- **Emergency info:** Call 911, seizure plan, contacts with tap-to-call, allergies, diagnoses, meds. Opens from the timeline, is printable, and works offline.
- **Today's meds:** Given/Missed for each scheduled dose, showing who gave it and when. A dose logged any other way within 3 hours also counts, which prevents double doses.
- **Handoff:** a banner showing who is with the person and until when. "Take over" summarizes what happened since the last handoff.
- **Caregiver schedule:** a month calendar of weekly repeating shifts, including overnight ones. The banner shows who is scheduled now.
- **Quick logs:** medication, side effects, sleep, notes (with a photo), goal practice, and autism **behavior logs**: meltdown, shutdown, self-injury, anxious, good day, with what happened before, what helped, length and intensity.
- **Label reading:** hold a medicine's label up to the camera (or add a photo of it) and the phone reads its name and strength; a person confirms them, then slides, taps or types how much. Nothing the camera sees is saved or sent.
- **Goals** (More → Goals): what they're working on (speech, social, daily living…), kept apart from notes. Typed in and tracked on one page: one tap logs a try as on their own / with help / not yet, with Undo; the last 2 weeks show as dots, and the summary lists practice per goal.
- **Medication changes:** saving the care plan with a new dose, time or medicine asks *Real change* or *Just a correction*. A real one goes on the timeline and is marked on the summary's seizure chart, beside the side effects logged. Never says what caused them.
- **Questions for the doctor** (Care summary, or More): anyone adds one, the open ones print at the top of the summary PDF with lines to write on, and **Asked** moves one to a folded list with what the doctor said.
- **Guided start:** names → who helps care (contacts with phones) → daily medications, each skippable; then the invite code. The **i** at the top right of Home offers a short tour.
- A live, shared timeline: the last 30 days first, with Show older entries (up to two years).

**Doctor summary** (7, 30 or 90 days)
- One seizure card: count, seizure-free days, the previous period, a chart, average and longest, rescue uses, seizures of 5 minutes or more, clusters, during sleep.
- One line each for type, triggers, doses given, behavior and goals, and a card for medication changes and side effects, only when logged; then a day-by-day list and the seizure list, folded away. The PDF spells everything out.
- **Seizure patterns**: poor sleep, missed dose, time of day, and **meltdown/shutdown/self-injury/anxious in the 24h before or after seizures**. They state what was logged, never causes.
- **PDF**, **CSV** and **Print**.

**Getting in and out** (from reviewer feedback, 2026-09-30)
- **Invite** button on home (and in More): the code with Copy code and Share invite link. Codes look like `MAYA-7KQ4-M2XP` (first name + 8 random characters; older `EVIE-` codes still work). Links look like `/#join=MAYA-7KQ4-M2XP` (older `?join=` links still work) and open the join form filled in. **Get a new code** in the invite sheet if it went to the wrong person.
- **Try a demo with sample data** on the welcome screen: a throwaway circle for one of ten made-up people (`demoPeople.js`), a different one each time; End demo deletes it. **Load demo week** (`?demo=1`) is always Maya.
- **Continue with Google** / **Save with Google**: optional, linked to the anonymous account so the uid never changes; restores the circle on a new phone.
- **Exit EVIE** in More: flushes pending writes, then a closing screen.

**Support** (from parent interviews)
- A shared list of the family's programs and groups: status, contacts, a dated next step, notes. Follow-ups that are due show on the timeline.
- A **Start here** guide by stage (just diagnosed, school years, turning 18, friends and support). Every claim was checked against official sources (federal law, medicaid.gov, KFF, SSA rules, the Parent Center Hub, 211, and others). Each item can be saved to the family's list.

## 4. Code layout

```
src/App.jsx        sign-in, circle session, live subscriptions, screen switching (no router)
src/screens/       Welcome, Setup, Timeline (home), LogSeizure, QuickLog, EntryDetail, Summary, CarePlan,
                   Emergency, Schedule, Reminders, Goals, GoalForm, Questions, Support, ResourceForm, People, Help,
                   Privacy
src/components/    the bar and menus (AppNav, BottomBar), home cards (TodayMeds, Handoff, FollowUps,
                   SinceCard, ActivityCalendar), medicine fields (MedicinePicker, LabelCheck, SlideBar),
                   photos, skeletons, Icon and more
src/data/          Firestore access: circles, entries, goals, questions, resources, medPhotos, clips, demo; and the
                   medicine list (medicines.json)
src/lib/           logic, mostly pure and tested: format (option lists and labels), summary (stats and
                   patterns), meds, medChanges, medicines, labelReader and ocr, careplan, schedule, handoff, reminders,
                   googleCalendar, goals, questions, resources, supportGuide, seizureInfo, privacy, codes, export (CSV
                   and PDF), demoWeek, demoPeople, demoBuild, timerNotice, navTab; plus small React hooks (use*)
scripts/           build-medicines (refreshes the medicine list), ocr-assets (serves the label reader's files)
firestore.rules    the authorization boundary
test/              rules tests (emulator)
docs/              DECISIONS.md, brand-guidelines.md, specs in docs/superpowers/specs/, this brief
DEMO.md            5-minute stage script, checklist, smoke test
```

## 5. Data model (Firestore)

- `circles/{id}`:
  - `name`, `personName`, `joinCode`, `memberIds[]`, `createdAt`, `icon`, `iconColor` (a named soft color or `#rrggbb`), `iconPhoto`
  - `profile{diagnoses[], diagnosisOther, communication, helps, avoid, allergies, rescuePlan, routine, contacts[{name, role, doctorType, phone}], behaviorKind[], behaviorBefore[], behaviorHelped[], sideEffects[], seizureAfter[]}` (the last five are the family's own choices)
  - `meds[{name, dose, times['HH:MM'], purpose, notes, photoId}]`
  - `schedule[{name, days[0-6], start, end, note}]`
  - `documents[]`: the name, type and size of each file, and whose phone has it
- `circles/{id}/members/{uid}`: `displayName`, `joinCode` (proves the code when joining), `joinedAt`, `photo`, `involvement` (care, family, other), `involvementNote`.
- `circles/{id}/medPhotos/{id}`: `photo` (a small JPEG), `createdBy`. Never edited; a new photo is a new record.
- `circles/{id}/entries/{id}`:
  - Common fields: `type` (seizure, med, medchange, sideeffect, sleep, behavior, goal, note, handoff), `occurredAt`, `createdAt` (when it was logged), `createdBy`, `createdByName`, `note`.
  - Plus fields for each type, such as `durationSec`, `seizureType`, `triggers[]`, `rescueMedGiven`, `duringSleep`, `after[]`, `status`, `slot`, `before[]`, `helped[]`, `until`. A `medchange` has `medName`, `change` (started, stopped, changed), `from` and `to`, and is saved in the same write as the care plan. A `sideeffect` has `effects[]`, and `medName` and `intensity` if given.
- `circles/{id}/goals/{id}`: `title`, `area`, `status` (active, paused, met), `details`, `workingWith`, `createdAt`, `createdBy`… Goal entries carry `goalId`, `goalTitle`, `result` (own, help, not_yet).
- `circles/{id}/questions/{id}`: `text` (up to 300 characters), `answer` (up to 2,000), `status` (open, asked), `askedAt`, `createdAt`, `createdBy`, `createdByName`, `updatedAt`, `updatedByName`.
- `circles/{id}/resources/{id}`: `name`, `category`, `status`, `phone`, `url`, `email`, `nextStep`, `nextDate` (YYYY-MM-DD), `note`, `createdBy`…
- `joinCodes/{NAME-XXXX-XXXX}`: `{circleId}`. Can be fetched by exact value but never listed.

## 6. Security model

- Anonymous sign-in, optionally linked to Google (same uid), plus a join code: the person's first name and 8 random characters (about 850 billion possibilities; the name adds no security).
- Only members can read a circle. Circles can't be listed.
- Joining must prove the circle's current code. Whoever started the circle can remove people (the code changes at the same time); anyone can leave, which clears their phone.
- `createdBy` must equal the signed-in user, and the name on an entry must be the one they joined with. Logged entries can't be rewritten (only clip or photo status). The author or whoever started the circle can delete one, which also deletes its video and files from the phone that has them.
- Every write is checked for allowed fields, types and sizes. Links must be `http(s)`.
- Security headers are sent; the CSP is report-only for now. App Check starts once `VITE_APPCHECK_SITE_KEY` is set.
- **No ID numbers:** `src/lib/privacy.js` refuses text that looks like a Social Security, Medicaid, Medicare or insurance number. There are no passwords, so anyone in the circle can read everything.

## 7. Standing rules for any work on EVIE

1. **Never deploy, push, merge or create branches without Remy's explicit instruction.** Rules and app deploy together.
2. **Verify in the code before claiming something is done.** Run `npm test` and `npm run build`, plus `npm run test:rules` for any rules change. Report failures honestly.
3. **Firestore rules are the security boundary.** Never rely on hiding things in the UI.
4. **Keep docs in sync:** README, DEMO.md, `docs/DECISIONS.md`, and the specs.
5. **Don't store ID numbers** (Social Security, Medicaid). Names and phone numbers of case workers are fine.
6. **The caregiver schedule is not a timesheet.** Medicaid-paid personal care must be recorded in the state's EVV system (42 U.S.C. § 1396b(l)). Never add hours or pay tracking.
7. **Medical and program content must only state what cited sources say.** It carries disclaimers. Patterns describe what was logged, not causes. SUDEP stays out of the UI, and no new seizure types go in without a clinician's review.
8. **UI follows Yoo et al. 2020** (usability study of an epilepsy app): main tasks one tap from home, guided detailed entry, calm visuals. The look is the softened color-block style in `docs/brand-guidelines.md`.
9. **Keep the stack:** plain CSS (no Tailwind or shadcn migration), no router or state library, and no new dependency when a few lines will do.
10. **Settled decisions** are in `docs/DECISIONS.md`: Firebase over Supabase or Railway, anonymous sign-in, media kept on the device, a 30-day loading window that widens on demand, and more. Don't reopen them without new evidence.

## 8. Current status and open items

- **Built:** everything in section 3, with tests passing. `git status` and `git log` show what's committed; the bottom of **More** shows which build a phone is running.
- **To check on a real iPhone:** the seizure timer's lock screen notification and badge.
- **Not done:**
  - alerts when something happens, such as a seizure being logged (needs push from a server, on the paid Blaze plan)
  - enforcing the Content-Security-Policy, which is still report-only
  - ESLint
  - a clinician's review of the made-up demo people's medicines and doses
- **Research to do:** interview 5–10 more families. So far two sources, a parent and Remy's dad, pointed to services, emergency info and scheduling.
