# Reminders through Google Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let each person send medicine, follow-up and shift reminders to a calendar in their own Google account, warn when those reminders are out of date, and show a "Since you last looked" card on Home.

**Architecture:** A pure lib (`src/lib/reminders.js`) turns the circle's data and a person's choices into Google Calendar events, a fingerprint and default choices. `src/lib/googleCalendar.js` gains `sendReminders` / `removeReminders`, following `sendSchedule` (browser-only, short-lived token, calendar id remembered in localStorage). A new `Reminders` screen owns the switches and the Google steps; `TodayMeds` shows the out-of-date banner. A second pure lib (`src/lib/sinceLastLooked.js`) feeds a `SinceCard` on Home. No Firestore data or rules change.

**Tech Stack:** React 18, Vite, Vitest + Testing Library (jsdom), Google Calendar REST API v3 from the browser, Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-19-calendar-reminders-design.md`

## Global Constraints
- Never `git commit` or `git push`; no commit steps. The user commits.
- No Firestore or `firestore.rules` changes. Everything new is in localStorage on the phone or in the person's own Google account.
- Google scope: only `SEND_SCOPES` (`calendar.app.created`), already used by Send to Google Calendar. `googleAccessToken` links Google in the popup if the phone isn't linked yet, so no separate sign-in step.
- **Lock-screen privacy:** every event title is `{first name}: …` and never contains a medicine name, dose, program name, next step, note or caregiver name. Description is exactly `Opens EVIE: https://evie-1011.web.app`, plus for check events the line `This reminder comes every day, even if the dose was already logged.` First name = `personName.trim().split(/\s+/)[0]`.
- Every event: `visibility: 'private'`, `reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: N }] }`, times as floating local time with `timeZone` (reuse `floating` from `googleCalendar.js`, exported).
- Copy is verbatim from the spec. US English, sentence case, curly apostrophes, times in event titles via `timeLabel` from `reminders.js` ("8 AM", "7:30 AM"); on screen via `formatTime`.
- Brand rules: tokens only, rem sizes with text ≥ 0.875rem, 48px targets, no animation, nothing flashes.
- Dev server for browser checks: `npx vite --port 5173 --strictPort` (other ports are refused by the Firebase API key). Check `.env` exists before any build that will be deployed.
- Deploy: hosting only (no rules change), and only with the user's go-ahead.

## Review Focus
1. **No medicine names (or other detail) in any title or description.** *Task 1 test "never puts a medicine name, dose or note in an event"; Task 3 test on the request bodies.*
2. **Stale reminders are flagged.** Changing a medicine time, adding/removing a time, a follow-up date, or a picked shift's time must make the fingerprint differ; unrelated edits (a medicine's notes, a shift's note) must not. *Task 1 fingerprint tests; Task 4 banner test.*
3. **Times across midnight.** A 23:45 dose's check event starts 00:15 the next day; a shift starting 00:10 gets its alert at 23:40 the evening before (Google handles this from `minutes: 30`). *Task 1 tests.*
4. **Failure part-way through a send** leaves the new calendar remembered, so the next send deletes it, exactly like `sendSchedule`; the fingerprint is saved only after every event was created. *Task 2 test.*
5. **Since you last looked** counts only other people's entries made after the previous visit, and shows nothing on a first visit. *Task 5 tests.*

---

### Task 1: Reminder events, fingerprint and defaults (pure)

