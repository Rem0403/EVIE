import { useEffect, useId, useState } from 'react';
import Modal, { DrawnCheck } from './Modal.jsx';
import { FEEDBACK_MAX, sendFeedback } from '../lib/feedback.js';
import { findIdNumber, ID_NUMBER_MESSAGE } from '../lib/privacy.js';
import { versionText } from '../lib/version.js';

// More → Send feedback (after beui.dev's Feedback Widget): a message, sent to whoever runs EVIE. If it can't be
// sent, the words stay so it can be tried again.
export default function Feedback({ onClose }) {
  const [message, setMessage] = useState('');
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
      await sendFeedback(message.trim(), versionText());
      setState('sent');
    } catch (err) {
      console.error('feedback', err);
      setError('Couldn’t send it. Try again.');
      setState('open');
    }
  }

  const sending = state === 'sending';
  return (
    <Modal labelledBy={id} locked={state !== 'open'} onClose={onClose}>
      {(close) => (state === 'sent' ? <DrawnCheck>Thanks!</DrawnCheck> : (
        <form className="feedback" onSubmit={send}>
          <h2 id={id}>Send feedback</h2>
          <textarea data-first aria-labelledby={id} rows={4} maxLength={FEEDBACK_MAX} value={message} disabled={sending}
            placeholder="An idea or a problem. Leave out names and health details." onChange={(e) => { setError(''); setMessage(e.target.value); }} />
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
