import { buildDemoWeek, DEMO_CARE_PLAN, DEMO_GOALS, DEMO_QUESTIONS, demoGoalPractice, demoResources } from './demoWeek.js';
import { demoEntries, demoPersonResources, demoPractice } from './demoBuild.js';
import { DEFAULT_EMERGENCY_NUMBER, guessEmergencyNumber } from './emergencyNumber.js';

// The made-up people "Try a demo" chooses from. Names, contacts and 555 numbers are invented; the
// conditions, medicines and goals are ones families really live with. Doses are meant to be ordinary ones
// for someone of that age (Evie's for a child of about 35 kg). They're samples, never advice. `about` is the line on the demo banner.
//
// nights: usual bedtime and wake time, and the poor nights by days ago. moments: always happen,
// [days ago, time, entry]. extras: a few are picked each time. handoffs: who's with them.
// questions: for the doctor, still to ask.
// goals: the usual time, how it's going (demoBuild.js), and any days ago it can't have been tried.
const seizure = (seizureType, durationSec, rest = {}) => ({ type: 'seizure', seizureType, durationSec, ...rest });
const behavior = (kind, note, rest = {}) => ({ type: 'behavior', kind, note, ...rest });
const sideEffect = (effects, note, rest = {}) => ({ type: 'sideeffect', medName: 'Keppra (Levetiracetam)', effects, note, ...rest });
const goodDay = (note) => behavior('good_day', note);
const memo = (note) => ({ type: 'note', note });
const goal = (title, area, time, trend, rest = {}) => ({ title, area, status: 'active', details: '', workingWith: '', time, trend, ...rest });
const ask = (text) => ({ text });
const med = (name, dose, times, purpose, notes = '') => ({ name, dose, times, purpose, notes });
const contact = (name, role, phone, doctorType) => ({ name, role, ...(doctorType && { doctorType }), phone });
const shift = (name, days, start, end, note = '') => ({ name, days, start, end, note });
const WEEKDAYS = [1, 2, 3, 4, 5];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const fenix = {
  key: 'fenix', name: 'Fenix', about: 'Fenix, 6. Autism, uses a talking tablet.', icon: 'rocket', iconColor: 'blue',
  meds: [med('Melatonin', '1 mg', ['19:30'], 'sleep', 'Half an hour before bed')],
  profile: {
    diagnoses: ['autism', 'sleep_problems'], diagnosisOther: '', communication: 'aac',
    helps: 'His tablet always charged and in reach. Swinging, firm hugs when he asks, his train book.',
    avoid: 'Unlocked doors: he runs toward water. If he’s missing, call 911 and check the pond first.',
    allergies: 'Peanuts',
    rescuePlan: 'He has never had a seizure. If he does: time it, turn him on his side and call 911.',
    routine: 'Bus at 7:40. Speech on Tuesdays. Same three dinners, then bath, melatonin and two books.',
    contacts: [contact('Mama', 'family', '555-0113'), contact('Dr. Osei (pediatrician)', 'doctor', '555-0127'), contact('Ms. Tran (speech)', 'therapist', '555-0131')],
  },
  schedule: [
    shift('Mama', WEEKDAYS, '06:00', '08:00', 'Breakfast and the bus'),
    shift('Ms. Tran (speech)', [2], '15:30', '16:30', 'Speech at home'),
    shift('Papa', WEEKDAYS, '17:00', '20:30', 'Dinner, bath, bed'),
    shift('Tía Elena', [6], '09:00', '15:00', 'Park and lunch'),
    shift('Mama', [0], '08:00', '18:00'),
  ],
  nights: { bed: '20:15', wake: '06:20', poor: { 7: ['22:40', '04:30'], 3: ['23:10', '05:00'] } },
  moments: [
    [8, '17:20', behavior('meltdown', 'Haircut. The clippers were too loud, so we stopped halfway.', { before: ['sensory'], helped: ['removed', 'comfort'], length: '15to30', intensity: 'severe' })],
    [7, '15:50', behavior('meltdown', 'Tablet battery died and he couldn’t tell us what he wanted.', { before: ['upset', 'tired'], helped: ['comfort'], length: '5to15', intensity: 'moderate' })],
    [5, '16:30', behavior('other', 'Ran for the gate at the park. I caught him in time, and I’ve asked about a lock.')],
    [3, '07:15', behavior('meltdown', 'Up since 5. A different bus driver today.', { before: ['routine', 'tired'], helped: ['space'], length: '5to15', intensity: 'moderate' })],
    [1, '16:00', goodDay('Asked for the swing on his tablet, all by himself.')],
  ],
  extras: [
    [6, '18:10', memo('Ate two bites of scrambled egg. First new food since summer.')],
    [4, '12:15', memo('Teacher says he sat with the group for all of story time.')],
    [2, '10:30', goodDay('Splash pad with his cousin. Wore his headphones and stayed an hour.')],
    [9, '19:00', memo('New pajamas have a tag. Cut it out before tomorrow.')],
    [4, '17:45', behavior('anxious', 'Fireworks next door. Hid under the table.', { before: ['sensory'], helped: ['quiet'], length: '15to30', intensity: 'mild' })],
  ],
  handoffs: [
    { day: 1, from: '17:00', note: 'Good afternoon at the park. Tablet is on the charger.' },
    { day: 0, from: '06:30', until: '15:00', note: 'Slept well. Shoes are by the door.' },
  ],
  goals: [
    goal('Ask for a break on his tablet', 'communication', '16:00', 'improving', { workingWith: 'Ms. Tran (speech)', details: 'Counts if he taps “break” before he gets upset.' }),
    goal('Use the toilet after breakfast', 'daily_living', '07:05', 'early', { details: 'Sit for two minutes with his train book. No pressure.' }),
    goal('Try one bite of a new food', 'other', '18:00', 'steady', { details: 'Touching or smelling it counts as with help.' }),
    goal('Hold hands in the parking lot', 'regulation', '15:20', 'improving', { status: 'met' }),
  ],
  questions: [ask('Could a swim class make him safer near water, or is it too soon?'), ask('Is melatonin fine to keep using every night?')],
  resources: [
    { name: 'Occupational therapy', category: 'medical', status: 'waitlisted', phone: '555-0166', nextStep: 'Ask if there are any cancellations', due: 0, note: 'About four months’ wait.' },
    { name: 'Project Lifesaver', category: 'services', status: 'want', url: 'https://projectlifesaver.org/', nextStep: 'Ask if our sheriff’s office has tracking bracelets', due: 4 },
    { name: 'Sensory-friendly movie mornings', category: 'community', status: 'using', note: 'First Saturday of the month. Lights up, sound down.' },
  ],
};

