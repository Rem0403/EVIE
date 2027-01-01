# EVIE brand guidelines

How EVIE looks, sounds and describes itself. The app, the pitch deck, the README and any future site follow this. The tokens themselves live in `src/styles.css`, which is the single source for colors; this guide explains how to use them.

## 1. Who EVIE is for

Families caring for someone with **epilepsy who is autistic**, often a person who can't describe a seizure or say what's wrong. The users are the caregivers: parents, siblings, grandparents, paid caregivers and respite workers. Many are tired, some are mid-crisis when they open the app, and most were told about a diagnosis and then left to work everything out alone.

## 2. Positioning and messages

**One line:** EVIE helps a family care for someone who can't track their own epilepsy.

**Pitch:** Epsy helps a person track their epilepsy. EVIE helps a family care for someone who can't track it themselves: from the seizure, to the doctor, to finding support.

**Short description (about 25 words):** EVIE is one shared, private record for everyone caring for an autistic person with epilepsy. Log seizures, share doses and handoffs, and bring a clear summary to the doctor.

**Key messages**

| Message | Proof in the app |
|---|---|
| Everyone who cares for them sees the same thing | One care circle, live updates, "who's with them now", who gave each dose |
| It helps in the moment | One-tap seizure timer, 5-minute alert, emergency info over the timer |
| It turns logging into answers | Care summary with patterns, PDF for the neurologist |
| It understands autism, not only epilepsy | Behavior logs with what came before and what helped; behavior-before-seizure pattern |
| It points families to real help | Support list and a Start here guide checked against official sources |
| It's private | No accounts to hack, circles can't be found, video stays on the phone, no ID numbers stored |

**What we never claim:** that EVIE diagnoses, predicts or prevents seizures, that a pattern means a cause, or that it replaces a doctor, a seizure plan or official records (such as EVV timesheets).

## 3. Voice

EVIE sounds like a calm, experienced friend who has done this before.

| Trait | Means | Do | Don't |
|---|---|---|---|
| **Calm** | Steady, even in a crisis | "Stay with them, and note what you see." | "EMERGENCY!!", "Act now!" |
| **Plain** | Short everyday words; one idea per sentence | "Was rescue medication given?" | "Indicate whether pharmacological intervention occurred." |
| **Warm** | Kind, never cutesy | "Taking over? Let everyone know you're with Maya." | "Yay! 🎉 You're a super caregiver!" |
| **Honest** | Says what it knows and what it doesn't | "Patterns are observations from logged data, not medical advice." | "Poor sleep caused 3 seizures." |
| **Respectful** | Uses the words the community prefers; neutral about disability | "autistic", "person with epilepsy", "non-speaking", "self-injury", "meltdown" | "suffers from", "victim", "normal kids", "handicapped", "high/low-functioning" |

**Disability language.** Most autistic adults prefer identity-first words ("autistic", "autistic person"), while the epilepsy community mostly uses person-first words ("person with epilepsy"). EVIE's defaults follow that. A circle can change how the person is described in their profile, and the app uses the family's choice everywhere after that. When unsure, use the person's name.

**Tone by moment**

| Moment | Tone | Example |
|---|---|---|
| During a seizure | Few words, direct, steady | "5 minutes. Follow the seizure plan. If there isn't one, call emergency services now." |
| Logging | Friendly, quick, everything optional | "Anything that might have set it off?" |
| Errors | What happened, then what to do; never blame | "Couldn't save the photo on this phone. The note is saved without it." |
| Medical or program facts | Factual, sourced, with a disclaimer | "US programs. Rules vary by state…" |
| Empty states | Say it's empty, nothing more | "Nothing saved yet." |
| Privacy and limits | Clear and direct about why | "Please don't save ID numbers… Everyone in the circle can see them." |

**Writing rules**
- **Titles only.** No line under a title, button or menu row saying what it does; if the title isn't clear, change the title. What may sit there: real information (a dose, a date, "Still to add: allergies"), why something can't be used, errors, and safety or privacy wording, in as few words as possible.
- Sentence case for every title, button and label ("Care plan", not "Care Plan").
- Buttons say what happens: "Save seizure", "Take over", "Start seizure".
- No exclamation marks and no emoji in the interface.
- **Capitals:** ALL CAPS is used in exactly two places: the EVIE wordmark and the circle join code. Nowhere else.
- Address the caregiver as "you" and the person as "they/them" or by name.
- Mark optional fields "(optional)"; never make a stressed person guess.
- Times as "8:00 AM", durations as "1m 20s", dates as "Sep 28".
- Spelling is US English ("color", "favor").

**Word list**

