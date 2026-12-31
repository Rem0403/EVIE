import { useEffect, useRef, useState } from 'react';
import PhotoCropper from './PhotoCropper.jsx';
import { openPhoto } from '../lib/avatar.js';

// Newer Android photo pickers leave the camera out. Asking for one more (made-up) kind brings back the menu that has it.
const PHOTOS = /Android/i.test(navigator.userAgent) ? 'image/*,android/allow-camera' : 'image/*';

// Choosing a photo: the system picker (photo library or camera on a phone), then Move and scale.
// Render `elements` somewhere in the component, put `buttonRef` on the button that calls open(),
// so focus goes back to it afterwards. onChosen gets the finished photo. crop: PhotoCropper's
// shape, px and hint. openCamera() goes straight to the phone's back camera (a computer, which
// can't, shows its file picker).
export function usePhotoChooser(onChosen, crop) {
  const input = useRef(null);
  const camera = useRef(null);
  const buttonRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cropping, setCropping] = useState(null); // { img, close } while framing a new photo

  // Frees the opened photo when framing ends, or if this closes mid-way.
  useEffect(() => () => cropping?.close(), [cropping]);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // choosing the same photo again still counts
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      setCropping(await openPhoto(file));
    } catch (err) {
      console.error('photo', err);
      setError(err.message || "Couldn't open that photo. Try a different one.");
    } finally {
      setBusy(false);
    }
  }

  // square: the part that was framed, so it can also be read (squareForReading in lib/avatar.js).
  function end(photo, square) {
    if (photo) onChosen(photo, cropping.img, square);
    setCropping(null);
    buttonRef.current?.focus(); // back where you were
  }

  const elements = (
    <>
      <input ref={input} type="file" accept={PHOTOS} onChange={pick} hidden />
      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={pick} hidden />
      {cropping && <PhotoCropper img={cropping.img} {...crop} onChoose={end} onCancel={() => end(null)} />}
    </>
  );
  return { open: () => input.current.click(), openCamera: () => camera.current.click(), buttonRef, busy, error, setError, elements };
}
