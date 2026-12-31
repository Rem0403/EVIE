import { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import LabelScanner, { canScan } from './LabelScanner.jsx';
import MedPhoto from './MedPhoto.jsx';
import { usePhotoChooser } from './usePhotoChooser.jsx';
import { squareForReading } from '../lib/avatar.js';
import { MED_PHOTO_HINT, MED_PHOTO_PX, newPhotoId } from '../lib/medPhotos.js';

// Scan a medicine's label to fill it in, and add its photo. onScanned gets what the scan read (see
// LabelScanner); the scan itself isn't kept. Without it there's only the photo. onChange gets { photoId, photo }; both '' when it's removed.
// onFramed gets a sharper picture of just the photo's framed part, to read the label from; it isn't kept.
export default function MedPhotoField({ id, name, photo, onChange, onFramed, onScanned, reading = false }) {
  const [scanning, setScanning] = useState(false);
  const scanButton = useRef(null);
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
  const endScan = () => { setScanning(false); scanButton.current?.focus(); };
  return (
    <div id={id} tabIndex={-1} className="med-photo-field" role="group" aria-label={`Photo of ${name}`}>
      <MedPhoto photo={photo} name={name} />
      <div className="med-photo-actions">
        {onScanned && (
          <button ref={scanButton} type="button" className="btn small" disabled={busy} onClick={() => (canScan() ? setScanning(true) : chooser.openCamera())}>
            <Icon name="camera" size={18} />Scan label
          </button>
        )}
        {photo
          ? <button type="button" className="btn ghost small" disabled={chooser.busy} onClick={() => onChange({ photoId: '', photo: '' })}>Remove photo</button>
          : <button ref={chooser.buttonRef} type="button" className="btn small" disabled={busy} onClick={chooser.open}>{chooser.busy ? 'Opening…' : 'Add photo'}</button>}
      </div>
      {chooser.error && <p className="error" role="alert">{chooser.error}</p>}
      {chooser.elements}
      {scanning && (
        <LabelScanner onCancel={endScan} onFound={(found) => { endScan(); onScanned(found); }}
          onPhoto={() => { chooser.open(); endScan(); }} />
      )}
    </div>
  );
}