| Use | Instead of |
|---|---|
| care circle | group, account, team |
| caregiver | user, carer |
| seizure plan | protocol, action plan (unless quoting a doctor) |
| rescue medication | emergency drug |
| medication (label), med (only on tight chips) | drug, pill |
| care summary | report, export, doctor report |
| handoff, take over | shift change, check in |
| support, resources | services directory |
| non-speaking, uses AAC | non-verbal, mute |
| autistic, autistic person (default) | person with autism, suffers from autism |

## 4. Visual identity

**Style.** Plain and useful first. EVIE should look like a well-made health tool, not a wellness concept. Our references are public-service design systems built for stressed people: the NHS service manual and the GOV.UK Design System (`alphagov/govuk-frontend`). Use them for patterns like cards, error messages and forms. EVIE's own character comes from real content, the purple seizure signal and calm motion, not decoration.

Avoid the template look: no gradients, no glass or blur effects, no bento grids, no pastel icon circles, no big soft shadows, no stock illustrations or mascots.

**Color: a neutral app with one purple signal.** Purple is the epilepsy awareness color (Purple Day, March 26), so purple means seizure and only seizure: seizure entries, the seizure card and, on Lavender, the Start seizure button and its timer (the other palettes give those their own color). The rest of the app is a warm neutral, so the purple stands out. Gold ("Au") is the autism color that many autistic advocates prefer; EVIE uses it for follow-ups and for things due. We deliberately avoid the red/yellow/blue/green puzzle-ribbon colors and any puzzle-piece imagery, which many autistic people reject.

All values are tokens in `src/styles.css`. Contrast rules, in both themes:
- Text is at least 4.5:1 on what it sits on (WCAG 1.4.3). Text on a color block is always full white or near-black.
- Outlines, chip borders, focus rings, icons and the active nav marker are at least 3:1 against what's next to them (WCAG 1.4.11). A thin tinted outline on a tinted card often fails this, so check it.
- Shadows and dimming use `--shadow-ink`, the palette's own ink in light mode (near-black in dark mode), never pure black. A test fails if a rule hard-codes a color instead of a token.

| Role | Token | Light / dark | Use |
|---|---|---|---|
| Page, card | `--bg`, `--surface` | warm off-white / near-black (set per palette) | Layout |
| Text, secondary | `--text`, `--muted` | #15121c, #5a5468 / #f4f2f8, #aaa3bb | All copy |
| Start seizure | `--cta` / `--on-cta` | White on #7a3fc0 (Lavender), #2b6fb8 (Soft blue), #35805a (Sage), #b8478c (Soft pink); near-black on tan #bf9b6b (Cream), with Stop outlined in `--cta-line`; the same in light and dark | The Start seizure button; Stop and the opening screen match it. The timer and the questions after it use a tint of it, with `--accent` for the time, bar and steps |
| Hero block | `--hero` / `--on-hero` | deep neutral ink / white text (set per palette) | Who's with them, only while someone is |
| Type tints | `--seizure-card`, `--sleep-card`, `--med-card` | light tints / deep tints, outline at 3:1 | Seizures, Sleep and Medications cards |
| Gold | `--gold` | #e8c15a, dark text | Follow-ups; a dose that's due; active nav item (with a shape marker, not color alone) |
| Emergency | `--danger-fill` | #b3261e, white text | The Emergency info card, always red |
| Entry types | `--seizure`, `--med`, `--sleep`, `--behavior`, `--note`, `--handoff` | per theme | Icons, labels, chip dots and card tints |

Note: the hero block is no longer purple, so purple is never used for anything that isn't a seizure. Tokens marked "set per palette" need new values in `styles.css`; check each one for 4.5:1 text and 3:1 outlines before shipping.

**Palettes.** More → Appearance offers Warm neutral (default), Lavender, Soft blue, Sage and Soft pink, each in light and dark. (In the app today: Lavender is still the default, plus Cream, a cream page with a warm charcoal accent that turns cream in dark mode. Earth was removed on 2026-12-12.) They are a matter of taste: we don't claim any color lowers stress. A palette changes the page, cards, secondary text, links, the hero card, the nav bar, the Start seizure button, and the timer and questions it opens. The purple of saved seizure entries, the emergency red, gold and the entry-type colors never change, so their meaning is the same for everyone in the circle. Every combination must pass the contrast rules above; re-check all 10 when any token changes.

Rules: at most one hero block per screen. The Seizures, Sleep and Medications cards take a light tint of their entry type's color with an outline in that color, so each card matches its timeline entries; other cards stay neutral. Color is always paired with an icon or words. Purple is only ever the seizure color. The timeline's activity calendar gives each day a dot for every kind of entry (seizures get a short bar, so they show without their color), or shades days in the color of the one kind filtered. Unfiltered years are shaded in neutral ink. Each shaded day's number sits on a small card-colored badge, so it reads at 4.5:1 on every shade, color and theme.

