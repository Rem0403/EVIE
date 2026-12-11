# Schedule Readability and Google Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Schedule screen readable at a glance (On now, then the week starting today), and let a person send shifts to Google Calendar or import them from it.

**Architecture:**
- Pure mapping functions and thin `fetch` wrappers for Google's Calendar REST API go in a new `src/lib/googleCalendar.js`.
- A short-lived access token comes from the existing Firebase Auth Google popup, with extra scopes added (`src/firebase.js`). It's held in memory only.
- `src/screens/Schedule.jsx` gets the new read view and the Send and Import flows. No server, no new dependency.

**Tech Stack:** React 18, Vite 8, Vitest 5 + Testing Library (jsdom), Firebase Auth 12, Google Calendar API v3 (REST).

**Spec:** `docs/superpowers/specs/2026-12-10-schedule-readability-google-calendar-design.md`

## Global Constraints

- **No new npm dependencies, and no server code.** Calls go from the browser to `https://www.googleapis.com/calendar/v3`.
- **Scopes, verbatim:**
  - Send: `https://www.googleapis.com/auth/calendar.app.created`
  - Import: `https://www.googleapis.com/auth/calendar.calendarlist.readonly` and `https://www.googleapis.com/auth/calendar.events.readonly`
- **The access token is never written to Firestore, localStorage, or `console`.**
- **The `circle.schedule` shape stays unchanged:** `[{ name, days: [0-6, Sunday = 0], start: 'HH:MM', end: 'HH:MM', note }]`. All saves go through `cleanSchedule`.
- **Sent events:** `visibility: 'private'`, no attendees, `reminders: { useDefault: false }`.
- **Calendar title:** `EVIE – <personName> care shifts`. Uses an en dash.
- **localStorage key for the remembered calendar:** `evie.gcal.<circleId>`.
- **Copy, verbatim:**
  - "No one scheduled right now."
  - "No one scheduled"
  - "Send to Google Calendar"
  - "Send again after changing the schedule."
  - "Sent N shifts to Google Calendar." (singular "1 shift")
  - "Import from Google Calendar"
  - "No timed events in the next 7 days."
  - "Sending needs an internet connection." / "Importing needs an internet connection."
  - "Google didn't allow access to Calendar."
  - "Couldn't send to Google Calendar. Try again." / "Couldn't import from Google Calendar. Try again."
  - "Use the Google account you signed in to EVIE with."
- **Run tests from `D:\evie`, with a capital D.** From lowercase `d:\evie` every suite fails with "failed to find the current suite".
- **Never `git push`.** Commits are local only.

## Review Focus

1. **The token expires mid-send (HTTP 401 on an insert):** a partial calendar is left behind, its id is still remembered, and the next send replaces it. *Test in Task 3.*
2. **The person deleted EVIE's calendar in Google:** the remembered id returns 404 or 410, and the send carries on. *Test in Task 3.*
3. **The browser blocks the popup (`auth/popup-blocked`):** the person sees a message, not a silent failure. *Test in Task 4.*
4. **An imported event crosses midnight (10 PM–7 AM):** it becomes an overnight shift (`end <= start`) on the start day, and merges like any other. *Test in Task 2.*
5. **A week that crosses a daylight-saving change:** sent events use a floating local `dateTime` plus `timeZone`, so Google keeps 8:00 AM as 8:00 AM. *Test in Task 2:* no offset in the date-time string.

---

### Task 1: Readable schedule view

**Files:**
- Modify: `src/lib/schedule.js` (`weekRows`)
- Modify: `src/screens/Schedule.jsx` (the read view only; the editor is unchanged)
- Modify: `src/styles.css` (replace `.week-row` / `.week-shift` near line 580; add to the `@media (min-width: 760px)` block near line 439)
- Test: `src/lib/schedule.test.js`, `src/screens/Schedule.test.jsx`

**Interfaces:**
- Produces:
  - `weekRows(schedule = [], startDay = 1) -> [{ day, label, shifts }]`: seven rows starting at `startDay`.
  - `Schedule` gains an optional prop `now = Date.now()`, used for tests.

