import { useEffect, useId, useState } from 'react';
import Modal, { DrawnCheck } from './Modal.jsx';
import Icon from './Icon.jsx';
import { FEEDBACK_MAX, feedbackForm, feedbackOn, sendFeedback } from '../lib/feedback.js';
import { findIdNumber, ID_NUMBER_MESSAGE } from '../lib/privacy.js';
import { versionText } from '../lib/version.js';

// More → Send feedback, and Contact on the welcome and Privacy pages (after beui.dev's Feedback Widget): a message, sent to whoever runs EVIE. If it can't be
// sent, the words stay so it can be tried again. With a Google Form set up, it
// links to that instead; with neither, it only says how to send a DM.
const REDDIT = 'Found EVIE on Reddit? DM me from the post.'; // never a username: the post has it

export default function Feedback({ title = 'Send feedback', onClose }) {
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [state, setState] = useState('open'); // 'open' | 'sending' | 'sent'
  const [error, setError] = useState('');
  const id = useId();
  useEffect(() => {
    if (state !== 'sent') return undefined;
    const timer = setTimeout(onClose, 1600);
    return () => clearTimeout(timer);
  }, [state, onClose]);

  async function send(e) {
    e.preventDefault();
    if (findIdNumber(message)) {
      setError(ID_NUMBER_MESSAGE);
      return;
    }
    setError('');
    setState('sending');
    try {
      await sendFeedback(message.trim(), versionText(), replyTo.trim());
      setState('sent');
    } catch (err) {
      console.error('feedback', err);
      setError('Couldn’t send it. Try again.');
      setState('open');
    }
  }

  const form = feedbackForm();
  if (form || !feedbackOn()) {
    return (
      <Modal labelledBy={id} onClose={onClose}>
        {(close) => (
          <div className="feedback">
            <h2 id={id}>{title}</h2>
            {form && (
              <a data-first className="btn primary big" href={form} target="_blank" rel="noopener noreferrer" onClick={close}>
                Report a problem or idea<Icon name="external" size={18} />
              </a>
            )}
            <p className={form ? 'muted small' : undefined}>{REDDIT}</p>
            <button type="button" data-first={form ? undefined : true} className="btn" onClick={close}>Close</button>
          </div>
        )}
      </Modal>
    );
  }
  const sending = state === 'sending';
  return (
    <Modal labelledBy={id} locked={state !== 'open'} onClose={onClose}>
      {(close) => (state === 'sent' ? <DrawnCheck>Thanks!</DrawnCheck> : (
        <form className="feedback" onSubmit={send}>
          <h2 id={id}>{title}</h2>
          <textarea data-first aria-labelledby={id} rows={4} maxLength={FEEDBACK_MAX} value={message} disabled={sending}
            placeholder="An idea or a problem. Leave out names and health details." onChange={(e) => { setError(''); setMessage(e.target.value); }} />
          <label>
            Your email, for a reply (optional)
            <input type="email" autoComplete="email" maxLength={200} value={replyTo} disabled={sending} onChange={(e) => setReplyTo(e.target.value)} />
          </label>
          <p className="muted small">{REDDIT}</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn" disabled={sending} onClick={close}>Cancel</button>
            <button className="btn primary" disabled={sending || !message.trim()}>{sending ? 'Sending…' : 'Send'}</button>
          </div>
        </form>
      ))}
    </Modal>
  );
}
