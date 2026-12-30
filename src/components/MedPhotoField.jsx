import Icon from './Icon.jsx';
import MedPhoto from './MedPhoto.jsx';
import { usePhotoChooser } from './usePhotoChooser.jsx';
import { squareForReading } from '../lib/avatar.js';
import { MED_PHOTO_HINT, MED_PHOTO_PX, newPhotoId } from '../lib/medPhotos.js';

// Take or choose a medicine's photo. Two buttons, because some Android phones leave the camera out
// of the photo picker. onChange gets { photoId, photo }; both '' when it's removed. onFramed gets a
// sharper picture of just the framed part, to read the label from; it isn't kept.
export default function MedPhotoField({ id, name, photo, onChange, onFramed, reading = false }) {
  const chooser = usePhotoChooser(
    (next, img, square) => {
      onChange({ photoId: newPhotoId(), photo: next });
      if (!onFramed) return;
      let sharp = null; // the photo is added either way; it just can't be read
      try { sharp = squareForReading(img, square); } catch (err) { console.error('label reader', err); }
      onFramed(sharp, next);
    },
    { shape: 'square', px: MED_PHOTO_PX, hint: MED_PHOTO_HINT },
  );
  const busy = chooser.busy || reading;
  return (
    <div id={id} tabIndex={-1} className="med-photo-field" role="group" aria-label={`Photo of ${name}`}>
      <MedPhoto photo={photo} name={name} />
      <div className="med-photo-actions">
        <button ref={chooser.buttonRef} type="button" className="btn small" disabled={busy} onClick={chooser.openCamera}>
          <Icon name="camera" size={18} />{chooser.busy ? 'Opening…' : photo ? 'Retake' : 'Take photo'}
        </button>
        {photo
          ? <button type="button" className="btn ghost small" disabled={chooser.busy} onClick={() => onChange({ photoId: '', photo: '' })}>Remove photo</button>
          : <button type="button" className="btn small" disabled={busy} onClick={chooser.open}>Choose photo</button>}
      </div>
      {chooser.error && <p className="error" role="alert">{chooser.error}</p>}
      {chooser.elements}
    </div>
  );
}