- [ ] **Step 1: Write the failing tests**

In `schedule.test.js`:
```js
it('weekRows can start on any day', () => {
  expect(weekRows([lee], 3).map((r) => r.label)).toEqual(['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue']);
  expect(weekRows([lee]).map((r) => r.label)[0]).toBe('Mon');
});
```
In `Schedule.test.jsx`:
- In 'shows the week and saves edits', render with `now={new Date(2026, 8, 29, 10).getTime()}` (Tuesday, so nobody is in the On now card). Replace the assertion `getAllByText(/Ms. Lee · 3:00 PM–7:00 PM · Pickup/)` with `getAllByText('Ms. Lee')` having length 2. The rest of the test is unchanged.
- Add these tests (`mon4pm = new Date(2026, 8, 28, 16).getTime()`, a Monday):
```js
it('puts who is on now at the top', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={mon4pm} />);
  expect(screen.getByText('Ms. Lee, until 7:00 PM')).toBeTruthy();
});
it('says when no one is on', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={new Date(2026, 8, 29, 10).getTime()} />); // Tuesday
  expect(screen.getByText('No one scheduled right now.')).toBeTruthy();
});
it('starts the week today and marks empty days', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={mon4pm} />);
  const days = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(days[0]).toBe('Today · Monday');
  expect(days[1]).toBe('Tuesday');
  expect(screen.getAllByText('No one scheduled')).toHaveLength(5);
});
```
The existing `beforeEach` uses no fake timers, which is why `now` is passed explicitly. With nobody on now but someone due later today, show "Next: Name, 3:00–7:00 PM".

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run src/lib/schedule.test.js src/screens/Schedule.test.jsx`
Expected: the new tests FAIL, because `weekRows` ignores its second argument and the new text is missing.

- [ ] **Step 3: Implement**
  - **`weekRows`:** rotate `WEEKDAYS` so it starts at the entry whose day equals `startDay`.
  - **Read view:**
    - An On now `section.card` above the days, with `aria-label="On now"` and a visible "On now" label as a styled `span`, not a heading. The day cards must be the only `h2`s, because the test counts them. One line per `onNow(schedule, now)` entry, as `${shift.name}, until ${time}`. If `nextToday` finds someone, a line `Next: ${name}, ${span}`. If both are empty, "No one scheduled right now."
    - Then one `div.day-card` per `weekRows(schedule, new Date(now).getDay())` row, with an `h2` of the full weekday name (`'Today · '` prefixed on the first card, which also gets class `today`).
    - Each shift is a `div.shift-row`: `<strong>` with `span(s)`, then the name, then the note in `span.muted` when present.
    - An empty day shows `<p class="muted">No one scheduled</p>`.
  - **Weekday and time formatting:** use `toLocaleDateString(undefined, { weekday: 'long' })` for full names. For `until` times, reuse the formatter already used by `Handoff` (grep for it in `src/lib/format.js` or `meds.js`; don't add a new one).
  - **CSS:** `.day-card` is a card with an `h2` at 1.05rem. `.day-card.today` gets the accent border (`var(--accent)` or the token used by the highlighted cards; check `styles.css`). `.shift-row` is a grid of `9.5em 1fr`, with at least 44px between rows. At 760px+, the day list becomes `grid-template-columns: repeat(2, minmax(0, 1fr))`.

- [ ] **Step 4: Run the tests and check they pass**

Run: `npx vitest run src/lib/schedule.test.js src/screens/Schedule.test.jsx`
Expected: PASS, all tests.

- [ ] **Step 5: Commit**
```bash
git add src/lib/schedule.js src/lib/schedule.test.js src/screens/Schedule.jsx src/screens/Schedule.test.jsx src/styles.css
git commit -m "Make the schedule readable: on now first, week from today"
```

### Task 2: Pure mapping between shifts and Google events

**Files:**
- Create: `src/lib/googleCalendar.js`
- Test: `src/lib/googleCalendar.test.js`

**Interfaces:**
- Produces:
  - `SEND_SCOPES: string[]`, `IMPORT_SCOPES: string[]`: the scopes from Global Constraints.
  - `shiftToEvent(shift, timeZone: string, today: Date) -> { summary, description, start: { dateTime, timeZone }, end: { dateTime, timeZone }, recurrence: [string], visibility: 'private', reminders: { useDefault: false } }`
  - `eventsToShifts(events: GoogleEvent[]) -> shift[]`, where `GoogleEvent` is Google's resource (`summary`, `status`, `start.dateTime | start.date`, `end.dateTime | end.date`).

- [ ] **Step 1: Write the failing tests**
```js
// Dec 14 2026 is a Monday.
const lee = { name: 'Ms. Lee', days: [1, 3, 5], start: '08:00', end: '15:00', note: 'Pickup' };
const night = { name: 'Grandma', days: [0], start: '22:00', end: '07:00', note: '' };
const local = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const ev = (summary, d, h1, d2, h2, extra = {}) => ({ summary, status: 'confirmed', start: { dateTime: local(d, h1) }, end: { dateTime: local(d2, h2) }, ...extra });

