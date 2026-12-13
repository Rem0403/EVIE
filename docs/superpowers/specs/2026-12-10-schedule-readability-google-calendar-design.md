# Schedule readability and Google Calendar

2026-12-10. The user asked to make the caregiver schedule easier to read, to show its shifts in Google Calendar, and to import shifts from Google Calendar.

## Decisions (settled with the user)
- **Layout:** today first, then the week. A by-person view and a calendar-style week grid were rejected; the grid is too cramped on a phone.
- **Sending to Google:** EVIE writes the shifts into a separate calendar that it creates in the person's own Google account. A calendar-file download was rejected because it's a one-time copy. An auto-updating subscribe link was rejected because it needs a server (Cloud Functions on the paid Blaze plan), which would break the free-tier decision.
- **Importing:** the person picks a calendar, sees its next 7 days and ticks the events that are care shifts. Importing only repeating events would miss one-off shifts, and importing a whole calendar would pull in events that aren't shifts.
- **No server, no new dependency.** Everything runs in the browser through the Firebase Auth popup that already exists, plus `fetch` to Google's REST API.

## 1. Readable schedule (`src/screens/Schedule.jsx`, `src/styles.css`)
- **On now card** at the top, built from the existing `onNow()` and `nextToday()` in `src/lib/schedule.js`:
  - Each person on now, as "Ms. Lee, until 3:00 PM".
  - Then "Next: Mom, 3:00–10:00 PM" when someone is due later today.
  - If no one is on and no one is due: "No one scheduled right now."
