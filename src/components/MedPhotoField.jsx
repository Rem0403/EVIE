import Icon from './Icon.jsx';
import MedPhoto from './MedPhoto.jsx';
import { usePhotoChooser } from './usePhotoChooser.jsx';
import { MED_PHOTO_HINT, MED_PHOTO_PX, newPhotoId } from '../lib/medPhotos.js';

// Take or choose a medicine's photo. Two buttons, because some Android phones leave the camera out
// of the photo picker. onChange gets { photoId, photo }; both '' when it's removed.
export default function MedPhotoField({ name, photo, onChange }) {
  const chooser = usePhotoChooser(
    (next) => onChange({ photoId: newPhotoId(), photo: next }),
    { shape: 'square', px: MED_PHOTO_PX, hint: MED_PHOTO_HINT },
  );
  return (
    <div className="med-photo-field" role="group" aria-label={`Photo of ${name}`}>
      <MedPhoto photo={photo} name={name} />
      <button ref={chooser.buttonRef} type="button" className="btn small" disabled={chooser.busy} onClick={chooser.openCamera}>
        <Icon name="camera" size={18} />{chooser.busy ? 'Opening…' : photo ? 'Retake' : 'Take photo'}
      </button>
      {photo
        ? <button type="button" className="btn ghost small" disabled={chooser.busy} onClick={() => onChange({ photoId: '', photo: '' })}>Remove photo</button>
        : <button type="button" className="btn small" disabled={chooser.busy} onClick={chooser.open}>Choose photo</button>}
      {chooser.error && <p className="error" role="alert">{chooser.error}</p>}
      {chooser.elements}
    </div>
  );
}