describe('shiftToEvent', () => {
  it('repeats weekly on the shift days, private and silent', () => {
    const e = shiftToEvent(lee, 'America/Chicago', new Date(2026, 11, 14));
    expect(e.recurrence).toEqual(['RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR']);
    expect(e).toMatchObject({ summary: 'Ms. Lee', description: 'Pickup', visibility: 'private', reminders: { useDefault: false } });
    expect(e.start).toEqual({ dateTime: '2026-12-14T08:00:00', timeZone: 'America/Chicago' }); // floating time, no offset
    expect(e.end.dateTime).toBe('2026-12-14T15:00:00');
  });
  it('starts on the first shift day on or after today', () => {
    expect(shiftToEvent(lee, 'UTC', new Date(2026, 11, 15)).start.dateTime).toBe('2026-12-16T08:00:00'); // Tue -> Wed
  });
  it('ends an overnight shift the next day', () => {
    const e = shiftToEvent(night, 'UTC', new Date(2026, 11, 14));
    expect(e.start.dateTime).toBe('2026-12-20T22:00:00');
    expect(e.end.dateTime).toBe('2026-12-21T07:00:00');
  });
});

describe('eventsToShifts', () => {
  it('merges same title and times across days', () => {
    expect(eventsToShifts([ev('Ms. Lee', 14, 8, 14, 15), ev('Ms. Lee', 16, 8, 16, 15)]))
      .toEqual([{ name: 'Ms. Lee', days: [1, 3], start: '08:00', end: '15:00', note: '' }]);
  });
  it('keeps an overnight event as an overnight shift', () => {
    expect(eventsToShifts([ev('Grandma', 20, 22, 21, 7)])).toEqual([{ name: 'Grandma', days: [0], start: '22:00', end: '07:00', note: '' }]);
  });
  it('skips all-day, cancelled and over-24h events', () => {
    expect(eventsToShifts([
      { summary: 'Holiday', status: 'confirmed', start: { date: '2026-12-14' }, end: { date: '2026-12-15' } },
      ev('Gone', 14, 8, 14, 9, { status: 'cancelled' }),
      ev('Trip', 14, 8, 16, 8),
    ])).toEqual([]);
  });
  it('trims titles to 60 characters and never imports descriptions', () => {
    const [s] = eventsToShifts([ev(`  ${'x'.repeat(70)}  `, 14, 8, 14, 9, { description: 'secret' })]);
    expect(s.name).toHaveLength(60);
    expect(s.note).toBe('');
  });
});
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run src/lib/googleCalendar.test.js`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement both functions in `src/lib/googleCalendar.js`**
  - **BYDAY codes:** `['SU','MO','TU','WE','TH','FR','SA'][day]`, in the order of `shift.days`.
  - **The first date:** the smallest offset 0–6 from `today.getDay()` that is in `days`. Format date-times as local `YYYY-MM-DDTHH:MM:00`, with no `Z`.
  - **The merge key** is `name|start|end`. Keep the first-seen order, and sort `days` ascending.
  - **Event title:** `(summary || 'Untitled').trim().slice(0, 60)`. Skip an event with an empty title after trimming.

- [ ] **Step 4: Run the tests and check they pass**

Run: `npx vitest run src/lib/googleCalendar.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/lib/googleCalendar.js src/lib/googleCalendar.test.js
git commit -m "Map schedule shifts to and from Google Calendar events"
```

### Task 3: Google Calendar API calls

**Files:**
- Modify: `src/lib/googleCalendar.js`
- Test: `src/lib/googleCalendar.test.js`

**Interfaces:**
- Consumes: `shiftToEvent` (Task 2).
- Produces:
  - `sendSchedule(token: string, circle: { id, personName, schedule }) -> Promise<number>`: the number of events inserted.
  - `listCalendars(token) -> Promise<[{ id, summary, primary: boolean }]>`: primary first.
  - `listWeekEvents(token, calendarId, now = Date.now()) -> Promise<GoogleEvent[]>`.
  - Errors are thrown as `Error` with a numeric `.status`. Network failures have `status: 0`.
  - `calendarErrorMessage(err, action: 'send' | 'import') -> string`, using the Global Constraints copy:
    - `!navigator.onLine` or `status 0`: the internet message.
    - 401 or 403: the access message.
    - `err.code === 'auth/user-mismatch'`: the account message.
    - `err.code === 'auth/popup-blocked'`: "Your browser blocked the Google window. Allow pop-ups for EVIE and try again."
    - Anything else: the try-again message.

- [ ] **Step 1: Write the failing tests**

Mock `fetch` with `vi.stubGlobal('fetch', vi.fn())`. A helper `reply(status, body = {})` returns `Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) })`. Clear `localStorage` in `beforeEach`.
```js
const circle = { id: 'c1', personName: 'Maya', schedule: [lee, night] };
it('replaces the remembered calendar and inserts each shift', async () => {
  localStorage.setItem('evie.gcal.c1', 'old');
  fetch.mockImplementation(() => reply(200, { id: 'new' }));
  expect(await sendSchedule('tok', circle)).toBe(2);
  const calls = fetch.mock.calls.map(([url, o]) => `${o.method} ${url.replace('https://www.googleapis.com/calendar/v3', '')}`);
  expect(calls).toEqual(['DELETE /calendars/old', 'POST /calendars', 'POST /calendars/new/events', 'POST /calendars/new/events']);
  expect(JSON.parse(fetch.mock.calls[1][1].body).summary).toBe('EVIE – Maya care shifts');
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
  expect(localStorage.getItem('evie.gcal.c1')).toBe('new');
});
it('carries on when the old calendar is already gone', async () => {
  localStorage.setItem('evie.gcal.c1', 'old');
  fetch.mockImplementationOnce(() => reply(404)).mockImplementation(() => reply(200, { id: 'new' }));
  expect(await sendSchedule('tok', circle)).toBe(2);
});
it('remembers a partial calendar so the next send replaces it', async () => {
  fetch.mockImplementationOnce(() => reply(200, { id: 'new' })).mockImplementationOnce(() => reply(401));
  await expect(sendSchedule('tok', circle)).rejects.toMatchObject({ status: 401 });
  expect(localStorage.getItem('evie.gcal.c1')).toBe('new');
});
it('lists the primary calendar first', async () => {
  fetch.mockImplementation(() => reply(200, { items: [{ id: 'a', summary: 'Work' }, { id: 'p', summary: 'Me', primary: true }] }));
  expect((await listCalendars('tok')).map((c) => c.id)).toEqual(['p', 'a']);
});
it('asks for the next 7 days of single events', async () => {
  fetch.mockImplementation(() => reply(200, { items: [] }));
  await listWeekEvents('tok', 'a@b.com', Date.UTC(2026, 11, 14));
  const url = new URL(fetch.mock.calls[0][0]);
  expect(url.pathname).toBe('/calendar/v3/calendars/a%40b.com/events');
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
    timeMin: '2026-12-14T00:00:00.000Z', timeMax: '2026-12-21T00:00:00.000Z',
  });
});
it('turns failures into plain messages', () => {
  expect(calendarErrorMessage({ status: 403 }, 'send')).toBe("Google didn't allow access to Calendar.");
  expect(calendarErrorMessage({ status: 0 }, 'import')).toBe('Importing needs an internet connection.');
  expect(calendarErrorMessage({ code: 'auth/user-mismatch' }, 'send')).toBe('Use the Google account you signed in to EVIE with.');
  expect(calendarErrorMessage({ code: 'auth/popup-blocked' }, 'send')).toMatch(/blocked the Google window/);
  expect(calendarErrorMessage({ status: 500 }, 'import')).toBe("Couldn't import from Google Calendar. Try again.");
});
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run src/lib/googleCalendar.test.js`
Expected: the new tests FAIL, because the functions aren't defined.

- [ ] **Step 3: Implement**
  - **A private helper** `gcal(token, path, { method = 'GET', body } = {})`:
    - Encodes calendar ids with `encodeURIComponent`.
    - Sends `Authorization: Bearer ${token}` and, when there's a body, `Content-Type: application/json`.
    - Throws `Object.assign(new Error('calendar'), { status: 0 })` when `fetch` rejects, and `{ status: res.status }` when `!res.ok`.
    - For a 204 response or `method` DELETE, it doesn't parse JSON.
  - **`sendSchedule`:**
    - Delete the remembered calendar, swallowing 404 and 410 only.
    - Create the calendar (`{ summary, timeZone }`), store its id immediately, then insert the events one at a time.
    - Pass `timeZone` from `Intl.DateTimeFormat().resolvedOptions().timeZone` and `new Date()` to `shiftToEvent`.
  - **`listCalendars`:** map `items` to `{ id, summary, primary: !!primary }`.

- [ ] **Step 4: Run the tests and check they pass**

Run: `npx vitest run src/lib/googleCalendar.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add src/lib/googleCalendar.js src/lib/googleCalendar.test.js
git commit -m "Send the schedule to and read events from Google Calendar"
```

### Task 4: Calendar access token and the security policy

**Files:**
- Modify: `src/firebase.js` (next to `connectGoogle`, lines 45–63)
- Modify: `firebase.json:18` (`connect-src`)
- Test: `src/firebase.test.js` (new; mocks `firebase/app`, `firebase/app-check`, `firebase/auth` and `firebase/firestore` with `vi.mock`, so importing `firebase.js` doesn't start a real app)

**Interfaces:**
- Produces: `googleAccessToken(scopes: string[], confirmSwitch: () => boolean) -> Promise<string | null>`. It returns `null` when the person cancels. Other errors are rethrown, including `auth/user-mismatch` and `auth/popup-blocked`.

- [ ] **Step 1: Write the failing tests**

In `firebase.test.js`, mock `firebase/auth` so these are `vi.fn()`: `getAuth` (returns `{ currentUser }`), `linkWithPopup`, `reauthenticateWithPopup` and `signInWithCredential`. `GoogleAuthProvider` is a class with `addScope = vi.fn()` and a static `credentialFromResult = vi.fn(() => ({ accessToken: 'tok' }))`. Create `currentUser` and the mocks with `vi.hoisted`, because `vi.mock` factories run before imports. The `firebase/firestore` mock needs `initializeFirestore`, `persistentLocalCache` and `persistentMultipleTabManager`.
```js
it('re-authenticates a Google-linked user with the calendar scopes', async () => {
  currentUser.providerData = [{ providerId: 'google.com' }];
  reauthenticateWithPopup.mockResolvedValue({});
  expect(await googleAccessToken(['s1', 's2'], () => true)).toBe('tok');
  expect(reauthenticateWithPopup.mock.calls[0][1].addScope.mock.calls).toEqual([['s1'], ['s2']]);
  expect(linkWithPopup).not.toHaveBeenCalled();
});
it('links Google for an anonymous user', async () => {
  currentUser.providerData = [];
  linkWithPopup.mockResolvedValue({});
  expect(await googleAccessToken(['s1'], () => true)).toBe('tok');
});
it('returns null when the popup is closed', async () => {
  currentUser.providerData = [];
  linkWithPopup.mockRejectedValue({ code: 'auth/popup-closed-by-user' });
  expect(await googleAccessToken(['s1'], () => true)).toBeNull();
});
it('rethrows a blocked popup so the screen can explain it', async () => {
  currentUser.providerData = [];
  linkWithPopup.mockRejectedValue({ code: 'auth/popup-blocked' });
  await expect(googleAccessToken(['s1'], () => true)).rejects.toMatchObject({ code: 'auth/popup-blocked' });
});
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run src/firebase.test.js`
Expected: FAIL, because `googleAccessToken` isn't exported.

- [ ] **Step 3: Implement**
  - Extract the body of `connectGoogle` into a private `linkOrSwitch(provider, confirmSwitch)` that returns the `UserCredential` (or `null`).
  - `connectGoogle` keeps its behavior and returns `.user`.
  - `googleAccessToken`:
    - Build a fresh `GoogleAuthProvider` and call `addScope` for each scope.
    - If `auth.currentUser.providerData.some((p) => p.providerId === 'google.com')`, use `reauthenticateWithPopup` (not `googleEmail`, which is empty when Google gives no email), mapping popup-closed and cancelled to `null`. Otherwise use `linkOrSwitch`.
    - Return `GoogleAuthProvider.credentialFromResult(result)?.accessToken ?? null`. When the switch path signs in with a credential, use `credentialFromResult` on that result too.
  - In `firebase.json`, add ` https://www.googleapis.com` to `connect-src`.