const nathan = {
  key: 'nathan', name: 'Nathan', about: 'Nathan, 34. Epilepsy, lives on his own.', icon: 'music', iconColor: 'gold',
  meds: [med('Lamotrigine (Lamictal)', '150 mg', ['08:00', '20:00'], 'seizures', 'Never stop it suddenly. Rash: call the doctor the same day')],
  profile: {
    diagnoses: ['epilepsy'], diagnosisOther: 'Memory trouble after seizures', communication: 'speaks',
    helps: 'Speak calmly and tell him what happened. He’s confused for about 15 minutes, then wants quiet.',
    avoid: 'Driving, ladders, baths (showers only) and locking the bathroom door.',
    allergies: 'None known',
    rescuePlan: 'Staring or wandering: stay with him and guide him away from the street. Longer than 5 minutes, or two in a row: Nayzilam as prescribed, and call 911.',
    routine: 'Works 9 to 5 at the print shop. Pillbox filled on Sundays.',
    contacts: [contact('Denise (sister)', 'family', '555-0118'), contact('Dr. Whitfield (neurology)', 'doctor', '555-0123', 'neurologist'), contact('Ray (upstairs)', 'other', '555-0136')],
  },
  schedule: [
    shift('Denise', WEEKDAYS, '19:45', '20:30', 'Calls about the evening dose'),
    shift('Ray', [6], '10:00', '12:00', 'Groceries'),
    shift('Denise', [0], '12:00', '16:00', 'Lunch, fill the pillbox'),
  ],
  nights: { bed: '23:00', wake: '07:00' },
  missed: [
    { day: 7, med: 'lamotrigine (Lamictal)', slot: '20:00', note: 'Worked late, pillbox was at home' },
    { day: 3, med: 'lamotrigine (Lamictal)', slot: '20:00', note: 'Fell asleep on the couch' },
  ],
  moments: [
    [9, '21:15', seizure('focal', 50, { triggers: ['stress'], note: 'Metallic taste first, then he lost about a minute. He was on his own and wrote it down after.' })],
    [6, '10:20', seizure('focal', 85, { triggers: ['missed_med'], note: 'At work. He was picking at his sleeve and didn’t answer. A coworker sat with him.' })],
    [2, '16:30', seizure('focal', 70, { triggers: ['missed_med'], note: 'At the bus stop. He missed his bus, so Ray picked him up.' })],
    [6, '18:30', behavior('anxious', 'Worried about losing his job. He talked it through with Denise.', { before: ['upset'], helped: ['space'], length: 'gt30', intensity: 'moderate' })],
    [1, '12:00', memo('Asked Dr. Whitfield’s office about a once-a-day version, since evenings are the ones he misses.')],
  ],
  extras: [
    [8, '19:00', memo('Phone alarm set for 8 PM, plus a second pillbox at work.')],
    [5, '20:30', goodDay('Band practice, first time in a month.')],
    [4, '13:00', memo('Boss is fine with him using the back room after a seizure.')],
    [1, '19:00', goodDay('Cooked for Denise and the kids.')],
    [8, '09:30', memo('Medical ID bracelet arrived.')],
  ],
  handoffs: [],
  goals: [
    goal('Take the evening dose without a call', 'daily_living', '20:10', 'improving', { skip: [7, 3], workingWith: 'Denise', details: 'Counts if the pillbox is empty before Denise calls.' }),
    goal('Write down each aura as it happens', 'learning', '21:30', 'steady', { workingWith: 'Dr. Whitfield', details: 'Time, what it felt like, what he was doing.' }),
    goal('Tell one coworker what to do in a seizure', 'social', '12:30', 'improving', { status: 'met' }),
  ],
  questions: [ask('Can the memory trouble after a seizure be helped?'), ask('Is it safe for me to cook on the stove alone?')],
  resources: [
    { name: 'Vocational rehabilitation', category: 'jobs', status: 'waitlisted', url: 'https://rsa.ed.gov/about/states', nextStep: 'Send the form about job accommodations', due: 0 },
    { name: 'Reduced-fare paratransit', category: 'services', status: 'using', phone: '555-0171', note: 'Book the day before.' },
    { name: 'Epilepsy support group for adults', category: 'community', status: 'want', url: 'https://www.epilepsy.com/', nextStep: 'Join the online one on Thursday', due: 3 },
  ],
};

