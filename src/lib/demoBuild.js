import { startOfDay, toLocalInput } from './format.js';

// Turns a demo person's outline (demoPeople.js) into entries, goals' practice and resources, a little
// different every time: doses and bedtimes drift by some minutes, a few everyday moments are drawn
// from a longer list, and goals are practiced on different days. What the outline says always
// happens (seizures, missed doses, short nights) does, so each person's patterns stay the same.

const MIN = 60 * 1000;
const between = (rand, lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

function shuffled(rand, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = between(rand, 0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 'HH:MM' on the day `daysAgo` days before `now`.
function timeAt(now, daysAgo, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(startOfDay(now));
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

// Every entry is signed with your own name: the rules only accept the name you joined with.
const signed = (me) => ({ createdBy: me.uid, createdByName: me.name });
const DAYS = 10;

export function demoEntries(person, now, me, rand = Math.random) {
  const { nights, missed = [], moments, extras = [], pick = 3, handoffs = [], meds } = person;
  const entries = [];
  const add = (entry) => entries.push({ ...signed(me), ...entry });
  const at = (daysAgo, hhmm, drift = 0) => timeAt(now, daysAgo, hhmm) + between(rand, -drift, drift) * MIN;

  for (let d = DAYS - 1; d >= 0; d--) {
    const poor = nights.poor?.[d];
    const [bed, wake] = poor || [nights.bed, nights.wake];
    const bedtime = at(bed < '12:00' ? d : d + 1, bed, poor ? 0 : 20);
    const wakeTime = at(d, wake, poor ? 0 : 10);
    add({ type: 'sleep', occurredAt: wakeTime, bedtime, wakeTime, quality: poor ? 1 : between(rand, 2, 3) });
    for (const med of meds) {
      for (const slot of med.times) {
        const miss = missed.find((m) => m.day === d && m.med === med.name && m.slot === slot);
        const base = { type: 'med', medName: med.name, dose: med.dose, slot };
        if (miss) add({ ...base, occurredAt: at(d, slot), status: 'missed', note: miss.note });
        else add({ ...base, occurredAt: at(d, slot) + between(rand, 0, 20) * MIN, status: 'given' });
      }
    }
  }

  for (const [day, time, entry] of [...moments, ...shuffled(rand, extras).slice(0, pick)]) {
    const { rescue, ...rest } = entry;
    const occurredAt = at(day, time, 8);
    if (rest.type !== 'seizure') {
      add({ occurredAt, ...rest });
      continue;
    }
    // A few seconds either way, but a 5-minute seizure stays one.
    const durationSec = rest.durationSec + between(rand, 0, Math.max(1, Math.round(rest.durationSec * 0.08)));
    add({ triggers: [], clipStatus: 'none', ...rest, occurredAt, durationSec, rescueMedGiven: !!rescue });
    if (rescue) add({ type: 'med', occurredAt: occurredAt + rescue.after * MIN, medName: rescue.name, dose: rescue.dose, status: 'rescue' });
  }

  for (const { day, from, until, note } of handoffs) {
    add({ type: 'handoff', occurredAt: at(day, from), ...(until ? { until: at(day, until) } : {}), note });
  }
  return entries.filter((e) => e.occurredAt <= now).sort((a, b) => b.occurredAt - a.occurredAt);
}

// How likely a try is to go [on their own, with help], at the start of the ten days and at the end.
const TRENDS = {
  early: [[0, 0.3], [0.1, 0.6]],
  improving: [[0.1, 0.6], [0.8, 0.2]],
  steady: [[0.3, 0.5], [0.4, 0.5]],
};

// goals: the person's goals once saved, each with its id. Met and paused ones have older tries only.
export function demoPractice(person, now, me, goals, rand = Math.random) {
  const tries = [];
  for (const goal of goals) {
    const { time, trend, skip = [] } = person.goals.find((g) => g.title === goal.title);
    const oldest = DAYS - 1;
    const newest = goal.status === 'active' ? 0 : 4;
    const days = shuffled(rand, Array.from({ length: oldest - newest + 1 }, (_, i) => newest + i).filter((d) => !skip.includes(d)))
      .slice(0, goal.status === 'active' ? between(rand, 4, 7) : 3).sort((a, b) => b - a);
    for (const [i, day] of days.entries()) {
      const p = (oldest - day) / oldest;
      const [[ownA, helpA], [ownB, helpB]] = TRENDS[trend];
      const own = ownA + (ownB - ownA) * p;
      const roll = rand();
      const last = i === days.length - 1;
      const result = roll < own || (last && goal.status === 'met') ? 'own' : roll < own + helpA + (helpB - helpA) * p ? 'help' : 'not_yet';
      tries.push({
        type: 'goal', occurredAt: timeAt(now, day, time) + between(rand, 0, 25) * MIN, goalId: goal.id, goalTitle: goal.title, result, ...signed(me),
      });
    }
  }
  return tries.filter((e) => e.occurredAt <= now);
}

// due: days from today for the next step.
export function demoPersonResources(person, now, me) {
  const who = me.name;
  return person.resources.map(({ due, ...r }) => ({
    phone: '', url: '', email: '', nextStep: '', note: '', ...r,
    nextDate: due === undefined ? '' : toLocalInput(timeAt(now, -due, '12:00')).slice(0, 10),
    createdBy: me.uid, createdByName: who, updatedAt: now, updatedByName: who,
  }));
}