- [ ] **Step 4: Run the tests and check they pass, along with the full suite**

Run: `npm test`
Expected: PASS, all suites. `connectGoogle`'s existing callers are unaffected.

- [ ] **Step 5: Commit**
```bash
git add src/firebase.js src/firebase.test.js firebase.json
git commit -m "Get a short-lived Google Calendar token through the sign-in popup"
```

### Task 5: Send and Import on the Schedule screen

**Files:**
- Modify: `src/screens/Schedule.jsx`
- Test: `src/screens/Schedule.test.jsx`

**Interfaces:**
- Consumes:
  - `googleAccessToken(scopes, confirmSwitch)` (Task 4).
  - `SEND_SCOPES`, `IMPORT_SCOPES`, `sendSchedule`, `listCalendars`, `listWeekEvents`, `eventsToShifts` and `calendarErrorMessage` (Tasks 2–3).
  - `confirmSwitch` uses the same `window.confirm` wording that `connectGoogle`'s existing caller uses (grep for `connectGoogle(` in `src/`).

- [ ] **Step 1: Write the failing tests**

Add `vi.mock('../firebase.js', () => ({ googleAccessToken: vi.fn(() => Promise.resolve('tok')) }))`. Also mock `../lib/googleCalendar.js` with the real `eventsToShifts` via `vi.importActual`, and `vi.fn()` for `sendSchedule`, `listCalendars` and `listWeekEvents`. Keep `calendarErrorMessage` and the scopes real too.
```js
it('sends the schedule and says how many shifts went', async () => {
  sendSchedule.mockResolvedValue(1);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  expect(await screen.findByText('Sent 1 shift to Google Calendar.')).toBeTruthy();
  expect(sendSchedule).toHaveBeenCalledWith('tok', circle);
});
it('explains a refused permission', async () => {
  sendSchedule.mockRejectedValue({ status: 403 });
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  expect(await screen.findByText("Google didn't allow access to Calendar.")).toBeTruthy();
});
it('imports ticked events into the editor without saving', async () => {
  listCalendars.mockResolvedValue([{ id: 'p', summary: 'Me', primary: true }]);
  listWeekEvents.mockResolvedValue([{ summary: 'Dad', status: 'confirmed',
    start: { dateTime: new Date(2026, 11, 15, 9).toISOString() }, end: { dateTime: new Date(2026, 11, 15, 12).toISOString() } }]);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Import from Google Calendar'));
  fireEvent.click(await screen.findByText('Me'));
  fireEvent.click(await screen.findByLabelText(/Dad/));
  fireEvent.click(screen.getByText('Add to schedule'));
  expect(screen.getByDisplayValue('Dad')).toBeTruthy(); // the editor is open with the imported row
  expect(updateCircle).not.toHaveBeenCalled();
});
it('says when the week has no timed events', async () => {
  listCalendars.mockResolvedValue([{ id: 'p', summary: 'Me', primary: true }]);
  listWeekEvents.mockResolvedValue([]);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Import from Google Calendar'));
  fireEvent.click(await screen.findByText('Me'));
  expect(await screen.findByText('No timed events in the next 7 days.')).toBeTruthy();
});
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run src/screens/Schedule.test.jsx`
Expected: the new tests FAIL, because the buttons don't exist yet.

