import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Modal, { DrawnCheck } from './Modal.jsx';

const DONE_MS = 1100;

// A bin button that asks in a small modal before anything goes, then draws a check (after beui.dev's Delete
// Button, rebuilt in CSS). title: the question. children: anything else to say or choose. onDelete deletes;
// onDone runs once the check has been seen, if this is still on the page.
export default function DeleteButton({ label = 'Delete', title, children, onDelete, onDone }) {
  const [state, setState] = useState('idle'); // 'idle' | 'asking' | 'deleted'
  const id = useId();
  const latest = useRef(onDone);
  latest.current = onDone;
  useEffect(() => {
    if (state !== 'deleted') return undefined;
    const timer = setTimeout(() => { setState('idle'); latest.current?.(); }, DONE_MS);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <>
      <button type="button" className="btn delete-btn" onClick={() => setState('asking')}><Icon name="trash" size={16} />{label}</button>
      {state !== 'idle' && (
        <Modal role="alertdialog" labelledBy={id} locked={state === 'deleted'} onClose={() => setState('idle')}>
          {(close) => (state === 'deleted' ? <DrawnCheck>Deleted</DrawnCheck> : (
            <>
              <h2 id={id}>{title}</h2>
              {children}
              <div className="modal-actions">
                <button type="button" className="btn" data-first onClick={close}>Cancel</button>
                <button type="button" className="btn danger-fill" onClick={() => { setState('deleted'); onDelete(); }}><Icon name="trash" size={16} />Delete</button>
              </div>
            </>
          ))}
        </Modal>
      )}
    </>
  );
}