const carleigh = {
  key: 'carleigh', name: 'Carleigh', about: 'Carleigh, 15. Epilepsy and anxiety.', icon: 'art', iconColor: 'pink',
  meds: [
    med('Keppra (Levetiracetam)', '1,000 mg', ['07:15', '19:15'], 'seizures', 'Watch her mood on this one'),
    med('Zoloft (Sertraline)', '50 mg', ['07:15'], 'anxiety'),
  ],
  profile: {
    diagnoses: ['epilepsy', 'anxiety'], diagnosisOther: 'Juvenile myoclonic epilepsy', communication: 'speaks',
    helps: 'Sleep. Being asked, not told. A friend who knows staying with her.',
    avoid: 'Late nights, skipped breakfast, strobe lights, swimming without someone watching.',
    allergies: 'Amoxicillin',
    rescuePlan: 'Arm jerks alone: sit her down and let them pass. Full seizure over 5 minutes, or a second one: Nayzilam as prescribed, and call 911.',
    routine: 'Up at 6:45 on school days. Jerks are worst in the first hour after waking.',
    contacts: [contact('Mom', 'family', '555-0104'), contact('Dr. Haddad (neurology)', 'doctor', '555-0119', 'neurologist'), contact('Nurse Bell (school)', 'school', '555-0147')],
  },
  schedule: [
    shift('Mom', WEEKDAYS, '06:30', '07:45', 'Meds and a ride to school'),
    shift('Nurse Bell (school)', WEEKDAYS, '08:00', '15:00', 'Has the rescue spray'),
    shift('Abuela', WEEKDAYS, '15:30', '18:30'),
    shift('Dad', [0, 6], '09:00', '21:00', 'Weekends at Dad’s'),
  ],
  nights: { bed: '22:15', wake: '06:45', poor: { 6: ['02:00', '06:30'], 1: ['01:20', '06:30'] } },
  missed: [{ day: 8, med: 'Keppra (levetiracetam)', slot: '19:15', note: 'At a game, pills were at Dad’s' }],
  moments: [
    [6, '07:05', seizure('tonic-clonic', 95, { triggers: ['poor_sleep'], note: 'The morning after a sleepover. It started with jerks, then a full seizure, and she bit her tongue.' })],
    [4, '07:25', seizure('unknown', 5, { triggers: ['period'], note: 'Arm jerks at breakfast, dropped her spoon. Awake the whole time.' })],
    [1, '07:05', seizure('unknown', 8, { triggers: ['poor_sleep', 'stress'], note: 'Jerks while brushing her hair. Up late studying.' })],
    [2, '20:30', behavior('anxious', 'Chemistry test tomorrow. Says she can’t stop worrying about having one in class.', { before: ['upset', 'demand'], helped: ['comfort'], length: 'gt30', intensity: 'moderate' })],
    [6, '12:00', memo('Slept until noon, headache and sore. Missed school.')],
    [9, '06:50', { type: 'medchange', medName: 'Keppra (Levetiracetam)', change: 'changed', from: '750 mg', to: '1,000 mg', note: 'Dr. Haddad raised it after last month’s seizure.' }],
    [7, '16:40', sideEffect(['sleepy'], 'Asleep on the couch by four.', { intensity: 'mild' })],
    [3, '18:20', sideEffect(['sleepy', 'mood'], 'Snapped at everyone at dinner, then said she was sorry.', { intensity: 'moderate' })],
  ],
  extras: [
    [9, '16:30', goodDay('Finished her painting for the art show.')],
    [3, '17:00', behavior('shutdown', 'Didn’t want to talk after school. Someone had asked about the seizure.', { before: ['social'], helped: ['space'], length: 'gt30' })],
    [5, '16:00', memo('She told two friends what to do if it happens, and they took it well.')],
    [4, '20:00', memo('Phone now charges in the kitchen after 10. Her idea.')],
    [7, '15:30', goodDay('Went to the pool with Dad watching.')],
  ],
  handoffs: [
    { day: 1, from: '15:30', note: 'Jerks this morning, nothing since. Early night tonight please.' },
    { day: 0, from: '06:45', until: '15:00', note: 'Slept eight hours. Took both pills with breakfast.' },
  ],
  goals: [
    goal('Take her own pills on school days', 'daily_living', '07:20', 'improving', { details: 'Counts if nobody had to remind her.' }),
    goal('Lights out by 10:30 on school nights', 'regulation', '22:30', 'steady'),
    goal('Ask the neurologist one question herself', 'communication', '17:00', 'early', { workingWith: 'Mom', details: 'Practice at home. She wants to ask about driving.' }),
    goal('Use her breathing exercise before a test', 'regulation', '08:10', 'improving', { workingWith: 'school counselor' }),
  ],
  questions: [ask('Could the Keppra be affecting my mood?'), ask('How long without a seizure before I can learn to drive?')],
  resources: [
    { name: '504 plan', category: 'school', status: 'waitlisted', phone: '555-0150', nextStep: 'Send the neurologist’s letter to the school', due: 0, note: 'Later start for tests, and no penalty for seizure days.' },
    { name: 'Teen epilepsy group', category: 'community', status: 'want', url: 'https://www.epilepsy.com/', nextStep: 'Ask Carleigh if she’d like to try it', due: 6 },
    { name: 'Counseling at the teen clinic', category: 'medical', status: 'using', phone: '555-0159', note: 'Every other Wednesday.' },
  ],
};