- [ ] **Step 3: Implement**
  - **The flow** is a new `importStep` state: `null | { calendars } | { events, picked: Set }`. A `null` token (the person cancelled) does nothing.
  - **Buttons:** below the week view, when not editing, add "Send to Google Calendar" (only when the schedule has shifts) with the helper text "Send again after changing the schedule.", plus "Import from Google Calendar".
  - **While a call runs,** disable both buttons and show the existing `Loader` component.
  - **Step 1 of the flow:** the calendars as a list of buttons.
  - **Step 2 of the flow:**
    - Each event is a checkbox labelled `${weekday short} ${time span} · ${summary}`. Times use the same formatter as the read view.
    - "Add to schedule" runs `eventsToShifts` on the ticked events, then opens the editor with the current shifts plus the imported ones.
    - It doesn't call `updateCircle`; the person saves through the existing Save button.
  - **Messages:** success in `p.callout`, errors in `p.error`, with `role="status"` on the container so screen readers announce them.

- [ ] **Step 4: Run the tests and check they pass**

Run: `npm test`
Expected: PASS, all suites.

- [ ] **Step 5: Commit**
```bash
git add src/screens/Schedule.jsx src/screens/Schedule.test.jsx
git commit -m "Send the schedule to Google Calendar and import shifts from it"
```