**Files:**
- Create: `src/lib/reminders.js`, `src/lib/reminders.test.js`
- Modify: `src/lib/googleCalendar.js` (imports `floating`, now defined in `reminders.js` so the two files don't import each other)

**Interfaces:**
- Produces (`src/lib/reminders.js`):
  - `firstName(personName: string) -> string`
  - `timeLabel('08:00') -> '8 AM'` (`'07:30'` → `'7:30 AM'`)
  - `shiftKey(shift) -> string` = `` `${name}|${days.join(',')}|${start}` ``
  - `defaultChoices(involvement: string | undefined, schedule: Shift[], myName: string) -> Choices` where `Choices = { meds: boolean, check: boolean, followUps: boolean, shifts: string[] }`. `care` → `{ meds: true, check: false, followUps: false, shifts: keys of shifts whose trimmed, lower-cased name equals myName's }`; anything else → all false, `shifts: []`.
  - `medicineEvents(meds, person, timeZone, today: Date, { check }) -> Event[]`: one event per distinct time across all meds, sorted; title `` `${first}: ${timeLabel(time)} medicines` ``, 15 minutes long, `RRULE:FREQ=DAILY`, popup at 0. With `check`, also one event per time at +30 minutes, title `` `${first}: was the ${timeLabel(time)} dose logged?` ``, popup at 0, crossing midnight onto the next day's date.
  - `followUpEvents(resources, person, timeZone, now) -> Event[]`: resources with `nextStep` and `nextDate >= today` (local `YYYY-MM-DD`); one-off event 09:00–09:15 on `nextDate`, title `` `${first}: follow-up due` ``, popup at 0.
  - `shiftReminderEvents(schedule, pickedKeys, person, timeZone, today) -> Event[]`: for each picked shift still in the schedule, 15 minutes from its start, weekly `BYDAY` like `shiftToEvent`, title `` `${first}: shift starts at ${timeLabel(start)}` ``, popup at 30.
  - `reminderEvents(circle, resources, choices, timeZone, now) -> Event[]`: the three above per the switches.
  - `reminderFingerprint(circle, resources, choices, now) -> string`: a stable JSON string of only what the events depend on: sorted distinct med times (if `meds`), `check`, sorted `[id, nextDate]` of included follow-ups (if `followUps`), sorted `[key, start, days]` of picked shifts still present, and the first name.

- [x] **Step 1: Failing tests.** `firstName(' Maya  Rose ')` → `'Maya'`. Two meds both at 08:00 plus one at 20:00 → two medicine events, titles "Maya: 8 AM medicines" and "Maya: 8 PM medicines", `RRULE:FREQ=DAILY`, popup minutes 0. `check: true` with a 23:45 time → a check event whose `start.dateTime` is the next day at `00:15:00`. "never puts a medicine name, dose or note in an event": with med `{ name: 'Keppra', dose: '500 mg', notes: 'with food' }`, no event's `summary` or `description` contains `Keppra`, `500` or `food`. Follow-ups: a resource dated yesterday is left out, today and later are kept, summary "Maya: follow-up due", start `T09:00:00`, and the program name and step never appear. Shifts: only picked keys, summary "Maya: shift starts at 7 AM", popup 30, `BYDAY` matches the days; a picked key no longer in the schedule is skipped. `defaultChoices('care', [{ name: 'Sam', … }, { name: 'Mom', … }], ' sam ')` picks Sam's shift only; `defaultChoices('family', …)` is all off. Fingerprint: changes when a med time changes, a time is added, `check` flips, a follow-up date changes, a picked shift's start changes; stays the same when a med's `notes` or `dose` change or a shift's `note` changes.
- [x] **Step 2: Run** `npx vitest run src/lib/reminders.test.js` → FAIL (module missing).
- [x] **Step 3: Implement.** Reuse `floating` and the `BYDAY` approach from `shiftToEvent` (first matching day from today for weekly rules; today for daily rules).
- [x] **Step 4: Run** → PASS, and `src/lib/googleCalendar.test.js` stays green.

### Task 2: Send, remove, and remembering what was sent

**Files:**
- Modify: `src/lib/googleCalendar.js`, `src/lib/googleCalendar.test.js`

**Interfaces:**
- Consumes: Task 1 `reminderEvents`, `reminderFingerprint`, `firstName`.
- Produces:
  - `sendReminders(token, circle, resources, choices, now = Date.now()) -> Promise<number>`: deletes this phone's previous reminders calendar for the circle (404/410 fine), creates `` `EVIE – ${firstName} reminders` `` in the browser's time zone, remembers its id at once, posts every event, then saves `{ calendarId, fingerprint, choices }` under `evie.reminders.${circle.id}`. Returns the event count.
  - `removeReminders(token, circleId) -> Promise<void>`: deletes the remembered calendar (404/410 fine) and clears the key.
  - `savedReminders(circleId) -> { calendarId, fingerprint, choices } | null`
  - `remindersStale(circle, resources, now = Date.now()) -> boolean`: true when something was sent and the fingerprint of the current data with the saved choices differs from the saved one.

- [x] **Step 1: Failing tests** (mocked `fetch`, like the existing `sendSchedule` tests): creates the calendar with the reminders title, posts N events, returns N, saves the fingerprint; a second send deletes the first calendar; "a failure part-way leaves the new calendar remembered" (the third event POST fails → `savedReminders` has the `calendarId` but no `fingerprint`, the screen treats that as not sent, and the next send deletes that calendar first); `removeReminders` deletes and clears; `remindersStale` is false before any send, false right after, true after a med time change.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

### Task 3: The Reminders screen and where it's reached

**Files:**
- Create: `src/screens/Reminders.jsx`, `src/screens/Reminders.test.jsx`
- Modify: `src/App.jsx` (route `reminders`, add it to the `atHome` exclusion list, pass `circle`, `resources`, `member`, `me`), `src/components/AppNav.jsx` (More row "Reminders" under "Caregiver schedule"), `src/screens/Schedule.jsx` (a line under the Google Calendar buttons: "Want alerts before shifts or doses? Set up reminders" opening Reminders), `src/screens/Help.jsx` (a "Reminders" section with one line and a button to open it), `src/styles.css`

**Interfaces:**
- Consumes: Task 1 `defaultChoices`, `shiftKey`, `reminderEvents` (for the count preview); Task 2 `sendReminders`, `removeReminders`, `savedReminders`, `remindersStale`; `googleAccessToken`, `SEND_SCOPES`, `calendarErrorMessage`.
- Produces: `<Reminders circle resources me involvement onBack onOpenSchedule />`.

Screen, top to bottom (copy from the spec):
1. Back; `<h1>Reminders</h1>`; "EVIE adds reminders to a calendar in your own Google account. Your phone's Google Calendar notifies you."
2. If `remindersStale`: a callout "Your reminders are out of date" with **Update** (sends with the saved choices).
3. Switches (each a labelled checkbox row, 48px): **Medicine times** with help "An alert at each time in the medication schedule." (disabled with "No medication schedule yet" when `circle.meds` is empty); under it **Also check 30 minutes later** with help "A second alert asking if the dose was logged. It comes every day, even when it was." (only enabled when Medicine times is on); **Support follow-ups** with help "An alert at 9 AM on the day a next step is due."; **Shifts** with help "An alert 30 minutes before the shifts you pick." followed by one checkbox per shift ("Sam · Mon–Fri · 7 AM"), or "No shifts in the schedule yet" with a link to the Schedule.
4. Initial choices: `savedReminders(circle.id)?.choices ?? defaultChoices(involvement, circle.schedule, me.name)`.
5. **Send reminders** (or **Update reminders** once sent), disabled when nothing is chosen; busy text "Sending…". On success: "Added N reminders to Google Calendar." and **Open Google Calendar** (`https://calendar.google.com/`, new tab).
6. Once sent: **Remove reminders** ("Removing…"), then "Reminders removed."
7. Small print: "On iPhone, add your Google account in Settings → Calendar, or install Google Calendar, to get the alerts." and "Reminders are a copy. If the medication schedule, follow-ups or shifts change, EVIE tells you here and on Home so you can update them."
8. Errors in an `.error` line via `calendarErrorMessage(err, 'send')`.

- [x] **Step 1: Failing tests:** defaults for a caregiver (Medicine times and their own shift ticked) and for family (nothing ticked, Send disabled); the check switch is disabled until Medicine times is on; Send calls `googleAccessToken(SEND_SCOPES)` then `sendReminders` with the chosen choices and shows "Added 3 reminders to Google Calendar."; a cancelled popup (`null` token) does nothing; a 403 shows "Google didn't allow access to Calendar."; with saved reminders the button reads "Update reminders" and Remove is shown; stale data shows "Your reminders are out of date". More shows a "Reminders" row that opens the screen; Schedule's line opens it; Help lists it.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

### Task 4: Out-of-date banner on Today's medications

**Files:**
- Modify: `src/components/TodayMeds.jsx`, `src/components/TodayMeds.test.jsx`, `src/screens/Timeline.jsx` (pass `resources` and `onReminders`), `src/App.jsx`

**Interfaces:**
- Consumes: Task 2 `remindersStale`.
- Produces: `TodayMeds` props `resources = []`, `onReminders`. When `remindersStale(circle, resources)`, the card shows a row "Your reminders are out of date" with an **Update** link-button that calls `onReminders()` (opens the Reminders screen, where the Google popup happens on a tap).

- [x] **Step 1: Failing tests:** no row before anything was sent; no row right after a send; the row appears after a med time changes, and Update calls `onReminders`.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement** (reuse `.card-sub` and `.link-btn`; no new colors). **Step 4: Run** → PASS.

### Task 5: Since you last looked

**Files:**
- Create: `src/lib/sinceLastLooked.js`, `src/lib/sinceLastLooked.test.js`, `src/components/SinceCard.jsx`, `src/components/SinceCard.test.jsx`
- Modify: `src/screens/Timeline.jsx` (card at the top of the bento, before the welcome card and checklist), `src/App.jsx` (read the previous visit time once per circle open, then save now), `src/styles.css`

**Interfaces:**
- Produces (`src/lib/sinceLastLooked.js`):
  - `takeLastSeen(circleId, now = Date.now()) -> number | null`: returns the stored time for `evie.lastSeen.${circleId}` (null on a first visit) and stores `now`.
  - `sinceLastLooked(entries, resources, since, myUid, now) -> Line[] | null`: null when `since` is null or nothing is new. Lines, in this order, only from entries with `createdBy !== myUid` and `occurredAt > since`:
    - `{ type: 'seizure', text }`: "1 seizure, at 3:40 PM, logged by Sam" / "2 seizures, the last at 3:40 PM, logged by Sam" (time via `whenShort`-style day label when not today).
    - `{ type: 'med', text }`: "1 dose marked missed" / "2 doses marked missed".
    - `{ type: 'handoff', text }`: the latest only, "Sam took over at 7 AM".
    - `{ type: 'followUp', text }`: follow-ups whose `nextDate` is after the day of `since` and on or before today: "1 follow-up came due" / "2 follow-ups came due".
- Produces: `<SinceCard lines onFilter(type) onSupport onDone />`: a `summary-card feature` titled "Since you last looked" (`role="heading" aria-level="2"` like the welcome card), one row per line; seizure and med rows are buttons calling `onFilter(type)`, the follow-up row calls `onSupport`, the handoff row is plain text; **Got it** calls `onDone`, which hides it until the next visit.

- [x] **Step 1: Failing tests:** first visit → null; my own entries are ignored; entries before `since` are ignored; the counts and wording above; follow-ups that were already due before `since` aren't counted again; `takeLastSeen` returns the previous value and stores the new one. Card: renders the lines, tapping Seizures calls `onFilter('seizure')`, Got it calls `onDone`; Home shows it above the welcome card and not while `loading`.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

### Task 6: Privacy, decision log, README, DEMO

**Files:**
- Modify: `src/screens/Privacy.jsx`, `src/screens/Privacy.test.jsx`, `docs/DECISIONS.md`, `README.md`, `DEMO.md`

- [x] **Step 1: Failing test:** Privacy contains "Send reminders adds medicine times, follow-up dates and shift times to a calendar in your own Google account".
- [x] **Step 2: Implement.** Privacy line from the spec section 5, next to the existing Send to Google Calendar line. DECISIONS: new entry **"Reminders through Google Calendar; push alerts wait for Blaze (project E)." Revisitable when a paid plan is acceptable. 2026-12-19**, with Why (no server; Spark plan; each person's own calendar notifies them), Alternatives (Blaze + Cloud Functions push; in-app notifications while open), Tradeoffs (reminders are a copy and need updating; the check alert always fires; nothing reacts to events until E). Update the "No push notifications for now" entry to point to it. README: a **Reminders** bullet and the setup note; remove "Medication reminders" from the future list. DEMO: a checklist line for Reminders and one for Since you last looked.
- [x] **Step 3: Run** the Privacy test → PASS.

### Task 7: Verify, browser check, deploy

- [x] `npx vitest run --maxWorkers=4 && npm run build && npm audit --omit=dev --audit-level=moderate` → all green, 0 vulnerabilities. (`npm run test:rules` too, to confirm nothing changed; it needs Java 21.)
- [x] Playwright on `localhost:5173`: start a demo (it has a medication schedule, shifts and a resource), open More → Reminders, check the defaults, the switches and the shift list at 390px light and 320px dark, no sideways overflow. The Google popup can't be automated: with `sendReminders` reached via a stubbed `fetch`, check the request bodies contain no medicine names and the success message shows; then change a medicine time in the care plan and check both out-of-date banners. Since you last looked: in a second browser that joined the demo, log a seizure; reopen the first and check the card's line and that tapping it filters the timeline. End every demo in `finally`.
- [ ] Manual check by the user with a real Google account: send, see "EVIE – Maya reminders" and its events in Google Calendar with alerts, update, remove.
- [x] Final whole-change review (fresh reviewer), one fix pass.
- [ ] Deploy with the user's go-ahead: `npx firebase deploy --only hosting --project evie-1011`.

### Follow-up after review: when an entry was logged (2026-12-19, asked for by the user)

The final review found that Since you last looked missed doses marked missed after their time (they're dated at the dose time) and late-logged seizures. Fix: `addEntry` and `addEntriesBatch` stamp `createdAt` (a Timestamp from the phone's clock); `firestore.rules` accepts `createdAt` as an optional timestamp, not compared with `request.time`; `sinceLastLooked` goes by `createdAt ?? occurredAt`. This changes the rules, which the spec had ruled out; the user approved it.

- [x] Tests: rules ("keeps when it was logged…"), `src/data/entries.test.js`, `sinceLastLooked` ("goes by when an entry was logged…").
- [ ] Deploy **rules first**, then hosting. A hosting deploy before the rules would have every new log refused.