const noelle = {
  key: 'noelle', name: 'Noelle', about: 'Noelle, 12. Rett syndrome, uses eye gaze.', icon: 'dove', iconColor: 'lavender',
  meds: [
    med('Levetiracetam (Keppra)', '500 mg (5 ml)', ['08:00', '20:00'], 'seizures', 'By feeding tube, flush after'),
    med('Miralax (Polyethylene glycol 3350)', '17 g', ['16:00'], 'constipation', 'Mixed in water, by tube'),
  ],
  profile: {
    diagnoses: ['rett', 'epilepsy'], diagnosisOther: 'Scoliosis, feeding tube', communication: 'aac',
    helps: 'Give her ten seconds to answer with her eyes. Music, her stander by the window.',
    avoid: 'Being rushed, or being talked about as if she isn’t there. Long car rides without a stretch.',
    allergies: 'Latex',
    rescuePlan: 'She has breath-holding spells that aren’t seizures: stay calm, they pass in under a minute. A seizure over 5 minutes: call 911.',
    routine: 'Tube feeds at 8, 12, 4 and 8. Stander after school. Turned twice overnight.',
    contacts: [contact('Mom', 'family', '555-0106'), contact('Dr. Acheampong (neurology)', 'doctor', '555-0125', 'neurologist'), contact('Kira (nurse)', 'caregiver', '555-0139')],
  },
  schedule: [
    shift('Mom', EVERY_DAY, '06:30', '08:30', 'Feed, meds, dressed'),
    shift('School nurse', WEEKDAYS, '08:45', '14:45', 'Midday feed'),
    shift('Kira (nurse)', WEEKDAYS, '15:00', '19:00', 'Stander, stretches, feed'),
    shift('Dad', [0, 6], '10:00', '18:00'),
    shift('Kira (nurse)', [2, 5], '22:00', '06:00', 'Overnight'),
  ],
  nights: { bed: '21:00', wake: '06:45', poor: { 6: ['23:30', '04:40'] } },
  moments: [
    [8, '19:10', seizure('focal', 55, { note: 'Eyes pulled left, right hand stiff. Tired after.' })],
    [3, '18:40', seizure('focal', 75, { triggers: ['illness'], note: 'During her evening feed. Paused the pump.' })],
    [7, '17:30', behavior('anxious', 'Crying and arching. She hadn’t had a bowel movement in three days, and was better once she did.', { before: ['pain'], helped: ['other'], length: 'gt30', intensity: 'severe' })],
    [5, '10:20', memo('Breath-holding spell at school, about 30 seconds. Not a seizure, per Dr. Acheampong.')],
    [2, '16:20', goodDay('Picked her own song with her eyes, three times in a row.')],
  ],
  extras: [
    [9, '15:40', memo('Her back brace is rubbing on the left hip, so we added padding.')],
    [6, '12:00', behavior('anxious', 'Up most of the night, hands wringing hard today.', { before: ['tired'], helped: ['comfort', 'quiet'], length: '15to30', intensity: 'mild' })],
    [4, '16:30', goodDay('25 minutes in the stander, laughing at the dog.')],
    [1, '18:00', memo('Her weight is up a little and the dietitian is happy.')],
    [1, '11:00', goodDay('Answered her teacher in front of the whole class.')],
  ],
  handoffs: [
    { day: 1, from: '15:00', note: 'Good day at school. Bowels moved this morning.' },
    { day: 0, from: '06:45', until: '14:45', note: 'Slept through. Brace on at 8.' },
  ],
  goals: [
    goal('Answer yes or no with her eyes', 'communication', '16:15', 'improving', { workingWith: 'speech therapist', details: 'Wait ten seconds. Looking at the card counts.' }),
    goal('Stand for 20 minutes in her stander', 'movement', '15:30', 'steady', { workingWith: 'Kira (nurse)' }),
    goal('Take ten steps in her walker', 'movement', '16:50', 'early', { workingWith: 'physical therapist' }),
    goal('Choose her outfit from two', 'daily_living', '07:10', 'improving', { status: 'met' }),
  ],
  questions: [ask('How do we tell breath-holding from a seizure at night?'), ask('Could her levetiracetam dose need to change as she grows?')],
  resources: [
    { name: 'International Rett Syndrome Foundation', category: 'parent', status: 'using', url: 'https://www.rettsyndrome.org/' },
    { name: 'Wheelchair van grant', category: 'services', status: 'waitlisted', phone: '555-0168', nextStep: 'Send two quotes for the ramp', due: 0 },
    { name: 'Spine clinic', category: 'medical', status: 'using', phone: '555-0144', nextStep: 'Next X-ray', due: 9, note: 'Every six months.' },
  ],
};

const kane = {
  key: 'kane', name: 'Kane', about: 'Kane, 19. Autism and ADHD, first job.', icon: 'mountain', iconColor: 'earth',
  meds: [
    med('Concerta (Methylphenidate XR)', '36 mg', ['07:30'], 'ADHD', 'With breakfast. Not after noon'),
    med('Melatonin', '3 mg', ['22:00'], 'sleep'),
  ],
  profile: {
    diagnoses: ['autism', 'adhd', 'anxiety'], diagnosisOther: '', communication: 'speaks',
    helps: 'Plans in writing. Straight answers. Time alone after work before anyone asks how it went.',
    avoid: 'Last-minute changes, phone calls, sarcasm, being touched on the shoulder.',
    allergies: 'Shellfish',
    rescuePlan: 'He has never had a seizure. If he does: time it, turn him on his side and call 911.',
    routine: 'Works at the garden center Tuesday to Friday, 10 to 2. Bus 14.',
    contacts: [contact('Dad', 'family', '555-0102'), contact('Priya (job coach)', 'caregiver', '555-0133'), contact('Dr. Novak', 'doctor', '555-0128')],
  },
  schedule: [
    shift('Dad', WEEKDAYS, '07:00', '08:30'),
    shift('Priya (job coach)', [2, 4], '10:00', '12:00', 'At the garden center'),
    shift('Mom', WEEKDAYS, '17:30', '21:00', 'Dinner'),
    shift('Uncle Theo', [6], '11:00', '16:00', 'Hiking'),
    shift('Dad', [0], '10:00', '20:00'),
  ],
  nights: { bed: '22:45', wake: '07:10', poor: { 8: ['02:15', '07:10'], 4: ['01:45', '07:10'] } },
  moments: [
    [7, '14:40', behavior('shutdown', 'His shift was swapped without warning. Didn’t speak until dinner.', { before: ['routine', 'demand'], helped: ['space', 'quiet'], length: 'gt30' })],
    [5, '09:25', behavior('anxious', 'The bus was 20 minutes late. Texted Dad instead of going home.', { before: ['routine'], helped: ['other'], length: '15to30', intensity: 'moderate' })],
    [4, '13:00', behavior('meltdown', 'A customer yelled at him. He left the floor and came back after a break.', { before: ['social', 'tired'], helped: ['removed', 'space'], length: '5to15', intensity: 'moderate' })],
    [2, '14:20', goodDay('Worked the whole shift, and helped someone pick a tree.')],
  ],
  extras: [
    [9, '18:30', memo('Made a grocery list with Mom and stuck to the budget.')],
    [6, '15:00', goodDay('Six miles with Uncle Theo.')],
    [3, '19:00', memo('Manager will text schedule changes the day before.')],
    [1, '20:15', memo('Gaming group went well. Wants to go again.')],
    [8, '16:00', behavior('anxious', 'Up until 2 thinking about work.', { before: ['tired', 'upset'], helped: ['quiet'], length: '15to30', intensity: 'mild' })],
  ],
  handoffs: [{ day: 1, from: '17:30', note: 'Long day at work. Give him an hour.' }],
  goals: [
    goal('Take the bus to work alone', 'daily_living', '09:20', 'improving', { workingWith: 'Priya (job coach)', details: 'Including the walk from the stop.' }),
    goal('Ask his manager for help', 'communication', '11:30', 'steady', { workingWith: 'Priya (job coach)', details: 'In person or by text, before leaving the floor.' }),
    goal('Cook one dinner a week', 'daily_living', '18:00', 'improving'),
    goal('Get up with his own alarm', 'daily_living', '07:25', 'improving', { status: 'met' }),
    goal('Learn to drive', 'learning', '16:00', 'early', { status: 'paused', details: 'His choice. Back to it in spring.' }),
  ],
  questions: [ask('Could the Concerta be keeping him up at night?'), ask('What should he do if he forgets the morning dose?')],
  resources: [
    { name: 'Vocational rehabilitation', category: 'jobs', status: 'using', url: 'https://rsa.ed.gov/about/states', note: 'Pays for the job coach until June.' },
    { name: 'Supported decision-making agreement', category: 'legal', status: 'want', url: 'https://supporteddecisions.org/about-supported-decision-making/', nextStep: 'Read it through with Kane', due: 2 },
    { name: 'SSI review at 18', category: 'legal', status: 'waitlisted', url: 'https://www.ssa.gov/', nextStep: 'Send the last two pay stubs', due: 0 },
  ],
};

