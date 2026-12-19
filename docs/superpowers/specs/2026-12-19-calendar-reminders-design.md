# Reminders through Google Calendar, and "Since you last looked"

2026-12-19. Project D of four (A: medication picker, B: onboarding, C: medication from a photo, all done). Settled with the user in conversation; the points marked **(proposed)** are Claude's calls, open to change before the plan is written.

## Decisions (settled with the user)
- **No server, no Blaze.** Reminders go through each person's own Google Calendar, which already notifies them on their phone, using the same browser-only approach and the same permission (`calendar.app.created`) as Send to Google Calendar on the Schedule screen.
- **What's in D:** dose reminders (with an optional check afterwards), Support follow-ups, and shift reminders. These are known in advance, so a calendar can carry them.
- **Not in D:** alerts when something *happens* (a seizure logged, a timer passing 5 minutes, someone taking over). A calendar can't react to events; these need push from a server, which needs the Blaze plan. They become a later project (E), recorded in the decision log. Until then EVIE shows a **Since you last looked** card when it's opened (section 4).
- **Opt-in per person.** Each person decides on their own phone whether to send reminders, and which kinds. What's preselected follows how they're involved (project B).
- **Lock-screen privacy:** the person's first name and what it's about, no detail. "Maya: 8 AM medicines", never medicine names, doses, durations or notes. Tapping the reminder opens it in Google Calendar, whose description links to EVIE.

## 1. Where it lives
- **More → Reminders**, a new screen, also linked from the Schedule screen's Google Calendar section and from Help.
- It explains in one line: "EVIE adds reminders to a calendar in your own Google account. Your phone's Google Calendar notifies you."
- Needs Continue with Google (the token comes from the same popup as the Schedule's Send). Without Google, the screen says what it needs and offers the existing Continue with Google button.
- **(proposed)** If the phone has no Google Calendar app, a note says: "On iPhone, add your Google account in Settings → Calendar, or install Google Calendar, to get the alerts."

## 2. What can be sent
Three switches, each with what it adds. Defaults by involvement **(proposed)**: *I help care for them* has all three on except follow-ups; *Family or friend*, *Other* and no answer start with everything off.

1. **Medicine times**: one daily repeating event per scheduled time (all medicines due at 8:00 share one event), with an alert at that time. Title "Maya: 8 AM medicines". Times come from the care plan's medication schedule (`circle.meds[].times`).
   - **Check afterwards** (a sub-switch, off by default **(proposed)**): a second daily event 30 minutes later, "Maya: was the 8 AM dose logged?". It always fires: the calendar can't know whether someone logged the dose. The description says so, and the switch's help text does too.
2. **Support follow-ups**: for each resource with a next step and a date today or later, a 15-minute event at 9:00 AM on that date, "Maya: follow-up due", with an alert at that time. No program names or steps.
3. **Shifts**: an alert 30 minutes before the start of the shifts you pick, "Maya: shift starts at 7 AM". The screen lists the schedule's shifts with checkboxes; **(proposed)** shifts whose name matches your EVIE name are ticked to begin with. These go in the reminders calendar, not the existing shifts calendar, which keeps its no-reminders rule.

Every event is `visibility: private`, has only the alert described, and carries the description "Opens EVIE: https://evie-1011.web.app" (plus the always-fires note for checks).

## 3. Sending, and keeping it up to date
- **Send reminders** makes a calendar "EVIE – Maya reminders" in your account, replacing the one this phone made before (remembered in localStorage by circle, like the shifts calendar). It shows "Added N reminders to Google Calendar" and **Open Google Calendar**.
- **Remove reminders** deletes that calendar.
- **Out of date warning:** after sending, EVIE remembers on the phone a fingerprint of what it sent (medicine times, follow-up dates, picked shift times). When the circle's data no longer matches, both the Reminders screen and the Today's medications card on Home show "Your reminders are out of date" with **Update**. A stale medicine reminder is a safety problem, so this is the one part that must not be skipped.
- Updating needs the Google popup again (the token is never stored). EVIE can't update a calendar on its own: there's no server.
- Errors reuse `calendarErrorMessage` (blocked popup, wrong account, offline, access refused).

## 4. Since you last looked (Home)
- A card at the top of Home when there's something new since you last opened EVIE on this phone (time kept in localStorage per circle), left out on your first visit.
- Lists, counted and in plain words: seizures logged ("2 seizures, the last at 3:40 PM, logged by Sam"), doses marked missed, handoffs ("Sam took over at 7 AM"), and Support follow-ups that came due. Only entries made by others.
- Tapping a line filters the timeline as the stat tiles do. **Got it** or opening the app again later clears it.
- Not a notification and not a replacement for one: the card says nothing about urgency, and the Emergency info card stays where it is.

## 5. Privacy and docs
- **Privacy page**, under Google: "Only if you tap it, Send reminders adds medicine times, follow-up dates and shift times to a calendar in your own Google account, titled with {person}'s first name and no other details."
- **Decision log:** a new entry "Reminders through Google Calendar; push alerts wait for Blaze (project E)", and the "No push notifications for now" entry updated to point to it.
- **README** and **DEMO.md** updated; Help lists Reminders.

## 6. Out of scope
Push notifications and alerts when something happens (project E); SMS or email; reminders for people without a Google account; editing reminder times separately from the care plan; any change to Firestore data or rules (everything new is on the phone or in the person's Google account).

## 7. Testing
- **Pure functions:** medicine times → events (grouping by time, daily RRULE, the floating local time as shifts use it, the check event 30 minutes later including past midnight), follow-ups → events (only today or later, 9:00), shifts → reminder events (30 minutes before, overnight shifts), the fingerprint changing when and only when the sent data changes, and Since you last looked (others' entries only, counts, first visit shows nothing).
- **Components:** defaults by involvement; switches and shift picks; send, update and remove call the API as expected (mocked fetch); out-of-date banner on Reminders and on Today's medications; no medicine name in any title or description; the card on Home and Got it.
- **Browser (localhost on port 5173, demo circle, a test Google account):** send, see the calendar and events in Google Calendar, change a medicine time and see the warning, update, remove. 390px and 320px, light and dark, no sideways overflow.
