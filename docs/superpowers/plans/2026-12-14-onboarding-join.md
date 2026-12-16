# Onboarding refresh (join path) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ask joiners (and circle starters) how they're involved, keep the answer on their member record, and use it to show a welcome card on Home, plus one Seizure-button tip and a Help screen.

**Architecture:** One small lib (`src/lib/involvement.js`) owns the answers, labels, validation, welcome rows and the two "seen" flags. One shared `InvolvementPicker` component is used by the join form, setup and the profile sheet. `WelcomeCard` and `SeizureTip` are presentational; `Timeline` and `AppNav`/`BottomBar` decide when they show. Rules gain two optional member fields.

**Tech Stack:** React 18, Vite, Vitest + Testing Library (jsdom), Firebase Firestore rules + `@firebase/rules-unit-testing` (emulator), Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-14-onboarding-join-design.md`

## Global Constraints
- Never `git commit` or `git push`; no commit steps. Run tests from `D:\evie` (capital D).
- Answers: `care` "I help care for them", `family` "Family or friend", `other` "Other". People labels: "Caregiver", "Family or friend", or the Other note.
- `involvementNote`: required with `other`, 1–40 characters after trimming, refused by `findIdNumber` with `ID_NUMBER_MESSAGE`; never stored with `care`/`family`.
- Missing answer on join: "Choose how you're involved."; Other with an empty note: "Say how you know them."
- Copy is verbatim from the spec (sections 2–4). US English, sentence case, curly apostrophes as in existing copy.
- Brand rules: colors via tokens only, sizes in rem with labels ≥ 0.875rem, targets 48px, no animation, every gesture has a tap alternative.
- Deploy order when done: `firestore:rules` before `hosting`.

## Review Focus
1. **A member record from before this change** (no `involvement`): People, profile sheet, welcome card and rules must all work; the welcome card uses the family rows. *Task 1 rules test "keeps records without an answer valid"; Task 4 test "uses the family rows when there's no answer".*
2. **Switching from Other to Caregiver in the profile sheet** must remove the stored note, or the rules refuse the write (note without `other`). *Task 1 test "drops the note when the answer isn't Other" (`involvementPatch`).*
3. **Rejoining with the same code** (the join batch `set`s the member record) must keep working with the new fields. *Task 1 rules test "lets a member rejoin with an answer".*
4. **The person who started the circle** must never get the welcome card, even after switching phones. *Task 4 test "isn't shown to whoever started the circle".*
5. **The tip and an open sheet or another screen**: the tip only renders when Home is the active screen and nothing is open over it. *Task 5 test "shows only on Home".*

---

### Task 1: Involvement data, rules and rules tests

**Files:**
- Create: `src/lib/involvement.js`, `src/lib/involvement.test.js`
- Modify: `src/data/circles.js` (`createCircle`, `joinCircleByCode`, `listMembers`; add `setMyInvolvement`), `firestore.rules` (members match), `test/firestore.rules.test.js`

**Interfaces:**
- Produces (`src/lib/involvement.js`):
  - `INVOLVEMENT_OPTIONS: [key, label][]` = `[['care','I help care for them'],['family','Family or friend'],['other','Other']]`
  - `cleanInvolvement(involvement: string, note: string) -> [{ involvement, involvementNote? } | null, error: string]`
  - `involvementLabel(member: { involvement?, involvementNote? }) -> string` ('' when none)
  - `involvementPatch(answer: { involvement, involvementNote? }) -> object` for `updateDoc`, with `involvementNote: deleteField()` unless `other`
- Produces (`src/data/circles.js`): `createCircle({..., involvement})` and `joinCircleByCode({..., involvement})` spread the cleaned answer object into the member record; `setMyInvolvement(circleId, uid, answer) -> Promise`; `listMembers` rows gain `involvement`, `involvementNote`.

- [ ] **Step 1: Failing unit tests** in `involvement.test.js`: `cleanInvolvement('', '')` → `[null, "Choose how you're involved."]`; `('care','x')` → `[{ involvement: 'care' }, '']`; `('other','  ')` → `[null, 'Say how you know them.']`; `('other',' Teacher ')` → `[{ involvement: 'other', involvementNote: 'Teacher' }, '']`; `('other', 'Medicaid 12345678')` → `[null, ID_NUMBER_MESSAGE]`; a 41-character note → `[null, 'Keep it to 40 characters.']`. `involvementLabel` gives "Caregiver", "Family or friend", "Teacher", ''. `involvementPatch({ involvement: 'care' }).involvementNote` is a `deleteField()` sentinel ("drops the note when the answer isn't Other").
- [ ] **Step 2: Failing rules tests** (describe "how you're involved"): each of care/family/other+note saves on join; "keeps records without an answer valid"; "lets a member rejoin with an answer"; refused: `involvement: 'boss'`, a 41-character note, a note with `care`, a note without any `involvement`, bob writing alice's record.
- [ ] **Step 3: Run** `npx vitest run src/lib/involvement.test.js` → FAIL (module missing); `npm run test:rules` → new tests FAIL.
- [ ] **Step 4: Implement** the lib, the `circles.js` changes, and in `firestore.rules` add `'involvement', 'involvementNote'` to the member `hasOnly` plus a `validInvolvement(d)` check (value in the three; note only with `other`, string, size 1–40).
- [ ] **Step 5: Run** both commands → PASS, and the existing rules tests stay green.

### Task 2: InvolvementPicker, join form and setup

**Files:**
- Create: `src/components/InvolvementPicker.jsx`, `src/components/InvolvementPicker.test.jsx`
- Modify: `src/screens/Welcome.jsx` (join form), `src/screens/Setup.jsx` (names step + `createCircle` call), `src/styles.css`
- Test: `src/screens/Welcome.test.jsx`, `src/screens/Setup.test.jsx`

**Interfaces:**
- Consumes: Task 1 `INVOLVEMENT_OPTIONS`, `cleanInvolvement`.
- Produces: `<InvolvementPicker value={string} note={string} onChange={({ involvement, note }) => void} legend={string} />` — a `<fieldset>` with `legend`, a `ChipGroup`, and (only when `other`) a labelled input "How do you know them?" with placeholder "e.g. teacher, nurse, neighbor", `maxLength={40}`.

- [ ] **Step 1: Failing tests:** picker shows the three chips under the legend and the note field only after Other; the join form with no answer shows "Choose how you're involved." and doesn't call `joinCircleByCode`; joining as Other "Teacher" calls it with `involvement: { involvement: 'other', involvementNote: 'Teacher' }`; an ID number in the note shows `ID_NUMBER_MESSAGE`; setup's names step has "I help care for them" pressed by default and `createCircle` receives `involvement: { involvement: 'care' }`.
- [ ] **Step 2: Run** the three test files → FAIL.
- [ ] **Step 3: Implement.** Legend copy on both forms: "How are you involved with them?" Errors render in the form's existing `.error` line.
- [ ] **Step 4: Run** → PASS.

### Task 3: People labels, profile sheet, Privacy line

**Files:**
- Modify: `src/screens/People.jsx`, `src/components/ProfileSheet.jsx`, `src/App.jsx` (pass `member` answer and an `onChangeInvolvement` that calls `setMyInvolvement`), `src/screens/Privacy.jsx`
- Test: `src/screens/People.test.jsx`, `src/components/ProfileSheet.test.jsx`, `src/screens/Privacy.test.jsx`

**Interfaces:**
- Consumes: Task 1 `involvementLabel`, `cleanInvolvement`, `setMyInvolvement`; Task 2 `InvolvementPicker`.
- Produces: `ProfileSheet` props `involvement`, `involvementNote`, `onChangeInvolvement(answer)`.

- [ ] **Step 1: Failing tests:** People shows "Caregiver", "Family or friend", "Teacher" under the matching names and nothing for a record without one; the profile sheet shows the picker with the current answer and calls `onChangeInvolvement({ involvement: 'family' })` when Family or friend is tapped; for Other it saves only once a valid note is typed and blurred, showing errors inline; Privacy contains "How you’re involved, if you say: caregiver, family or friend, or your own words."
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

### Task 4: Welcome card on Home

**Files:**
- Create: `src/components/WelcomeCard.jsx`, `src/components/WelcomeCard.test.jsx`
- Modify: `src/lib/involvement.js` (+ tests), `src/screens/Timeline.jsx`, `src/App.jsx` (pass `involvement`, `onLog`), `src/styles.css`
- Test: `src/screens/Timeline.test.jsx`

**Interfaces:**
- Produces (`involvement.js`): `welcomeRows(involvement: string|undefined, person: string) -> { id, title, text, action: 'emergency'|'log'|'handoff'|'timeline' }[]` with the spec's exact copy; `isWelcomeHidden(circleId)`, `hideWelcome(circleId)` using key `evie.welcome.hidden.<circleId>` (same try/catch pattern as `hideGettingStarted`); `isTipSeen()`, `markTipSeen()` with key `evie.seizureTip.seen`.
- Produces: `<WelcomeCard person rows onAction={(action) => void} onDone />`.
- Timeline props added: `isStarter: boolean`, `involvement`, `onLog`.

- [ ] **Step 1: Failing tests:** `welcomeRows('care','Maya')` titles are ["If a seizure starts", "Log what happens", "Starting a shift"]; family, other and undefined give ["See how Maya’s doing", "Maya’s Emergency info"] ("uses the family rows when there's no answer"). Timeline: a joiner sees "Welcome to Maya’s circle" and not Getting started; after "Got it" the card is gone (also after remount) and Getting started can show; "isn't shown to whoever started the circle"; rows call `onEmergency`, `onLog`, and scroll to the handoff card / timeline (`scrollIntoView` called); with no handoff card the Starting a shift row is text, not a button.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

### Task 5: Seizure tip and Help screen

**Files:**
- Create: `src/components/SeizureTip.jsx`, `src/screens/Help.jsx`, `src/screens/Help.test.jsx`, `src/components/SeizureTip.test.jsx`
- Modify: `src/components/BottomBar.jsx`, `src/components/AppNav.jsx` (More row "Help"), `src/App.jsx` (route `help`; decide `showTip`), `src/styles.css`, `src/styles.test.js`

**Interfaces:**
- Consumes: Task 4 `welcomeRows`, `isTipSeen`, `markTipSeen`, `isWelcomeHidden`.
- Produces: `BottomBar` prop `tip: boolean` and `onTipClose()`; the tip renders inside the nav, above the Seizure button. `<Help person onEmergency onLog onClose />` (onClose = Back).

- [ ] **Step 1: Failing tests:** the tip shows with `role="status"` and the exact text; × , Escape, and tapping Seizure each call `onTipClose` (Seizure also still calls `onSeizure`); App-level rule as a pure function `showSeizureTip({ screen, sheetOpen, welcomeShowing, seen }) -> boolean` in `involvement.js`: true only for `screen === 'home'`, no sheet, no welcome card, not seen ("shows only on Home"). Help lists both row sets, the tip text, and a "Seizure types" button that opens `SeizureInfo`. Styles test: the `.seizure-tip` block uses rem, `font-size` ≥ 0.875rem, its close button `min-height: var(--tap)`, and no `animation`/`transition`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.

### Task 6: Verify, browser check, deploy

- [ ] `npx vitest run && npm run test:rules && npm run build && npm audit --omit=dev --audit-level=moderate` → all green, 0 vulnerabilities.
- [ ] Playwright on localhost: start a demo (browser 1), read its code from Invite, join with it in a fresh browser context (browser 2) as Other "Teacher", then as Caregiver in a third; check People labels, the welcome card rows and actions, Got it, the tip's order and three ways to close, Help; at 390px and 320px, light and dark; no sideways overflow; tip text contrast ≥ 4.5:1; the tip's box doesn't overlap the Seizure button's box. End every demo in `finally`.
- [ ] Final whole-change review (fresh reviewer, most capable model), one fix pass.
- [ ] Deploy: `npx firebase deploy --only firestore:rules`, then `npx firebase deploy --only hosting`.