const laurie = {
  key: 'laurie', name: 'Laurie', about: 'Laurie, 72. Epilepsy after a stroke.', icon: 'seedling', iconColor: 'gold',
  meds: [
    med('Levetiracetam (Keppra)', '500 mg', ['08:00', '20:00'], 'seizures'),
    med('Eliquis (Apixaban)', '5 mg', ['08:00', '20:00'], 'preventing another stroke', 'Blood thinner. Don’t skip'),
    med('Atorvastatin (Lipitor)', '40 mg', ['20:00'], 'cholesterol'),
  ],
  profile: {
    diagnoses: ['epilepsy'], diagnosisOther: 'Stroke, atrial fibrillation, trouble finding words', communication: 'some_words',
    helps: 'Short questions, one at a time. Let her finish. Point, draw, or offer two choices.',
    avoid: 'Finishing her sentences, loose rugs, the stairs alone.',
    allergies: 'Sulfa drugs',
    rescuePlan: 'Seizure over 5 minutes, or if she hits her head (she’s on a blood thinner): call 911. A drooping face or new weakness could be another stroke: call 911 straight away.',
    routine: 'Garden after breakfast, rest at 1, exercises at 3.',
    contacts: [contact('Carol (daughter)', 'family', '555-0111'), contact('Dr. Banerjee (neurology)', 'doctor', '555-0126', 'neurologist'), contact('Joan (home aide)', 'caregiver', '555-0135')],
  },
  schedule: [
    shift('Joan (home aide)', [1, 3, 5], '08:00', '13:00', 'Meds, shower, lunch'),
    shift('Adult day center', [2, 4], '09:00', '15:00', 'Van comes at 8:40'),
    shift('Carol (daughter)', WEEKDAYS, '17:30', '21:00', 'Dinner and evening meds'),
    shift('Ben (grandson)', [6], '10:00', '16:00'),
    shift('Carol (daughter)', [0], '09:00', '21:00'),
  ],
  nights: { bed: '21:45', wake: '06:50', poor: { 6: ['23:30', '04:15'] } },
  missed: [{ day: 7, med: 'atorvastatin (Lipitor)', slot: '20:00', note: 'Ran out, refill picked up the next day' }],
  moments: [
    [8, '15:10', seizure('focal', 110, { note: 'Right arm jerking, awake but couldn’t speak. Dr. Banerjee’s office knows.' })],
    [5, '10:40', seizure('focal', 60, { triggers: ['illness'], note: 'Same as last time, shorter.' })],
    [5, '14:00', memo('Urine infection found at the clinic. Antibiotics started, not a sulfa one.')],
    [4, '16:30', behavior('anxious', 'Couldn’t find the word for “garden” and cried. Drawing it helped.', { before: ['upset'], helped: ['comfort', 'space'], length: '15to30', intensity: 'moderate' })],
    [1, '11:15', goodDay('Said all four grandchildren’s names.')],
  ],
  extras: [
    [9, '09:30', memo('Planted beans with her right hand, slowly.')],
    [7, '14:00', goodDay('Sang along to every song at the day center.')],
    [3, '15:20', memo('Blood pressure 128 over 76.')],
    [2, '12:30', memo('She tripped on the hall rug but didn’t fall. The rug is gone now.')],
    [6, '13:30', behavior('other', 'Muddled this afternoon, and she was up at 4 AM. Keeping an eye out for an infection.')],
  ],
  handoffs: [
    { day: 1, from: '17:30', note: 'Good day. Ankles a bit swollen, feet are up.' },
    { day: 0, from: '08:00', until: '13:00', note: 'Took all her morning pills. Walker is by the bed.' },
  ],
  goals: [
    goal('Name five things in the kitchen', 'communication', '10:00', 'improving', { workingWith: 'speech therapist', details: 'Give the first sound if she’s stuck. That’s with help.' }),
    goal('Button her cardigan with her right hand', 'daily_living', '08:30', 'early', { workingWith: 'occupational therapist' }),
    goal('Walk to the garden gate with her walker', 'movement', '15:00', 'steady'),
  ],
  questions: [ask('Is she safe to garden on her own?'), ask('Which signs mean a seizure, and which mean another stroke?')],
  resources: [
    { name: 'Area Agency on Aging', category: 'services', status: 'waitlisted', url: 'https://eldercare.acl.gov/', nextStep: 'Ask about respite for Carol', due: 0 },
    { name: 'Stroke support group', category: 'community', status: 'using', note: 'Second Tuesday, at the hospital.' },
    { name: 'Health care power of attorney', category: 'legal', status: 'want', nextStep: 'Book the notary with Laurie', due: 5 },
  ],
};

