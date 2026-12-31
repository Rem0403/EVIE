import { MAYA } from '../lib/demoPeople.js';
import { addEntriesBatch } from './entries.js';
import { updateCircle } from './circles.js';
import { addResource } from './resources.js';
import { addGoal } from './goals.js';
import { addQuestion } from './questions.js';
import { demoQuestions } from '../lib/questions.js';

// A made-up person's entries (lib/demoPeople.js), plus their care plan, resources, goals and
// questions for the doctor where the circle has none yet. All of it is on this phone at once; the promise is
// for the server having the week and the care plan.
export async function seedDemo(circle, me, { hasResources = false, hasGoals = false, hasQuestions = false, person = MAYA } = {}) {
  const now = Date.now();
  const entries = person.entries(now, me);
  if (!hasGoals) {
    const goals = person.goals.map((g) => ({
      ...g, id: addGoal(circle.id, { ...g, createdAt: now, createdBy: me.uid, createdByName: me.name }),
    }));
    entries.push(...person.practice(now, me, goals));
  }
  const saves = [addEntriesBatch(circle.id, entries)];
  if (!circle.meds?.length && !circle.profile) saves.push(updateCircle(circle.id, person.carePlan));
  if (!hasResources) for (const r of person.resources(now, me)) addResource(circle.id, r);
  if (!hasQuestions) for (const q of demoQuestions(person.questions, now, me)) addQuestion(circle.id, q);
  await Promise.all(saves);
}
