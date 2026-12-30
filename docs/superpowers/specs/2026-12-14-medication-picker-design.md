# Medication picker: search, both names, and a strength slider

2026-12-14. The user asked for a large list of common medicine names, with both scientific (generic) and brand names, and for a slider for common strengths. This is project A of four; the others are onboarding (B), adding a medication from a photo (C), and dose reminders and update alerts (D). C builds on this list.

## Decisions (settled with the user)
- **Dose = strength + how many.** A slider picks a strength the medicine actually comes in; − / + picks how many. EVIE shows the total ("2 × 500 mg = 1000 mg").
- **Both names.** A picked medicine is saved as the picked name plus the other one: "Keppra (levetiracetam)", or "levetiracetam (Keppra)" if the generic was picked. A generic with no brand shows the generic name alone.
- **The whole list, in the app.** All current medicines from NLM's RxTerms, shipped with EVIE and loaded on first use, not a hand-picked subset (a missing medicine is worse than a slightly larger download) and not a live lookup (that would need a connection and send search words to NLM).
- **Slider style:** beui.dev's Range Slider, Stepped variant (a dot at each stop, the value snaps to them), rebuilt in plain CSS on a native range input. Calm motion: no bounce.
- **Nothing new is stored.** The picker fills the existing `name` and `dose` text fields, which stay editable. No Firestore rules change.

## 1. The medicine list
- **Source:** RxTerms, from the U.S. National Library of Medicine (NLM), release 202612, file `RxTerms202612.txt` (pipe-separated). It is derived from RxNorm's NLM-created content. RxNorm's terms of service state that its normalized names "may be freely distributed and copied", with acknowledgement requested (section 5).
- **Size, measured:** 21,400 rows. 20,334 remain after dropping rows with `SUPPRESS_FOR` or `IS_RETIRED` set, as NLM advises. That gives 9,422 distinct `DISPLAY_NAME`s, such as "KEPPRA (Oral Pill)" or "levETIRAcetam (Oral Liquid)". Brand rows have `BRAND_NAME` set, in capitals.
- **Build script:** `scripts/build-medicines.mjs` (Node, run by hand, not part of `npm run build`) turns the file into `src/data/medicines.json`. Each entry holds:
  - `name`: the medicine name without the route. Brands are converted from capitals to title case ("KEPPRA" becomes "Keppra"); generic names keep NLM's casing ("levETIRAcetam") lowered to normal ("levetiracetam").
  - `form`: the route text, e.g. "Oral Pill" or "Oral Liquid".
  - `brand`: true or false.
  - `other`: for a brand, its generic name from `FULL_GENERIC_NAME`, with strength and form removed. For a generic, up to 3 brand names that share its `GENERIC_RXCUI`.
  - `strengths`: each strength from `STRENGTH` and `NEW_DOSE_FORM`, parsed into `{ amount, unit, per, perUnit, form, text }` where the pattern allows ("500 mg Tab" gives amount 500, unit mg; "500 mg/5ml" gives per 5, perUnit ml). Anything else ("0.5% Gel", "300-62.5 mg") keeps only `text`.
  - The whole file carries `version: "RxTerms 202612"`.
- **Loading:** `import('../data/medicines.json')` runs the first time a medication field is focused. Vite gives the file a hashed asset name, and EVIE's service worker already caches `/assets/` files, so it works offline after first use. While it loads, the field works as plain text.
- **Refreshing:** rerun the script against a newer RxTerms release. The README explains how. The version is shown with the credit (section 5).

## 2. Search
- **Where:** the medication name field in setup's medications step and in the care plan (`MedsEditor`), and in Quick log → Medication (`QuickLog`).
- **Matching:**
  - Suggestions appear after 2 or more characters, ignoring capitals and accents.
  - Order: names that start with the text, then names containing it. Brand and generic names match both ways ("keppra" finds Keppra; "levet" finds levetiracetam and, through `other`, its brands).
  - At most 8 suggestions. Each shows the name, its form and its other name, e.g. "Keppra · Oral Pill · levetiracetam".
- **Epilepsy and autism medicines first:** a short hand list in `src/lib/medicines.js` sorts these to the top within each group:
  - levetiracetam, valproate/divalproex, lamotrigine, oxcarbazepine, carbamazepine, lacosamide, topiramate, zonisamide, clobazam, clonazepam, diazepam, midazolam, cannabidiol
  - risperidone, aripiprazole, guanfacine, clonidine, melatonin
- **Not in the list:** the last suggestion is always "Use '…' as typed". Typing without picking behaves exactly as it does today.
- **Keyboard and screen readers:** the field is a combobox listbox. ↑ and ↓ move, Enter picks, Escape closes. The number of suggestions is announced. Each row is 48px tall.