const trent = {
  key: 'trent', name: 'Trent', about: 'Trent, 27. Autism, epilepsy, group home.', icon: 'ball', iconColor: 'blue',
  meds: [
    med('Depakote (Valproate)', '500 mg', ['08:00', '20:00'], 'seizures', 'Swallow whole, with food'),
    med('Risperidone (Risperdal)', '1 mg', ['20:00'], 'irritability', 'Weight checked monthly'),
  ],
  profile: {
    diagnoses: ['autism', 'epilepsy', 'intellectual_disability'], diagnosisOther: '', communication: 'non_speaking',
    helps: 'Picture schedule, a five-minute warning, soccer on TV. His helmet if he starts hitting his head.',
    avoid: 'Crowding him, several staff talking at once, changing the plan without showing him.',
    allergies: 'Codeine',
    rescuePlan: 'His seizures are mostly in his sleep. Turn him on his side and stay. Over 5 minutes, or a second one: Valtoco as prescribed, and call 911.',
    routine: 'Day program Monday to Thursday. Checked every 30 minutes overnight.',
    contacts: [contact('House manager', 'caregiver', '555-0130'), contact('Yvonne (mother)', 'family', '555-0115'), contact('Dr. Kowalski (neurology)', 'doctor', '555-0122', 'neurologist')],
  },
  schedule: [
    shift('Tasha (day staff)', EVERY_DAY, '07:00', '15:00'),
    shift('Luis (evening staff)', EVERY_DAY, '15:00', '23:00', 'Evening meds'),
    shift('Awake night staff', EVERY_DAY, '23:00', '07:00', 'Checks every 30 minutes'),
  ],
  nights: { bed: '21:30', wake: '06:30', poor: { 8: ['22:00', '03:50'], 6: ['23:15', '04:30'] } },
  moments: [
    [8, '03:15', seizure('tonic-clonic', 120, { duringSleep: true, note: 'Heard on the monitor. On his side the whole time.' })],
    [3, '04:20', seizure('tonic-clonic', 100, { duringSleep: true, note: 'Wet the bed. Slept until 9.' })],
    [9, '17:10', behavior('self_injury', 'Hitting the left side of his face at dinner.', { before: ['pain'], helped: ['nothing'], length: '15to30', intensity: 'severe' })],
    [7, '17:20', behavior('self_injury', 'Left side of his face again, and pushed his plate away. Could be a tooth.', { before: ['pain', 'hungry'], helped: ['comfort'], length: '15to30', intensity: 'severe' })],
    [5, '14:00', memo('The dentist found a cracked molar on the left and fixed it today.')],
    [4, '12:20', behavior('meltdown', 'Day program van was late.', { before: ['routine', 'demand'], helped: ['space'], length: '5to15', intensity: 'mild' })],
    [1, '18:15', goodDay('Finished dinner. No hitting since the dentist.')],
  ],
  extras: [
    [8, '10:00', memo('Tired after last night. Stayed home from day program.')],
    [6, '16:00', memo('Yvonne visited. They watched the match together.')],
    [2, '11:00', goodDay('Scored twice in the yard.')],
    [2, '19:00', memo('New photo cards added: “dentist” and “mouth hurts”.')],
    [1, '09:30', memo('Blood drawn for his Depakote level.')],
  ],
  handoffs: [
    { day: 1, from: '15:00', note: 'Good shift. Picture schedule is set for tomorrow.' },
    { day: 0, from: '07:00', until: '15:00', note: 'Quiet night, no seizures. Program van at 9.' },
  ],
  goals: [
    goal('Point to where it hurts', 'communication', '13:00', 'improving', { workingWith: 'Tasha (day staff)', details: 'On the body picture or on himself.' }),
    goal('Wait two minutes with the timer', 'regulation', '17:00', 'steady', { workingWith: 'Luis (evening staff)' }),
    goal('Brush his teeth with one reminder', 'daily_living', '20:20', 'early', { details: 'Soft brush on the left side for now.' }),
    goal('Choose dinner from two pictures', 'daily_living', '16:30', 'improving'),
  ],
  questions: [ask('Could his jaw or a tooth be why he hits his face?'), ask('Do the overnight checks need to be every 30 minutes?')],
  resources: [
    { name: 'Dentist for adults with disabilities', category: 'medical', status: 'using', phone: '555-0157', nextStep: 'Check-up for the new filling', due: 8 },
    { name: 'Special Olympics soccer', category: 'community', status: 'want', url: 'https://www.specialolympics.org/', nextStep: 'Get the health form signed', due: 0 },
    { name: 'Guardianship review', category: 'legal', status: 'waitlisted', phone: '555-0164', nextStep: 'Yvonne to bring last year’s papers', due: 6 },
  ],
};

