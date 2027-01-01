import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';
import { usePhotoChooser } from './usePhotoChooser.jsx';

// Your picture with buttons to choose one, use your Google picture, or remove it. On a phone,
// Choose photo opens the system picker (photo library or camera), then Move and scale to frame
// it. Used in setup, joining and your profile. onChange gets the new photo, or '' when removed.
// compact: one line in a form, the same height with a photo or without, so picking one moves nothing.
export default function PhotoPicker({ name, photo, googlePhoto = '', onChange, compact = false }) {
  const chooser = usePhotoChooser((next) => onChange(next));

  function choose(next) {
    chooser.setError('');
    onChange(next);
  }

  const verb = photo ? 'Change' : 'Choose';
  return (
    <div className={`photo-picker${compact ? ' compact' : ''}`}>
      <Avatar name={name} photo={photo} size={compact ? 48 : 96} />
      <div className="photo-actions">
        <button ref={chooser.buttonRef} type="button" className="btn small" aria-label={chooser.busy ? undefined : `${verb} photo`} disabled={chooser.busy} onClick={chooser.open}>
          {chooser.busy ? 'Opening…' : compact ? verb : `${verb} photo`}
        </button>
        {googlePhoto && photo !== googlePhoto && !(compact && photo) && (
          <button type="button" className="btn small" aria-label="Use Google photo" disabled={chooser.busy} onClick={() => choose(googlePhoto)}>{compact ? 'Google' : 'Use Google photo'}</button>
        )}
        {photo && (
          <button type="button" className="btn small danger" aria-label="Remove photo" disabled={chooser.busy} onClick={() => choose('')}>{compact ? <Icon name="x" size={16} /> : 'Remove photo'}</button>
        )}
      </div>
      {chooser.error && <p className="error" role="alert">{chooser.error}</p>}
      {chooser.elements}
    </div>
  );
}
