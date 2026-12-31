import { useId, useRef, useState } from 'react';
import ChipGroup from '../components/ChipGroup.jsx';
import Icon from '../components/Icon.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { cleanGoal, EMPTY_GOAL, GOAL_AREAS, GOAL_RESULTS, GOAL_STATUS, goalProgress, goalTries, progressText, sortGoals } from '../lib/goals.js';
import { dayLabel, formatTime, labelOf } from '../lib/format.js';
import { showToast } from '../lib/toast.js';
import { addEntry, deleteEntry } from '../data/entries.js';
import { addGoal, updateGoal } from '../data/goals.js';

const TWO_WEEKS = 14 * 24 * 3600 * 1000;
const MAX_DOTS = 14;
const MAX_TRIES = 5; // in a card; the timeline has them all
const SAME_TAP_MS = 700; // a double tap is one try

// Full: on their own. Half: with help. Empty: not yet. A shape, not only a color.
const Dot = ({ result }) => <span className={`goal-dot ${result}`} aria-hidden="true" />;

// What they're working on (new words, asking for help, getting dressed), kept apart from general notes.
// Everything happens here: type a goal to add it, then one tap on its card logs how each try went.
export default function Goals({ circle, me, goals, loading = false, entries, onBack, onEdit, onPractice, onOpen }) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const field = useRef(null);
  const lastTap = useRef(0);

  function add(e) {
    e.preventDefault();
    const [goal, err] = cleanGoal({ ...EMPTY_GOAL, title });
    setError(err || '');
    if (err) return;
    const now = Date.now();
    addGoal(circle.id, { ...goal, createdAt: now, createdBy: me.uid, createdByName: me.name, updatedAt: now, updatedByName: me.name });
    setTitle('');
    field.current.blur(); // the keyboard goes, so the new card shows
  }

  function practice(goal, result) {
    const now = Date.now();
    if (now - lastTap.current < SAME_TAP_MS) return;
    lastTap.current = now;
    const id = addEntry(circle.id, {
      type: 'goal', occurredAt: now, createdBy: me.uid, createdByName: me.name, goalId: goal.id, goalTitle: goal.title, result,
    });
    showToast(`Logged: ${labelOf(GOAL_RESULTS, result).toLowerCase()}`, () => deleteEntry(circle.id, id));
  }

  function setStatus(goal, status) {
    if (status === goal.status) return;
    const save = (s) => updateGoal(circle.id, goal.id, { status: s, updatedAt: Date.now(), updatedByName: me.name });
    save(status);
    showToast(`Goal: ${labelOf(GOAL_STATUS, status).toLowerCase()}`, () => save(goal.status));
  }

  return (
    <section className="stack">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1 className="with-icon type-goal"><Icon name="goal" size={28} />Goals</h1>

      <form className="goal-add" onSubmit={add}>
        <input ref={field} value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} maxLength={120}
          aria-label="New goal" placeholder="New goal, like “tie shoes”" enterKeyHint="done" />
        <button className="btn primary">Add</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}

      {loading && <Skeleton kind="item" count={2} label="Loading goals…" />}
      {!loading && goals.length === 0 && (
        <p className="empty">No goals yet.</p>
      )}

      {sortGoals(goals).map((g) => (
        <GoalCard key={g.id} goal={g} entries={entries} onResult={(r) => practice(g, r)} onStatus={(s) => setStatus(g, s)}
          onEdit={() => onEdit(g.id)} onPractice={() => onPractice(g.id)} onOpen={onOpen} />
      ))}
    </section>
  );
}

function GoalCard({ goal, entries, onResult, onStatus, onEdit, onPractice, onOpen }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const now = Date.now();
  const active = goal.status === 'active';
  const tries = goalTries(entries, goal.id); // newest first
  const recent = tries.filter((t) => t.occurredAt >= now - TWO_WEEKS);
  const about = [goal.area !== 'other' && labelOf(GOAL_AREAS, goal.area), goal.workingWith && `with ${goal.workingWith}`].filter(Boolean).join(' · ');

  return (
    <article className="card goal">
      <h2 className="goal-title">
        <button type="button" aria-expanded={open} aria-controls={open ? panel : undefined} onClick={() => setOpen(!open)}>
          <span>{goal.title}</span>{' '}
          {!active && <span className="goal-tag">{goal.status === 'met' && <Icon name="check" size={14} />}{labelOf(GOAL_STATUS, goal.status)}</span>}
        </button>
      </h2>

      {active && (
        <>
          {recent.length > 0 && (
            <div className="goal-dots">{recent.slice(0, MAX_DOTS).reverse().map((t) => <Dot key={t.id} result={t.result} />)}</div>
          )}
          {tries.length > 0 && (
            <p className="small muted">
              {recent.length
                ? `Last 2 weeks: ${progressText(goalProgress(recent, goal.id)) || recent.length}`
                : `Last practiced ${dayLabel(tries[0].occurredAt, now)}`}
            </p>
          )}
          <div className="goal-results" role="group" aria-label={`Log a try of ${goal.title}`}>
            {GOAL_RESULTS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => onResult(key)}><Dot result={key} />{label}</button>
            ))}
          </div>
        </>
      )}

      {open && (
        <div id={panel} className="goal-more">
          {about && <p className="small muted">{about}</p>}
          {goal.details && <p className="small pre">{goal.details}</p>}
          {tries.length > 0 && (
            <div>
              {tries.slice(0, MAX_TRIES).map((t) => (
                <button key={t.id} type="button" className="goal-try" onClick={() => onOpen(t.id)}>
                  <Dot result={t.result} />{labelOf(GOAL_RESULTS, t.result)}
                  <span className="muted small">{dayLabel(t.occurredAt, now)}, {formatTime(t.occurredAt)}<Icon name="chevron" size={14} /></span>
                </button>
              ))}
            </div>
          )}
          <ChipGroup className="even" options={GOAL_STATUS} value={goal.status} onChange={onStatus} />
          <div className="goal-actions">
            {active && <button type="button" className="btn small" onClick={onPractice}>Other day or note</button>}
            <button type="button" className="btn small" onClick={onEdit} aria-label={`Edit ${goal.title}`}>Edit goal</button>
          </div>
        </div>
      )}
    </article>
  );
}