**Type.** **Lexend** everywhere, with no serif fonts anywhere in the app. We chose it because its letters are clear and widely spaced, and it reads well at small sizes. We don't claim it is proven to help any group read better; the research on "accessible fonts" is mixed. It's bundled with the app (about 40 KB, no Google request, cached for offline use) and falls back to Verdana, then Arial.
- **No serifs, italics, thin weights or decorative fonts.** Weights stay between 400 and 700.
- **No negative letter-spacing.** Body line height is 1.5.
- **No small all-caps.** Labels are in sentence case, at 14px (0.875rem) or larger.
- **Sizes are in rem**, so they follow the phone's text size setting. Screen titles 2.125rem (34px) bold, section titles 1.25rem (20px) bold, card values 1.75rem (28px) bold, card labels 0.9375rem (15px) semibold.
- **Text must scale.** Every screen still works with text at 200%: nothing is cut off or overlaps, and content scrolls instead of shrinking (WCAG 1.4.4 and 1.4.10).
- **The running seizure timer fills one screen.** Cancel top left, away from Stop; the time in a card tinted with the palette's color (purple on Lavender) with a bar that fills toward 5 minutes, one line of guidance and the "Started earlier?" adjustments in the middle; Stop and Emergency info at the bottom, under the thumb. At default text size it fits without scrolling on the smallest supported iPhone, alert included. At larger text sizes it may scroll, but Stop and Emergency info stay pinned at the bottom.
- **Each question after Stop fits one screen too,** with small cards on every phone: names only, 48px tall, seizure types two across (the i guide describes them). On tiny screens or with larger text or zoom, the screen measures itself and tightens until it fits (`lib/useFitScreen.js`). At very large text it scrolls instead of hiding answers. One question per step, never all four on one page: together they're over two screens tall. Save keeps its own corner, away from Skip and Next, and tap targets stay at least 44px.
- **The seizure timer uses Verdana/Arial.** Lexend's digits vary in width, so a ticking clock in Lexend jiggles; Verdana's and Arial's are fixed-width.
- **The PDF uses Helvetica.**

**Layout.** A screen is ordered by what matters right now, not by a fixed grid. Home, top to bottom:
1. Header: the circle's icon and the screen title ("Maya's day"), plus a Schedule button. The EVIE name isn't repeated inside the app.
2. Who's with them (the hero block), only while someone is.
3. Anything due, such as a dose: big and gold.
4. The last seizure, if any today.
5. Everything else as plain one-line rows, each tappable as a whole with a small chevron.

