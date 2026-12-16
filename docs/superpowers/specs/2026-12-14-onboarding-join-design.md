# Onboarding refresh: how you're involved, a welcome card, and one Seizure tip

2026-12-14. Project B of four (A: medication picker, done; C: add a medication from a photo; D: notifications). Settled with the user in conversation.

## Who it's for
Most people meet EVIE by **joining a circle someone else set up**: caregivers (family or paid) and people in the person's life who aren't caregivers. Today a joiner types a code, a name and a photo, then lands on the timeline with no introduction. Success: within about 2 minutes, a new joiner knows how to time a seizure, log something and find Emergency info, without a slideshow.

## Decisions (settled with the user)
- **No welcome-screen seizure shortcut.** First-time users are mostly joiners, so the effort goes into the join path.
- **"How are you involved?"** with three answers: *I help care for them*, *Family or friend*, *Other* (with a short note).
- **Saved with the circle** on the member's own record, shown on People, changeable in the profile sheet. It changes what someone is shown first, never what they can see: everyone in a circle still sees everything.
- **Introduction = a welcome card on Home** (learn by doing; each row opens the real screen), plus **one tip on the Seizure button**, plus **More → Help** to find it all again. No carousel, no coach marks elsewhere.

## 1. The question and where it's kept
- **Join form** (Welcome → Join with a code), after Your name and Your photo: a required fieldset "How are you involved with them?" with three chips (the circle's person isn't known until the code is checked):
  - `care`: "I help care for them"
  - `family`: "Family or friend"
  - `other`: "Other", which shows a field "How do you know them?" (placeholder "e.g. teacher, nurse, neighbor", up to 40 characters). The note is required with Other and goes through the same ID-number check as notes (`findIdNumber`).
  - Joining without an answer shows "Choose how you're involved." and doesn't submit.
- **Setup** (Start a care circle → names step): the same chips, "How are you involved with them?", with **I help care for them** preselected.
- **Stored** on `circles/{id}/members/{uid}`: `involvement: 'care' | 'family' | 'other'`, and `involvementNote` (string, 1–40 characters) only with `other`. Both optional, so records from before this keep working.
- **Rules:** the member create/update rule allows the two new keys; `involvement` must be one of the three values; `involvementNote` must be a string of 1–40 characters and only present when `involvement == 'other'`. Emulator tests for each.
- **People** shows a line under each name: "Caregiver", "Family or friend", or the Other note. Nothing for records without an answer.
- **Profile sheet** (your photo on Home): the same chips and note, saved on change, so anyone can set or change their answer, including people who joined before this.
- **Privacy page**, under What EVIE keeps: "How you're involved, if you say: caregiver, family or friend, or your own words."

## 2. The welcome card on Home
- **Who:** members who didn't start the circle (not `memberIds[0]`), the first time they open it on a phone. The person who started it keeps the existing Getting started checklist. Only one shows at a time: the welcome card first, the checklist after "Got it".
- **Heading:** "Welcome to {person}'s circle".
- **Rows for `care`:**
  1. **If a seizure starts** — "{person}'s seizure plan, and how to time it." → Emergency info.
  2. **Log what happens** — "Doses, sleep, behavior or a note. Everyone sees it." → the Log sheet.
  3. **Starting a shift** — "Tap Take over on the card about who's with {person}, so everyone knows." → scrolls to and focuses the handoff card; if none is on screen, the row is plain text.
- **Rows for `family`, `other`, or no answer:**
  1. **See how {person}'s doing** — "Everything the circle logs shows up here." → scrolls to the timeline list.
  2. **{person}'s Emergency info** — "What to do if you're with {person} and a seizure starts." → Emergency info.
- **Got it** hides the card for that circle on that phone (localStorage, like "Hide this list"). Rows don't tick off. Existing card styles and tokens; nothing animates.

## 3. The Seizure-button tip
- **Text:** "Tap Seizure the moment one starts. EVIE times it and walks you through what to note."
- **Where:** a small bubble fixed just above the Seizure button in the bottom bar, pointing at it; it never covers the button.
- **When:** once per phone, on Home only, for everyone, and only when the welcome card isn't showing. Never over a sheet or on other screens.
- **Closing:** an × button (48px), Escape, or tapping the Seizure button. Remembered on the phone (localStorage).
- **Accessibility:** `role="status"` so it's announced once without moving focus; text at 0.875rem or larger with 4.5:1 contrast; no motion.

## 4. More → Help
A new screen from More, listing for everyone: the caregiver rows, the family rows (each still opening its screen), the Seizure tip's text, and a button that opens the existing seizure-type guide (`SeizureInfo`).

## 5. Out of scope
The welcome-screen seizure shortcut; reordering setup or moving the icon step; any change to what members can see; notifications (project D).

## 6. Testing
- **Rules (emulator, `npm run test:rules`):** each of the three answers saves; `other` with a note saves; an unknown value, a note over 40 characters, a note without `other`, and writing someone else's record are refused; a record without the fields still saves.
- **Components:** the join form requires an answer, saves it, shows the note for Other and refuses an ID number in it; setup preselects "I help care for them" and saves the answer; People shows the labels; the profile sheet saves a change; the welcome card shows the right rows per answer, opens the right screen, isn't shown to whoever started the circle, and stays gone after Got it; the tip shows once, waits for the welcome card, and closes by ×, Escape and the Seizure button; Help lists everything; the Privacy line is present.
- **Browser (localhost, demo circle plus a second browser joining with its code):** the full join at 390px and 320px, light and dark; no sideways overflow; tip text contrast; the tip doesn't cover the Seizure button.
