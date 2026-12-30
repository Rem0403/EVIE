import { useCallback, useState } from 'react';
import ImagePreview from './ImagePreview.jsx';

// A medicine's photo, small; tap it to see it full size. Nothing when there isn't one.
export default function MedPhoto({ photo, name, large = false }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (!photo) return null;
  return (
    <>
      <button type="button" className={`med-photo${large ? ' large' : ''}`} aria-label={`See the photo of ${name}`} onClick={() => setOpen(true)}>
        <img src={photo} alt="" />
      </button>
      {open && <ImagePreview src={photo} name={name} onClose={close} />}
    </>
  );
}