- **Day cards, starting with today.**
  - There are seven cards, in order from today. `weekRows` gains an optional `startDay` argument (default Monday, so existing callers don't change).
  - Today's card is labelled "Today · Wednesday" and gets the accent border.
  - Each shift is a row with the time range in bold on the left, then the name, with the note in muted text below it. Overnight shifts keep the "(next day)" suffix.
  - Days with no shifts say "No one scheduled", not "—".
- **Unchanged:** the editor, the `circle.schedule` data shape, `cleanSchedule` and the EVV note.
- **Design basis:** large text, the most important information first, and calm colors from the existing tokens (see docs/brand-guidelines.md). On screens 760px wide or more, the day cards sit in two columns.

## 2. Google Calendar access (`src/firebase.js`)
- New `googleAccessToken(scopes)`:
  - Builds a `GoogleAuthProvider` with the scopes added.
  - If Google is already linked, it calls `reauthenticateWithPopup`. Otherwise it calls `linkWithPopup`.
  - It never switches EVIE identity. If that Google account is already used with EVIE on another phone (`auth/credential-already-in-use`), it takes the access token from the error (`credentialFromError`) and leaves this phone's identity and circle alone. Switching from the Schedule screen would leave the app showing the wrong circle.
  - Returns `GoogleAuthProvider.credentialFromResult(result).accessToken`, or `null` if the person closed the popup.
- **The token lives in memory only.** It's never written to Firestore, localStorage or logs, and it lasts about an hour. Each Import or Send asks again, and Google skips the consent screen once it has been granted.
- **Scopes, requested only when the button is tapped:**
  - Send: `https://www.googleapis.com/auth/calendar.app.created`, which can only see and change calendars that EVIE created.
  - Import: `https://www.googleapis.com/auth/calendar.calendarlist.readonly` and `https://www.googleapis.com/auth/calendar.events.readonly`.
- **Signing in to a different Google account in the popup** gives `auth/user-mismatch`. EVIE shows "Use the Google account you signed in to EVIE with."

## 3. Send to Google Calendar (`src/lib/googleCalendar.js`)
- **Button:** "Send to Google Calendar" on the Schedule screen. It's shown only when the schedule has shifts and the editor is closed.
- **`shiftToEvent(shift, timeZone, today)`** is a pure function that returns an event body:
  - `summary`: the person's name. `description`: the note.
  - `start` and `end`: date-times on the first matching weekday on or after today, in the browser's time zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`). An overnight shift ends the next day.
  - `recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR']`, built from `days`.
  - `visibility: 'private'`, no attendees and no reminders (`reminders: { useDefault: false }`), so no one gets emailed or notified.
- **`sendSchedule(token, circle)`:**
  1. If this device remembers a calendar for this circle (localStorage key `evie.gcal.<circleId>`), delete it. A 404 or 410 means it's already gone, which is fine.
  2. Create the calendar "EVIE – <personName> care shifts", with the time zone set.
  3. Remember the new calendar's id straight away.
  4. Insert one event per shift.
- **The result:** sending again replaces the whole calendar, so Google always matches EVIE as of the last send. It doesn't sync automatically, and the button's helper text says so: "Send again after changing the schedule."
- **Messages:**
  - Success: "Sent 3 shifts to Google Calendar." with an **Open Google Calendar** link (https://calendar.google.com, new tab).
  - While working, the tapped button reads "Sending…" or "Importing…" and both buttons are disabled; there is no separate loading indicator.
  - Offline: "Sending needs an internet connection."
  - 401 or 403: "Google didn't allow access to Calendar."
  - Anything else: "Couldn't send to Google Calendar. Try again."
  - If an event insert fails partway, EVIE reports the failure and keeps the calendar id, so the next send replaces the partial calendar.

## 4. Import from Google Calendar (`src/lib/googleCalendar.js`, `src/screens/Schedule.jsx`)
- **Button:** "Import from Google Calendar" on the Schedule screen.
- **Step 1, pick a calendar:** a list of the person's calendars from `calendarList.list`, with their primary calendar first.
- **Step 2, tick the shifts:**
  - EVIE fetches `events.list` with `singleEvents=true`, `orderBy=startTime`, `timeMin` = now, `timeMax` = now + 7 days and `maxResults=250`.
  - Each event is shown as "Wed 8:00 AM–3:00 PM · title", unticked, so nothing comes in by default.
- **`eventsToShifts(events)`** is a pure function:
  - It skips all-day events (no `dateTime`), cancelled events and events longer than 24 hours.
  - It merges events with the same title, start time and end time into one shift whose `days` are their weekdays. Times are in the browser's local time.
  - `name` is the title, trimmed and cut to 60 characters. `note` is left empty: event descriptions aren't imported, so EVIE takes in less data.
- **Step 3, check and save:**
  - The ticked shifts are added to the schedule rows and open in the existing editor, so the person sees them before saving.
  - Saving runs `cleanSchedule`, which includes the ID-number block. Nothing is written until the person taps Save.
  - The import never deletes or changes existing shifts.
- **Empty and error states:**
  - No events: "No timed events in the next 7 days."
  - Offline, 401 and 403 get the same messages as Send.

## Security and privacy
- **Content Security Policy:** add `https://www.googleapis.com` to `connect-src` in `firebase.json`.
- **Firestore rules:** no change. The schedule write path is the same as before.
- **Privacy screen** (`src/screens/Privacy.jsx`):
  - Sending copies caregiver names and notes into the person's own Google account. Google's privacy policy then applies to that copy.
  - Importing reads event titles and times from the calendar they pick.
  - EVIE doesn't keep the Google access token.
- **Data cautions still apply:** the schedule isn't an EVV timesheet, and imported text goes through the ID-number check.

## Google Cloud console (manual, project `evie-1011`)
1. **APIs & Services → Library:** enable the **Google Calendar API**.
2. **OAuth consent screen:** add the three scopes above. While the app is unverified, add each tester's Gmail address under **Test users** (up to 100). Testers see Google's "unverified app" warning, which is expected.
3. **Public launch** needs Google's OAuth verification for these sensitive scopes. That's outside this change.

## Testing
- `src/lib/googleCalendar.test.js`:
  - `shiftToEvent`: the BYDAY rule; the first date when today is or isn't a shift day; overnight end dates; visibility and reminders.
  - `eventsToShifts`: merging across days; skipping all-day, cancelled and too-long events; the 60-character cut; local times.
  - `sendSchedule`: with `fetch` mocked, it deletes the remembered calendar (tolerating 404), creates the calendar, inserts the events, and stores the id.
- `src/screens/Schedule.test.jsx`:
  - The On now card, including the empty message.
  - Today first and labelled.
  - "No one scheduled" on empty days.
  - Import rows land in the editor without being saved.
- `src/lib/schedule.test.js`: `weekRows` with `startDay`.
- **Run:** `npm test` from `D:\evie`, with a capital D (the lowercase drive path fails every suite), then `npm run build`.
- **Manual:** run the demo circle in a desktop browser and on a phone, then send and import with a test-user Gmail account. Steps are in the README.

## Docs
- **README:** the feature, the console steps and the manual test steps.
- **DEMO.md:** a line about sending the demo schedule to Google Calendar.
- **This spec:** kept in step with the code.

## Out of scope
- Automatic or background sync, and sending changes made in Google back to EVIE.
- Importing beyond the next 7 days, and importing event descriptions.
- Google OAuth verification for public launch.
- Two people editing the schedule at the same moment (last save wins, as before).