## 3. Dose: strength + how many
Shown under the name once a medicine is picked. Kinds of medicine:
- **Tablets, capsules, chewables, dissolving tablets** (unit of mg or mcg, a solid form):
  - **Strength:** the slider (section 4), with one stop per strength, in ascending order.
  - **How many:** − and + in steps of ½, from ½ to 10, starting at 1.
  - **Readout:** "2 × 500 mg = 1000 mg".
  - **Saved dose:** "1000 mg (2 × 500 mg tablets)". For exactly one, just "500 mg".
- **Liquids** (a strength per ml, such as "500 mg/5ml"):
  - **Strength:** the slider.
  - **Amount:** an ml number field (0.5 to 100, in steps of 0.5).
  - **Readout:** "5 ml = 500 mg". Saved dose: "500 mg (5 ml of 500 mg/5 ml)".
- **Everything else** (gels, sprays, kits, patches, strength given only as text):
  - **Strength:** the slider (or just the text if there's one), with no amount.
  - **Saved dose:** the strength text, e.g. "10% spray".
- **A single strength:** shown as text, with no slider.
- **"Other dose"** clears the picker and focuses the plain dose field.
- **Safety:**
  - EVIE never proposes a dose; the amount always starts at 1, or 5 ml.
  - A muted line under the picker reads "Use the dose on the prescription label."
  - The saved text stays editable.

## 4. The strength slider (inspired by beui.dev's Range Slider, Stepped)
*Changed 2026-12-30: the looks, touch and motion below were replaced; see "The dose sliders" in `docs/DECISIONS.md`.*

- **Built on** `<input type="range">` with `min=0`, `max=stops-1`, `step=1`. The value is the stop's position, so uneven strengths (25, 50, 100, 200 mg) are evenly spaced. This gives the browser's own slider role, keyboard support (arrows, Home and End, Page Up and Down) and screen-reader support.
- **`aria-valuetext`** is the strength text ("500 mg"). The label reads "Strength for Keppra".
- **Looks:**
  - A track with a dot at each stop, in the Stepped variant's style, with each strength labelled under its dot. With more than 6 stops, only the first, last and selected stops are labelled.
  - The selected stop's label is bold.
  - A plain round thumb, not the bar-style thumb. Colors use tokens (`--accent` fill, `--fill` track).
- **Touch:** the hit area is 48px tall, padded out from the thin track (from the Bubble variant), with no sideways scrolling. − and + buttons beside the slider step one stop, so dragging is never required (WCAG 2.5.7).
- **Motion:** the thumb moves straight to the stop, with no bounce or spring. A 140ms (`--dur-press`) color change on the selected label, and nothing under reduced motion.

## 5. Credit, disclaimer and privacy
- **Privacy page, new list item:**
  - NLM's requested statement: "This product uses publicly available data courtesy of the U.S. National Library of Medicine (NLM), National Institutes of Health, Department of Health and Human Services; NLM is not responsible for the product and does not endorse or recommend this or any other product."
  - Then "Medicine list: RxTerms, December 2026. It may not include the newest medicines; you can always type a name." (NLM asks redistributors to say when data may not be current.)
  - Then NLM's disclaimer: "It is not the intention of NLM to provide specific medical advice… NLM urges you to consult with a qualified physician for medical advice."
- **No NLM name or logo anywhere else.** Nothing implies endorsement.
- **Search stays on the phone;** nothing typed is sent anywhere.

## 6. Accessibility and style
- **Sizes:** rem throughout, labels at 0.875rem or larger, and touch targets 48px.
- **Colors:** tokens only (the existing styles test enforces this), with contrast at 4.5:1 for text and 3:1 for the track, dots and thumb in every palette and theme.
- **No new motion** beyond section 4.

## 7. Testing
- **`src/lib/medicines.test.js`:**
  - Strength parsing ("500 mg Tab", "500 mg/5ml", "0.5% Gel", "300-62.5 mg").
  - Name formatting (brand to title case, generic to lowercase, "Keppra (levetiracetam)" and "levetiracetam (Keppra)").
  - Search ranking (prefix before contains, the priority list, brand and generic both ways, ignoring capitals and accents, and the cap of 8).
  - Dose text (whole, ½, liquid ml to mg, text-only strengths).
- **Build script:** tested on a small sample file (suppressed and retired rows dropped, fields mapped).
- **Component tests:** the picker in `MedsEditor` and `QuickLog` (search, pick, slider by keyboard, − and +, "Use as typed", "Other dose", and the saved name and dose); the slider's `aria-valuetext`; the combobox keyboard.
- **Styles test:** the new rules use tokens and rem.
- **In the browser (localhost, demo circle):** Keppra tablets (four strengths), Diastat (a gel), a levetiracetam liquid, an unknown name typed in, at 390px and 320px, in light and dark.

## Out of scope
- Adding a medication from a photo (project C).
- Dose reminders and update alerts (project D).
- Interaction, allergy or maximum-dose warnings (medical advice).
- Supplements beyond what RxTerms lists ("Use as typed" covers them).
- Updating the list automatically (it is refreshed by hand with the script).