### Task 6: Privacy, docs and the final check

**Files:**
- Modify: `src/screens/Privacy.jsx` (the data list around lines 16–17)
- Modify: `README.md`: a feature bullet under "What EVIE does", and a "Google Calendar (optional)" subsection under "Getting started" with the console steps and the manual test, taken from the spec
- Modify: `DEMO.md`: one line, "Schedule → Send to Google Calendar (needs a test-user Gmail)"
- Test: `src/screens/Privacy.test.jsx` if it exists; otherwise add an assertion in the nearest test that renders `Privacy`

- [ ] **Step 1: Write the failing test**

Assert that the Privacy screen contains the text `/copies caregiver names and notes into your own Google account/` and `/doesn’t keep the Google access token/`.

- [ ] **Step 2: Run the test and check it fails**

Run: `npx vitest run src/screens/Privacy`
Expected: FAIL.

- [ ] **Step 3: Implement**
  - **Privacy.jsx:** add an `<li>` with the spec's privacy points in plain words: sending copies caregiver names and notes into your own Google account, where Google's privacy policy applies; importing reads event titles and times from the calendar you pick; EVIE doesn't keep the Google access token.
  - **README.md and DEMO.md:** update as listed above.

- [ ] **Step 4: Run the full verification**

Run, from `D:\evie`: `npm test`, then `npm run build`, then `npm audit --omit=dev --audit-level=moderate`.
Expected: all suites pass, the build succeeds, and the audit reports "found 0 vulnerabilities".

- [ ] **Step 5: Commit**
```bash
git add src/screens/Privacy.jsx README.md DEMO.md src/screens/*.test.jsx
git commit -m "Document Google Calendar send and import"
```
