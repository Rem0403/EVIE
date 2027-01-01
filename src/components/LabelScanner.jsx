import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import BottleOutline from './BottleOutline.jsx';
import Icon from './Icon.jsx';
import { sharpestLook, squareForReading, squareToDataUrl } from '../lib/avatar.js';
import { framedPart, PATIENCE_MS, settled } from '../lib/labelScan.js';
import { capitalName, loadMedicines } from '../lib/medicines.js';
import { MED_PHOTO_PX } from '../lib/medPhotos.js';

const LOOK_MS = 12000; // a busy background can keep the reader going for minutes: start it again instead
const FOUND_MS = 450; // the bottle lights up for a moment, so it's clear why the camera closed
const TIP_MS = 10000; // nothing read by then: say what usually helps
const ZOOM = 2; // phones can't focus up close, so the label is held further away and brought nearer here

export const canScan = () => !!navigator.mediaDevices?.getUserMedia;

const MARGIN = 32;
const acrossOf = (width, height) => Math.max(120 + MARGIN, Math.floor(Math.min(width, height, 400 + MARGIN)));

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Point the camera at a medicine's label: it keeps reading, on this phone, until two looks agree. Nothing it
// sees is saved or sent. onFound gets { list, photo }: what the label seems to say, still to be confirmed, and
// the look it came from, to show beside the question. onPhoto: take a photo instead.
export default function LabelScanner({ onFound, onCancel, onPhoto }) {
  const stage = useRef(null);
  const video = useRef(null);
  const cancel = useRef(null);
  const latest = useRef(onFound);
  latest.current = onFound;
  const [size, setSize] = useState(null); // of the camera's picture on the screen
  const bottle = useRef(null); // where the bottle is in it (BottleOutline), or null
  const [state, setState] = useState('starting'); // starting | looking | tip (nothing yet) | close (a name was read) | found | error
  const [seen, setSeen] = useState(''); // the name it's reading
  const [light, setLight] = useState(null); // the phone's light: on or off, or null if it can't be used
  const camera = useRef({ track: null, zoom: null });
  const [error, setError] = useState('');

  useEffect(() => {
    const measure = () => {
      const { width, height } = stage.current.getBoundingClientRect();
      setSize({ width, height, across: acrossOf(width, height) });
    };
    measure();
    cancel.current.focus();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    let over = false;
    let stream = null;
    let reader = null;
    const stop = () => {
      stream?.getTracks().forEach((t) => t.stop());
      reader?.close();
      stream = null;
      reader = null;
    };
    const fail = (message) => { if (!over) { setState('error'); setError(message); } stop(); };

    async function startCamera() {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      });
      if (over) { stop(); return; }
      const [track] = stream.getVideoTracks();
      track.addEventListener('ended', () => fail('The camera stopped. Close this and scan again.'));
      const can = track.getCapabilities?.() || {};
      const max = can.zoom?.max || 1;
      camera.current = { track, zoom: max > 1 ? { zoom: Math.min(ZOOM, max) } : null };
      if (max > 1) track.applyConstraints({ advanced: [camera.current.zoom] }).catch(() => {});
      if (can.torch) setLight(false);
      video.current.srcObject = stream;
      await video.current.play();
    }

    async function look() {
      const [list, ocr, labels] = await Promise.all([loadMedicines(), import('../lib/ocr.js'), import('../lib/labelReader.js')]);
      if (over) return;
      const open = async () => {
        const next = await ocr.openReader();
        if (over) next.close();
        else reader = next;
      };
      await open();
      if (!over) setState('looking');
      const looks = [];
      const began = Date.now();
      let since = 0; // when a name was first read
      for (let n = 0; !over; n += 1) {
        const v = video.current;
        if (document.hidden || !v.videoWidth) { await wait(250); continue; }
        const box = stage.current.getBoundingClientRect();
        const across = acrossOf(box.width, box.height);
        // Every other look follows the bottle, in case it's held high or low; the rest don't rely on it being found.
        const at = n % 2 && bottle.current ? (bottle.current.y + bottle.current.neck / 2) * across - box.height / 2 : 0;
        const part = framedPart({ width: v.videoWidth, height: v.videoHeight }, box, across - MARGIN, at);
        const { canvas, square } = await sharpestLook(v, part);
        if (over) return;
        const picture = squareForReading(canvas, square);
        let photo = '';
        try { photo = squareToDataUrl(canvas, square, MED_PHOTO_PX); } catch { /* only for show */ }
        const text = await Promise.race([reader.look(picture, n % 3 === 2 ? ocr.CLOSER : ocr.QUICK), wait(LOOK_MS).then(() => null)]);
        if (over) return;
        if (text === null) {
          reader.close();
          await open();
        }
        const found = text === null ? [] : labels.readLabel(list, text);
        if (!found.length) {
          if (!since && Date.now() - began > TIP_MS) setState('tip');
          continue;
        }
        looks.push(found);
        since ||= Date.now();
        setSeen(capitalName(found[0].entry.name));
        setState('close');
        const sure = settled(looks, labels.sameDrug, Date.now() - since > PATIENCE_MS);
        if (!sure) continue;
        setSeen(capitalName(sure[0].entry.name));
        setState('found');
        navigator.vibrate?.(40); // Android; an iPhone doesn't let a web page
        v.pause(); // holds the look it read
        stop();
        await wait(FOUND_MS);
        if (!over) latest.current({ list: sure, photo });
        return;
      }
    }

    startCamera().then(() => (over ? undefined : look().catch((err) => {
      console.error('label scanner', err);
      fail('Couldn’t read labels on this phone right now.');
    })), (err) => {
      console.error('label scanner', err);
      fail(err.name === 'NotAllowedError' ? 'EVIE isn’t allowed to use the camera. Turn it on in your phone’s settings.' : 'Couldn’t open the camera.');
    });
    return () => { over = true; stop(); };
  }, []);

  // Set together with the zoom, which asking for the light alone would undo.
  function switchLight() {
    const { track, zoom } = camera.current;
    track.applyConstraints({ advanced: [{ ...zoom, torch: !light }] }).then(() => setLight(!light), () => setLight(null));
  }

  // As in PhotoCropper: Escape and drags here mustn't reach what's underneath.
  const halt = (e) => e.stopPropagation();
  const onKeyDown = (e) => {
    e.stopPropagation();
    if (e.key !== 'Escape') return;
    e.preventDefault();
    onCancel();
  };
  const says = { starting: 'Starting…', looking: 'Looking for the name…', tip: 'Try more light, or turn the bottle', close: `${seen}. Hold still…`, found: seen }[state];

  return createPortal(
    <div className="cropper scanner" data-state={state} role="dialog" aria-modal="true" aria-labelledby="scanner-title" onKeyDown={onKeyDown}
      onClick={halt} onTouchStart={halt} onTouchMove={halt} onTouchEnd={halt} onPointerDown={halt}>
      <h2 id="scanner-title" className="cropper-title">Scan the label</h2>
      <div ref={stage} className="cropper-stage">
        <video ref={video} className="scanner-video" playsInline muted aria-hidden="true" />
        {size?.width > 0 && state !== 'error' && <BottleOutline video={video} found={bottle} {...size} />}
      </div>
      {state === 'error' ? <p className="error" role="alert">{error}</p> : <p className="cropper-hint" role="status">{state === 'found' && <Icon name="check" size={18} />}{says}</p>}
      {state !== 'error' && <p className="scanner-private">We never save or send what the camera sees</p>}
      <div className="cropper-actions">
        <button ref={cancel} type="button" className="btn" onClick={onCancel}>Cancel</button>
        {light !== null && state !== 'error' && <button type="button" className="btn" aria-pressed={light} onClick={switchLight}>Light</button>}
        <button type="button" className="btn" onClick={onPhoto}>Use a photo</button>
      </div>
    </div>,
    document.body,
  );
}
