import { useState } from 'react';
import { createCircle, joinCircleByCode } from '../data/circles.js';
import Setup, { photoToSave } from './Setup.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import PhotoPicker from '../components/PhotoPicker.jsx';
import { normalizeJoinCode } from '../lib/codes.js';
import { seedDemo } from '../data/demo.js';
import { pickDemoPerson } from '../lib/demoPeople.js';
import { withTimeout } from '../lib/timeout.js';
import InvolvementPicker from '../components/InvolvementPicker.jsx';
import TestNotice from '../components/TestNotice.jsx';
import Feedback from '../components/Feedback.jsx';
import { cleanInvolvement } from '../lib/involvement.js';

const NETWORK_TIMEOUT_MS = 15000;
const OFFLINE = "You're offline. Connect to the internet and try again.";

// onJoined(circle, name, how): how is { created, involvement }, { joined } or { demo: which person }.
// inviteCode: from an invite link, opens the join form with it filled in.
// onGoogle: signs in with Google and resolves to an error message, or '' when done.
// notice: a message from before, like having been removed from a circle.
// googlePhoto: the Google account picture, once signed in with Google; offered as your photo.
// onSignOut: signs out of Google on this phone (App asks first, then clears the phone).
export default function Welcome({
  uid, onJoined, inviteCode = '', email = '', googlePhoto = '', onGoogle, onSignOut, notice = '', onPrivacy, onClearPhone,
}) {
  const [mode, setMode] = useState(inviteCode ? 'join' : null); // null | 'create' | 'join'
  const [name, setName] = useState('');
  const [code, setCode] = useState(inviteCode);
  const [photo, setPhoto] = useState(googlePhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [contact, setContact] = useState(false);
  const [involved, setInvolved] = useState({ involvement: '', note: '' });

  async function handleJoin(e) {
    e.preventDefault();
    if (!normalizeJoinCode(code)) {
      setError('Codes look like MAYA-7KQ4-M2XP: a name, then 8 letters and numbers.');
      return;
    }
    const [involvement, involvementError] = cleanInvolvement(involved.involvement, involved.note);
    if (involvementError) {
      setError(involvementError);
      return;
    }
    if (!navigator.onLine) {
      setError(OFFLINE);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const circle = await withTimeout(joinCircleByCode({ uid, displayName: name.trim(), code, photo: photoToSave(photo, googlePhoto), involvement }), NETWORK_TIMEOUT_MS);
      if (circle) onJoined(circle, name.trim(), { joined: true });
      else setError('No circle found with that code.');
    } catch (err) {
      console.error(err);
      setError("Couldn't join. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  // A throwaway circle for one of the made-up people, with their sample entries, so the app can be
  // tried without typing anything. Someone different each time.
  async function handleDemo() {
    if (!navigator.onLine) {
      setError(OFFLINE);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const me = { uid, name: 'You' };
      const person = pickDemoPerson();
      const { name: personName, icon, iconColor } = person;
      const circle = await withTimeout(createCircle({ uid, displayName: me.name, personName, icon, iconColor }), NETWORK_TIMEOUT_MS);
      // Opens without waiting for the sample data to reach the server, which can take 15 seconds in Safari.
      seedDemo(circle, me, { person }).catch((err) => console.error('demo data', err));
      onJoined(circle, me.name, { demo: person.key });
    } catch (err) {
      console.error(err);
      setError("Couldn't start the demo. Check your connection and try again.");
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setBusy(true);
    setError('');
    const message = await onGoogle();
    setError(message);
    setBusy(false);
  }

  if (mode === 'create') {
    return (
      <Setup
        uid={uid}
        googlePhoto={googlePhoto}
        onCancel={() => { setMode(null); setError(''); }}
        onCreated={(circle, yourName, involvement) => onJoined(circle, yourName, { created: true, involvement })}
      />
    );
  }

  if (mode === 'join') {
    return (
      <form className="stack log-lined" onSubmit={handleJoin}>
        <h1>Join a care circle</h1>
        <label>
          <span className="req">Join code</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MAYA-7KQ4-M2XP" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} required />
        </label>
        <label>
          <span className="req">Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mom" required maxLength={30} />
        </label>
        <div className="lined-row" role="group" aria-label="Your photo">
          <span className="field-label">Your photo</span>
          <PhotoPicker name={name} photo={photo} googlePhoto={googlePhoto} onChange={setPhoto} compact />
        </div>
        <InvolvementPicker value={involved.involvement} note={involved.note} mark onChange={(next) => { setInvolved(next); setError(''); }} />
        <TestNotice />
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Joining…' : 'Join circle'}</button>
        <button type="button" className="btn ghost" onClick={() => { setMode(null); setError(''); }}>Back</button>
      </form>
    );
  }

  return (
    <section className="stack welcome">
      <header className="welcome-hero">
        <h1 className="welcome-title">EVIE</h1>
        <p className="welcome-sub">Event Video & Information Exchange</p>
      </header>
      <p className="lead">One place to track seizures, medications and daily care, shared with everyone who helps.</p>
      <TestNotice />
      {notice && <p className="notice" role="status">{notice}</p>}
      <button className="btn primary big" onClick={() => setMode('create')}>Start a care circle</button>
      <button className="btn big" onClick={() => setMode('join')}>Join a circle with a code</button>
      {error && <p className="error">{error}</p>}
      <div className="welcome-more">
        {email
          ? (
            <div className="signed-in">
              <p className="muted small">Signed in with Google as {email}</p>
              {onSignOut && <button className="link-btn" onClick={onSignOut}>Sign out</button>}
            </div>
          )
          : <GoogleButton onClick={handleGoogle} disabled={busy} />}
        <button className="btn ghost" onClick={handleDemo} disabled={busy}>{busy ? 'Please wait…' : 'Try a demo with sample data'}</button>
      </div>
      <div className="welcome-footer">
        {onPrivacy && <button className="link-btn" onClick={onPrivacy}>Privacy</button>}
        <button className="link-btn" onClick={() => setContact(true)}>Contact</button>
        {onClearPhone && <button className="link-btn" onClick={onClearPhone}>Clear EVIE data from this phone</button>}
      </div>
      {contact && <Feedback title="Contact" onClose={() => setContact(false)} />}
    </section>
  );
}