A card's size follows its state: a dose that's due is big; everything already logged shrinks to one line. On phones Home's cards are compact (10px by 14px padding, 8px gaps, 24px numbers) and a card's action sits beside its title rather than on its own line, so what matters now fits on about one screen. The Care summary's cards are compact on phones too (8px by 12px padding, 22px numbers); print keeps its own layout. Every other page uses 10px by 14px card padding on phones; buttons and fields never shrink. A choice of more than about six inside a repeated card (a contact's role) is a menu, not chips. The emergency card is always red. The timeline is centered, and its filter chips are neutral with a small colored dot (there's no "All" chip; tapping a selected chip clears it).

**Navigation.** A bottom nav bar holds at most five items, with Start seizure as the one round button, a raised 80px circle in the middle that never moves. The lit button widens to show its name, centered under its icon. It is the only round button on any screen. The nav stays visible above every sheet and preview, so Start seizure is always one tap away; tapping the nav closes any open sheet.

**Shape and space.** 12px radius for cards, 8px for inputs; pills for chips and buttons; no shadows on cards (use a 1px outline at 3:1 instead). Tabs (switching views on one screen, like the Care summary's 7/30/90 days, or Appearance mode System / Light / Dark) are a pill track with a dark highlight on the selected tab. Chips are for filters and form choices. 16px card padding; 12px gaps; touch targets 48px minimum, 64px for Start seizure and emergency. The one exception is the calendar's day cells: 48px on phones 390px wide and up, a little smaller only on the narrowest phones, where the day card's ‹ › buttons reach every day at full size.

**Form fields.** Text in fields is at least 16px (1rem). iPhone Safari zooms the whole page in when a smaller field is tapped, and because EVIE never reloads between screens, that zoom would stay on every screen after it.

**Icons.** Font Awesome Free Solid icons (CC BY 4.0), from the official `@fortawesome/free-solid-svg-icons` package, drawn as inline SVG, sitting next to their label and filled in the type color, with no colored circle behind them. Arrows and checkmarks are icons too, never typed characters (no ←, ↗ or ✓ in the text). A circle's icon is one of 24 calm Font Awesome symbols in dark ink, never an emoji. The seizure mark (a brain with a lightning bolt) is EVIE's own. Medication is capsules, sleep a moon, behavior a hand holding a heart (not the puzzle piece), goals a bullseye, handoff a handshake. No logos from other apps.

**Screen readers, keyboard and switch access.**
- Every icon-only button has a text label (`aria-label`). Decorative icons are hidden from screen readers.
- Every control shows a clear focus ring at 3:1, and focus moves in reading order.
- When a sheet opens, focus moves into it; when it closes, focus returns to what opened it.
- The seizure timer doesn't announce every second. It announces when it starts, at each full minute, and at the 5-minute alert.
- Toasts and saved/error messages are announced (`aria-live="polite"`; errors during a seizure use `assertive`).
- Charts in the Care summary have a text version of the same numbers.

**Gestures.** Every gesture is a shortcut, never the only way (WCAG 2.5.1 and 2.5.7):
- Swiping sideways moves between Home and the Care summary (not when the swipe starts on something that scrolls sideways itself). The Care summary is also one tap away in the nav.
- Bottom sheets can be dragged down to close, and always have a visible Close button.
- Toasts can be swiped away, and always have a Dismiss button.
- On the timeline calendar, swiping sideways moves between months (or years); in a day's entries it moves to the previous or next day with entries. Both have ‹ › buttons too, and these swipes never switch screens.

**Motion and safety.** Nothing flashes or pulses; the 5-minute alert is a steady color; no sounds. Motion is slow enough to notice but calm, with no bounce or overshoot: press feedback 140ms, things changing on screen 320ms, things that slide (sheets, tab and nav highlights) 400ms, all with a plain ease. These are set as `--dur-press`, `--dur` and `--dur-slide` in `styles.css`, and all are off under reduced motion.
- Timeline days fade in as they scroll into view and each day's heading stays pinned. In-app jumps (a stat down to the timeline, Home back to the top) use the browser's own smooth scroll. EVIE never takes over ordinary scrolling.
- Switching pages shows still placeholder shapes in the new page's layout for 350ms, with no shimmer, pulse or slide. The seizure timer and Emergency info open at once, with no placeholder. On the timer, the round Seizure button grows into Stop and the card rises in (400ms); the clock is already running and Stop already works. The Home header stays pinned.
- A day's entries open in a card that unfolds from the middle of the screen (`--dur-slide`) and folds closed (`--dur`). Calendar months and years swap with a short fade; nothing slides.
- Numbers just show; nothing counts up, since a count ticking from 0 on a medical screen is briefly wrong.
- Logging something shows a toast with Undo. It stays until it's dismissed or the caregiver does something else, not on a short timer, so a tired or interrupted caregiver can still undo it (WCAG 2.2.1). Undo is also available from the entry itself.
- Support's Start here sections open one at a time with a plain height ease (320ms) and the chevron turns with it. The tapped header stays put while a section above it closes.
- Loading shows three dots rising and falling in turn (1.4s cycle, movement only, never a brightness change), with a text label; they hold still under reduced motion.

**Logo.** The welcome screen shows "EVIE" as a flat title in the seizure purple, with what it stands for underneath in plain gray (Event Video & Information Exchange), then one sentence and the two choices. No per-letter colors, icon bullets or logo tile. Inside the app the name isn't repeated; the home header starts with the circle's icon. The app icon is the brain and bolt in white on the seizure purple (`public/icon.svg`, with PNGs for phones and a simpler `favicon.svg` for browser tabs). The link preview (`og.png`) uses it too.

**Mockups and screenshots.** Show real-looking content: a realistic day of logs, a dose that's due, a handoff. Never lorem ipsum, never perfect round numbers, never stock photos of smiling families.

## 5. Content rules that are part of the brand

- Medical and program facts only say what their cited sources say, with a disclaimer.
- Patterns describe what was logged together, never causes.
- Claims about EVIE's own design (fonts, colors) follow the same rule: no claim we can't source.
- No ID numbers (Social Security, Medicaid) anywhere.
- The caregiver schedule is the family's plan, not a timesheet (EVV).
- Demo data uses made-up names and 555 phone numbers.

## 6. Accessibility checklist before shipping a screen

- [ ] Text 4.5:1, outlines and icons 3:1, in both themes and every palette
- [ ] Works with text at 200% and with VoiceOver on
- [ ] Every gesture has a tap alternative
- [ ] Every icon button has a label; focus ring visible
- [ ] Nothing flashes; motion off under reduced motion
- [ ] Touch targets 48px+ (64px for Start seizure and emergency)
- [ ] Purple used only for seizures