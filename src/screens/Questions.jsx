import { useId, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { ANSWER_MAX, askedQuestions, cleanQuestion, openQuestions, QUESTION_MAX } from '../lib/questions.js';
import { dayLabel } from '../lib/format.js';
import { showToast } from '../lib/toast.js';
import { okToLeave, useUnsaved } from '../lib/unsaved.js';
import { addQuestion, deleteQuestion, updateQuestion } from '../data/questions.js';

// What the family wants to ask the doctor. Anyone adds one when they think of it; the open ones print
// at the top of the care summary PDF, and tapping one is where the answer goes.
// status: 'loading', 'cached' (this phone's copy), 'ready' (the server's list) or 'failed'.
export default function Questions({ circle, me, questions, status = 'ready', onBack }) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  // The open question: { id, text, answer, error }, and `was`: what it said when it was opened.
  const [draft, setDraft] = useState(null);
  const field = useRef(null);
  const opened = draft && questions.find((q) => q.id === draft.id);
  const changed = Boolean(opened) && (draft.text !== draft.was.text || draft.answer !== draft.was.answer);
  useUnsaved(changed || Boolean(title.trim()));

  const open = openQuestions(questions);
  const asked = askedQuestions(questions);
  const stamp = () => ({ updatedAt: Date.now(), updatedByName: me.name });

  function add(e) {
    e.preventDefault();
    const [q, err] = cleanQuestion({ text: title });
    setError(err || '');
    if (err) return;
    addQuestion(circle.id, { ...q, status: 'open', createdAt: Date.now(), createdBy: me.uid, createdByName: me.name });
    setTitle('');
    field.current.blur(); // the keyboard goes, so the new question shows
  }

  function toggle(q) {
    if (changed && !window.confirm('Close without saving? What you typed will be lost.')) return;
    const was = { text: q.text, answer: q.answer || '' };
    setDraft(draft?.id === q.id ? null : { id: q.id, ...was, was });
  }

  // Only what was changed here is written, so it never undoes what someone else saved meanwhile. If both
  // wrote an answer, theirs is shown first, and saving again replaces it.
  // `more` changes the status too. False when there was something to fix first.
  function save(q, more = {}) {
    const [clean, err] = cleanQuestion(draft);
    if (err) {
      setDraft({ ...draft, error: err });
      return false;
    }
    const patch = { ...more };
    if (clean.text !== draft.was.text) patch.text = clean.text;
    if (clean.answer !== draft.was.answer) patch.answer = clean.answer;
    const theirs = q.answer || '';
    if ('answer' in patch && theirs !== draft.was.answer && theirs !== clean.answer) {
      setDraft({
        ...draft, was: { ...draft.was, answer: theirs },
        error: theirs ? `${q.updatedByName || 'Someone'} just wrote: “${theirs}” Save again to replace it with yours.` : 'Someone just cleared this answer. Save again to keep yours.',
      });
      return false;
    }
    if (Object.keys(patch).length) updateQuestion(circle.id, q.id, { ...patch, ...stamp() });
    setDraft(null);
    return true;
  }

  // Undo puts it back on the list but keeps the answer that was typed.
  function setAsked(q, isAsked) {
    const to = (yes) => ({ status: yes ? 'asked' : 'open', askedAt: yes ? Date.now() : 0 });
    if (!save(q, to(isAsked))) return;
    showToast(isAsked ? 'Moved to Asked' : 'Back on the list',
      () => updateQuestion(circle.id, q.id, { status: q.status, askedAt: q.askedAt || 0, ...stamp() }));
  }

  function remove(q) {
    if (!window.confirm(`Remove “${q.text}” for everyone?`)) return;
    deleteQuestion(circle.id, q.id);
    setDraft(null);
  }

  const card = (q) => (
    <QuestionCard key={q.id} question={q} draft={draft?.id === q.id ? draft : null} onToggle={() => toggle(q)}
      onChange={(patch) => setDraft({ ...draft, error: '', ...patch })}
      onSave={() => save(q)} onAsked={(yes) => setAsked(q, yes)} onRemove={() => remove(q)} />
  );

  return (
    <section className="stack">
      <button className="btn ghost small" onClick={() => okToLeave() && onBack()} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1>Questions for the doctor</h1>

      <form className="goal-add" onSubmit={add}>
        <input ref={field} value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} maxLength={QUESTION_MAX}
          aria-label="New question" placeholder="New question" enterKeyHint="done" />
        <button className="btn primary">Add</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}

      {status === 'loading' && <Skeleton kind="item" count={2} label="Loading questions…" />}
      {status === 'failed' && <p className="error" role="alert">Couldn’t load all the questions. Close EVIE and open it again.</p>}
      {['cached', 'ready'].includes(status) && open.length === 0 && (
        <p className="empty">{asked.length ? 'Nothing left to ask.' : 'No questions yet.'}</p>
      )}

      {open.map(card)}
      {asked.length > 0 && (
        <details className="fold">
          <summary><h2>Asked ({asked.length})</h2></summary>
          <div className="stack">{asked.map(card)}</div>
        </details>
      )}
    </section>
  );
}

function QuestionCard({ question: q, draft, onToggle, onChange, onSave, onAsked, onRemove }) {
  const panel = useId();
  const isAsked = q.status === 'asked';
  const when = isAsked && q.askedAt
    ? `Asked ${dayLabel(q.askedAt)}`
    : [`Added by ${q.createdByName || 'someone'}`, q.createdAt && dayLabel(q.createdAt)].filter(Boolean).join(' · ');
  return (
    <article className="card goal">
      <h3 className="goal-title">
        <button type="button" aria-expanded={!!draft} aria-controls={draft ? panel : undefined} onClick={onToggle}><span>{q.text}</span></button>
      </h3>
      <p className="small muted">{when}</p>
      {!draft && q.answer && <p className="pre question-answer">{q.answer}</p>}
      {draft && (
        <form id={panel} className="goal-more" onSubmit={(e) => { e.preventDefault(); onSave(); }}>
          <label>
            What the doctor said
            <textarea value={draft.answer} onChange={(e) => onChange({ answer: e.target.value })} maxLength={ANSWER_MAX} placeholder="Optional" />
          </label>
          <label>
            Question
            <textarea className="question-text" rows={2} value={draft.text} maxLength={QUESTION_MAX}
              onChange={(e) => onChange({ text: e.target.value.replace(/\n/g, ' ') })} />
          </label>
          {draft.error && <p className="error" role="alert">{draft.error}</p>}
          {!isAsked && <button type="button" className="btn primary" onClick={() => onAsked(true)}><Icon name="check" size={18} />Asked</button>}
          <div className="goal-actions">
            <button className={`btn small${isAsked ? ' primary' : ''}`}>Save</button>
            {isAsked && <button type="button" className="btn small" onClick={() => onAsked(false)}>Ask again</button>}
            <button type="button" className="btn small danger" onClick={onRemove}>Remove</button>
          </div>
        </form>
      )}
    </article>
  );
}
