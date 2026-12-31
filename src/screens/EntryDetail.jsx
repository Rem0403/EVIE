import { useEffect, useState } from 'react';
import { detailRows, TYPE_META } from '../lib/format.js';
import { validateClip } from '../lib/validate.js';
import { deleteLogged } from '../data/planMeds.js';
import DeleteButton from '../components/DeleteButton.jsx';
import { showToast } from '../lib/toast.js';
import { attachClip } from '../data/clips.js';
import { saveMedPhotos, subscribeMedPhoto } from '../data/medPhotos.js';
import { ownerOf } from '../data/circles.js';
import { deleteQuestion, forgetMedia } from '../lib/entryMedia.js';
import { SHARED_PHOTO } from '../lib/medPhotos.js';
import MedPhoto from '../components/MedPhoto.jsx';
import Media from '../components/Media.jsx';
import AttachmentList from '../components/AttachmentList.jsx';
import Icon from '../components/Icon.jsx';

export default function EntryDetail({ circle, entry, me, onBack }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const hasMedPhoto = entry.type === 'med' && entry.photoStatus === SHARED_PHOTO;
  const [medPhoto, setMedPhoto] = useState('');
  useEffect(() => {
    if (!hasMedPhoto) return undefined;
    return subscribeMedPhoto(circle.id, entry.id, (_, photo) => setMedPhoto(photo), (err) => console.error('dose photo', err));
  }, [circle.id, entry.id, hasMedPhoto]);
  const meta = TYPE_META[entry.type] || TYPE_META.note;
  const canAttachClip = entry.type === 'seizure' && entry.clipStatus !== 'done' && progress === null;
  // "uploading" with no save running here means a save was cut off (or another phone is mid-save).
  const clipPending = entry.clipStatus === 'uploading' && progress === null;

  async function attach(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const err = validateClip(f);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setProgress(0);
    try {
      await attachClip(circle.id, entry.id, f, setProgress);
    } catch (uploadErr) {
      console.error(uploadErr);
      setError("Couldn't save the clip on this phone. It may be out of space.");
    } finally {
      setProgress(null);
    }
  }

  // Whoever logged it, or whoever started the circle: the same two the rules allow.
  const mine = entry.createdBy === me.uid;
  const canDelete = mine || ownerOf(circle) === me.uid;

  function remove() {
    if (hasMedPhoto) saveMedPhotos(circle.id, me.uid, { add: [], remove: [entry.id] });
    deleteLogged(circle, entry).catch((err) => console.error('delete failed', err));
    forgetMedia(entry); // now, so it works offline; other phones clear theirs when the entry goes (entries.js)
    showToast('Entry deleted');
    onBack();
  }

  return (
    <section className="stack">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1 className={`with-icon type-${entry.type}`}><Icon name={entry.type} size={28} />{meta.label}</h1>

      <Media entry={entry} kind="clip" preload="metadata" shareable />
      {hasMedPhoto
        ? <MedPhoto photo={medPhoto} name={entry.medName} large />
        : <Media entry={entry} kind="photo" />}
      <AttachmentList items={entry.attachments} on={entry.attachmentsOn} />

      <dl className="detail-rows card">
        {detailRows(entry).map(([label, value]) => (
          <div key={label} style={{ display: 'contents' }}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {clipPending && (
        <p className="muted small">This clip didn't finish saving. Attach it again below.</p>
      )}
      {canAttachClip && (
        <label className="btn" style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'row' }}>
          <Icon name="clip" /> {entry.clipStatus === 'failed' || clipPending ? 'Retry clip' : 'Attach clip'}
          <input type="file" accept="video/*" onChange={attach} hidden />
        </label>
      )}
      {progress !== null && <progress value={progress} max={1} />}
      {error && <p className="error">{error}</p>}

      {canDelete && <DeleteButton label="Delete entry" title={deleteQuestion(entry, mine)} onDelete={remove} />}
    </section>
  );
}