const callie = {
  key: 'callie', name: 'Callie', about: 'Callie, 9. Absence epilepsy and ADHD.', icon: 'star', iconColor: 'gold',
  meds: [med('Ethosuximide (Zarontin)', '250 mg', ['07:30', '19:00'], 'absence seizures', 'With food, it upsets her stomach')],
  profile: {
    diagnoses: ['epilepsy', 'adhd'], diagnosisOther: 'Childhood absence epilepsy', communication: 'speaks',
    helps: 'Repeat what she missed without making a fuss. Movement breaks.',
    avoid: 'Swimming or climbing without an adult right there. Telling her off for “daydreaming”.',
    allergies: 'None known',
    rescuePlan: 'Absences are over in seconds: stay near and log it. If one goes past 5 minutes, or she has a full convulsion: call 911.',
    routine: 'School 8:15 to 2:45, then after-school club. Reading at 7:15.',
    contacts: [contact('Baba', 'family', '555-0105'), contact('Dr. Sorensen (neurology)', 'doctor', '555-0124', 'neurologist'), contact('Mr. Diaz (teacher)', 'school', '555-0148')],
  },
  schedule: [
    shift('Baba', WEEKDAYS, '06:45', '08:15', 'Breakfast, meds, school run'),
    shift('Mr. Diaz (teacher)', WEEKDAYS, '08:15', '14:45', 'Tallies absences in class'),
    shift('After-school club', WEEKDAYS, '14:45', '17:30'),
    shift('Mama', EVERY_DAY, '17:30', '20:30'),
    shift('Baba', [0, 6], '09:00', '17:30'),
  ],
  nights: { bed: '20:45', wake: '06:50', poor: { 6: ['23:15', '05:00'] } },
  missed: [{ day: 5, med: 'ethosuximide (Zarontin)', slot: '19:00', note: 'Threw up after dinner' }],
  moments: [
    [9, '09:20', seizure('absence', 10, { note: 'Stopped mid-sentence reading aloud.' })],
    [9, '10:45', seizure('absence', 8)],
    [7, '09:40', seizure('absence', 12, { note: 'Mr. Diaz saw it: eyelids fluttering.' })],
    [6, '08:50', seizure('absence', 15, { triggers: ['poor_sleep'] })],
    [6, '13:30', seizure('absence', 9, { triggers: ['poor_sleep'] })],
    [4, '10:15', seizure('absence', 11, { triggers: ['missed_med'], note: 'Missed the instructions for the quiz.' })],
    [2, '16:10', seizure('absence', 7, { note: 'At club, in the middle of a game.' })],
    [8, '17:00', memo('Dr. Sorensen: keep counting for two weeks, then talk about the dose.')],
    [4, '16:00', behavior('anxious', 'Upset about the quiz. Thinks she’s “bad at school”.', { before: ['upset'], helped: ['comfort'], length: '15to30', intensity: 'mild' })],
  ],
  extras: [
    [8, '15:30', goodDay('Goalkeeper at club. Saved three.')],
    [3, '18:30', memo('No absences seen all day.')],
    [1, '15:00', goodDay('Read a whole chapter to her brother.')],
    [5, '12:00', memo('Mr. Diaz will hand her written instructions from now on.')],
    [2, '18:45', behavior('meltdown', 'Homework, right after club.', { before: ['demand', 'tired'], helped: ['space'], length: '5to15', intensity: 'mild' })],
  ],
  handoffs: [
    { day: 1, from: '17:30', note: 'No absences seen at club. Hungry!' },
    { day: 0, from: '07:00', until: '08:15', note: 'Slept well, took her medicine with toast.' },
  ],
  goals: [
    goal('Read for ten minutes without a break', 'learning', '19:20', 'improving', { workingWith: 'Mr. Diaz (teacher)' }),
    goal('Finish her morning checklist', 'daily_living', '07:45', 'steady', { details: 'Teeth, bag, water bottle, shoes.' }),
    goal('Say “I missed that, can you repeat it?”', 'communication', '11:00', 'early', { workingWith: 'Mr. Diaz (teacher)' }),
  ],
  questions: [ask('Will she grow out of these?'), ask('Can she have extra time on tests because of the absences?')],
  resources: [
    { name: '504 plan', category: 'school', status: 'using', phone: '555-0151', note: 'Written instructions and extra time.' },
    { name: 'Reading tutor', category: 'school', status: 'waitlisted', phone: '555-0160', nextStep: 'Ask about the Tuesday spot', due: 0 },
    { name: 'One-to-one swim lessons', category: 'community', status: 'want', nextStep: 'Tell them about the absences first', due: 4 },
  ],
};

