import { useEffect, useRef, useState } from 'react';
import PhotoPicker from './PhotoPicker.jsx';
import { useSwipeDismiss } from '../lib/useSwipeDismiss.js';
import InvolvementPicker from './InvolvementPicker.jsx';
import { cleanInvolvement } from '../lib/involvement.js';

// Your picture in this circle, which everyone in it sees, and your Google account. Photo changes
// save straight away (offline they're queued and sync later), so there's no separate Save button.
// onGoogle resolves to an error message, or '' when done; onSignOut asks first, then clears the phone.
// How you're involved saves the same way: a chip at once, an Other note when you leave the field.
export default function ProfileSheet({
  circle, me, photo, googlePhoto, email = '', involvement = '', involvementNote = '', onChangeInvolvement,
  onChangePhoto, onGoogle, onSignOut, onClose,
}) {
  // Closing by swipe, backdrop or Escape doesn't always blur the field first, so a typed Other note saves here too.
  const close = () => {
    if (involved.involvement === 'other' && (involved.involvement !== involvement || involved.note !== involvementNote)) {
      const [answer] = cleanInvolvement(involved.involvement, involved.note);
      if (answer) onChangeInvolvement(answer);
    }
    onClose();
  };
  const sheet = useSwipeDismiss(close);
  // Done, the backdrop and Escape first check a typed Other note, so one that can't be saved (an ID
  // number in it, say) isn't dropped without a word: the sheet stays open with the reason.
  function tryDismiss() {
    // An empty note just isn't saved, as before; only a typed one that can't be saved holds the sheet.
    const changed = involved.involvement !== involvement || involved.note !== involvementNote;
    if (involved.involvement === 'other' && changed && involved.note.trim()) {
      const [, err] = cleanInvolvement(involved.involvement, involved.note);
      if (err) return setInvolvedError(err);
    }
    return sheet.dismiss();
  }
  const title = useRef(null);
  const [googleError, setGoogleError] = useState('');
  const [involved, setInvolved] = useState({ involvement, note: involvementNote });
  const [involvedError, setInvolvedError] = useState('');

  function save(next) {
    const [answer, err] = cleanInvolvement(next.involvement, next.note);
    setInvolvedError(err);
    if (answer) onChangeInvolvement(answer);
  }
  function pick(next) {
    setInvolved(next);
    setInvolvedError('');
    if (next.involvement !== 'other') save(next);
  }

  async function google() {
    setGoogleError(await onGoogle());
  }

  useEffect(() => title.current?.focus(), []); // once, when it opens, so live updates don't move focus
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && tryDismiss();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return (
    <div className="sheet-backdrop" onClick={tryDismiss}>
      <div ref={sheet.ref} {...sheet.handlers} className="sheet panel profile-sheet" role="dialog" aria-modal="true"
        aria-labelledby="profile-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="profile-title" ref={title} tabIndex={-1}>{me.name}</h2>
        <PhotoPicker name={me.name} photo={photo} googlePhoto={googlePhoto} onChange={onChangePhoto} />
        <p className="muted small">Everyone in {circle.personName}’s circle sees your photo next to your name.</p>
        <InvolvementPicker legend={`How are you involved with ${circle.personName}?`} value={involved.involvement} note={involved.note}
          onChange={pick} onNoteBlur={() => save(involved)} />
        {involvedError && <p className="error" role="alert">{involvedError}</p>}
        <div className="group profile-google">
          {email ? (
            <>
              <span>Signed in with Google<span className="list-sub">{email}</span></span>
              <button className="btn" onClick={onSignOut}>Sign out of Google</button>
            </>
          ) : (
            <>
              <span>Not signed in<span className="list-sub">Save with Google to get back to this circle on a new phone.</span></span>
              <button className="btn" onClick={google}>Save with Google</button>
            </>
          )}
          {googleError && <p className="error" role="alert">{googleError}</p>}
        </div>
        <button className="btn" onClick={tryDismiss}>Done</button>
      </div>
    </div>
  );
}
