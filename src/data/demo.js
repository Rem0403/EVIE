import { MAYA } from '../lib/demoPeople.js';
import { addEntriesBatch } from './entries.js';
import { updateCircle } from './circles.js';
import { addResource } from './resources.js';
import { addGoal } from './goals.js';

// A made-up person's entries (lib/demoPeople.js), plus their care plan, resources and goals where the
// circle has none yet.
export async function seedDemo(circle, me, { hasResources = false, hasGoals = false, person = MAYA } = {}) {
  const now = Date.now();
  const entries = person.entries(now, me);
  if (!hasGoals) {
    const goals = person.goals.map((g) => ({
      ...g, id: addGoal(circle.id, { ...g, createdAt: now, createdBy: me.uid, createdByName: me.name }),
    }));
    entries.push(...person.practice(now, me, goals));
  }
  await addEntriesBatch(circle.id, entries);
  if (!circle.meds?.length && !circle.profile) await updateCircle(circle.id, person.carePlan);
  if (!hasResources) for (const r of person.resources(now, me)) addResource(circle.id, r);
}