const evie = {
  key: 'evie', name: 'Evie', about: 'Evie, 11. Lennox–Gastaut, drop seizures.', icon: 'dog', iconColor: 'green',
  meds: [
    med('Banzel (Rufinamide)', '400 mg', ['08:00', '20:00'], 'seizures', 'With food'),
    med('Clobazam (Onfi)', '10 mg', ['08:00', '20:00'], 'seizures'),
  ],
  profile: {
    diagnoses: ['lennox_gastaut', 'epilepsy', 'intellectual_disability'], diagnosisOther: '', communication: 'some_words',
    helps: 'Helmet on whenever she’s standing. Sit at her level. Her dog, Canela.',
    avoid: 'Hard floors without the helmet. Any food outside her ketogenic diet, even medicine syrups with sugar.',
    allergies: 'None known',
    rescuePlan: 'Drops: check her head and mouth, then log it. Any seizure over 5 minutes, or drops that keep coming: Valtoco as prescribed, and call 911.',
    routine: 'Weighed meals at 7:30, 12 and 6. Swipe her VNS magnet when a seizure starts.',
    contacts: [contact('Mami', 'family', '555-0107'), contact('Dr. Feldman (neurology)', 'doctor', '555-0120', 'neurologist'), contact('Keto dietitian', 'doctor', '555-0145')],
  },
  schedule: [
    shift('Mami', EVERY_DAY, '06:30', '08:30', 'Weigh breakfast, meds'),
    shift('Ms. Grant (school aide)', WEEKDAYS, '08:30', '15:00', 'One to one'),
    shift('Papi', WEEKDAYS, '15:30', '21:00', 'Keto dinner, meds'),
    shift('Rosa (respite)', [6], '09:00', '14:00'),
    shift('Papi', [0], '09:00', '21:00'),
  ],
  nights: { bed: '20:45', wake: '06:40', poor: { 5: ['22:30', '03:40'] } },
  moments: [
    [9, '08:40', seizure('atonic', 3, { note: 'Head drop getting off the bus. Helmet on.' })],
    [7, '14:10', seizure('atonic', 4, { note: 'Dropped to her knees in gym.' })],
    [5, '05:10', seizure('tonic-clonic', 340, { triggers: ['poor_sleep'], rescue: { name: 'Valtoco', dose: '10 mg', after: 5 }, note: 'Swiped the magnet twice, no change. Valtoco at 5 minutes, called 911. Home by lunch.' })],
    [5, '16:30', seizure('atonic', 2, { triggers: ['poor_sleep'] })],
    [3, '17:20', seizure('atonic', 3, { triggers: ['other'], note: 'She cut her chin but didn’t need stitches. Helmet was off for her bath.' })],
    [1, '12:50', seizure('atonic', 3)],
    [3, '18:30', memo('Someone gave her a cookie yesterday, and her ketones are low tonight. I told the dietitian.')],
    [4, '16:15', behavior('meltdown', 'Wanted the other kids’ snack.', { before: ['hungry', 'social'], helped: ['removed', 'comfort'], length: '5to15', intensity: 'moderate' })],
  ],
  extras: [
    [8, '16:30', goodDay('Walked Canela around the block, helmet on.')],
    [6, '19:00', memo('She tried the avocado pancake and loved it.')],
    [2, '10:00', memo('Ketones back where the dietitian wants them.')],
    [2, '17:00', goodDay('A whole day without a drop.')],
    [6, '15:45', memo('Chair with sides arrived for the classroom.')],
  ],
  handoffs: [
    { day: 1, from: '15:30', note: 'One drop at lunch, no injury. Dinner is weighed and in the fridge.' },
    { day: 0, from: '06:45', until: '15:00', note: 'Good night. Magnet is on her wristband.' },
  ],
  goals: [
    goal('Put her helmet on when asked', 'daily_living', '08:20', 'improving', { workingWith: 'Ms. Grant (school aide)' }),
    goal('Say or point to “hungry”', 'communication', '15:50', 'steady', { workingWith: 'speech therapist' }),
    goal('Move from chair to couch with one hand held', 'movement', '18:45', 'early', { workingWith: 'physical therapist', details: 'Always with the helmet and someone behind her.' }),
  ],
  questions: [ask('Is it time to talk about the VNS settings?'), ask('Can the rescue plan go to her new aide in writing?')],
  resources: [
    { name: 'LGS Foundation', category: 'parent', status: 'using', url: 'https://www.lgsfoundation.org/' },
    { name: 'New helmet fitting', category: 'medical', status: 'waitlisted', phone: '555-0155', nextStep: 'Call about the insurance approval', due: 0 },
    { name: 'Respite weekend camp', category: 'community', status: 'want', phone: '555-0169', nextStep: 'Ask if they can do a keto menu', due: 5 },
  ],
};

const fromOutline = (p) => ({
  key: p.key, name: p.name, about: p.about, icon: p.icon, iconColor: p.iconColor,
  carePlan: { meds: p.meds, profile: p.profile, schedule: p.schedule },
  goals: p.goals.map(({ time, trend, skip, ...g }) => g),
  entries: (now, me, rand) => demoEntries(p, now, me, rand),
  practice: (now, me, goals, rand) => demoPractice(p, now, me, goals, rand),
  resources: (now, me) => demoPersonResources(p, now, me),
  questions: p.questions,
});

// Maya's week is the same every time: it's the one shown on stage (Load demo week, DEMO.md).
export const MAYA = {
  key: 'maya', name: 'Maya', about: 'Maya, 8. Epilepsy and autism.', icon: 'rainbow', iconColor: 'lavender',
  carePlan: DEMO_CARE_PLAN, goals: DEMO_GOALS,
  entries: buildDemoWeek, practice: demoGoalPractice, resources: demoResources, questions: DEMO_QUESTIONS,
};

export const DEMO_PEOPLE = [MAYA, ...[laurie, nathan, trent, carleigh, noelle, callie, fenix, kane, evie].map(fromOutline)];

// Someone at random, and nobody twice until everyone has been shown. Kept for this visit only, in
// sessionStorage, which ending a demo doesn't clear.
const SEEN = 'evie.demosSeen';
// A made-up person's care plan, with the emergency number where the phone is, so no one trying the demo sees one that
// doesn't work there.
export function demoPlan(person, number = guessEmergencyNumber() || DEFAULT_EMERGENCY_NUMBER) {
  const local = (v) => (typeof v === 'string' ? v.replaceAll(DEFAULT_EMERGENCY_NUMBER, number) : v);
  const profile = Object.fromEntries(Object.entries(person.carePlan.profile).map(([k, v]) => [k, local(v)]));
  return { ...person.carePlan, profile: { ...profile, emergencyNumber: number } };
}

export function pickDemoPerson(rand = Math.random) {
  let seen = [];
  try {
    const saved = JSON.parse(sessionStorage.getItem(SEEN));
    if (Array.isArray(saved)) seen = saved;
  } catch { /* storage off or unreadable: anyone could come up */ }
  let left = DEMO_PEOPLE.filter((p) => !seen.includes(p.key));
  if (!left.length) {
    left = DEMO_PEOPLE.filter((p) => p.key !== seen.at(-1)); // start over, but not with the last one
    seen = [];
  }
  const person = left[Math.floor(rand() * left.length)];
  try {
    sessionStorage.setItem(SEEN, JSON.stringify([...seen, person.key]));
  } catch { /* nothing kept */ }
  return person;
}

// The banner's words for the demo saved on this phone (demos from before there were others were Maya's).
export const demoAbout = (key) => (DEMO_PEOPLE.find((p) => p.key === key) || MAYA).about;
