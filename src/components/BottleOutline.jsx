import { useLayoutEffect, useRef } from 'react';
import { agreed, findBottle, guide, LOOK_ACROSS, outlinePath, shrink, toward } from '../lib/bottleOutline.js';

const LOOK_EVERY_MS = 110; // at most; a slow phone looks less often, so it's never more than a quarter of its time
const SWEEP_MS = 2600; // the light's way from top to bottom. Slow and steady on purpose: it never blinks (seizure safety)
const GLIDE_MS = 140; // how quickly the line follows the bottle

// The line round the bottle on the camera's picture (components/LabelScanner.jsx), with a light going down and up
// inside it. Before a bottle is found it's a bottle's shape, to show where to hold it. across: how wide a part of
// the stage, in its middle, to look at. found.current: where the bottle is, for the reader, or null.
export default function BottleOutline({ video, width, height, across, found }) {
  const svg = useRef(null);
  const dim = useRef(null);
  const line = useRef(null);
  const edge = useRef(null);
  const inside = useRef(null);
  const light = useRef(null);

  useLayoutEffect(() => { // so the drawing stops before the SVG is gone
    const left = (width - across) / 2;
    const rest = guide(height / across);
    const canvas = document.createElement('canvas');
    canvas.width = LOOK_ACROSS * 4;
    canvas.height = Math.round((canvas.width * height) / across);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let looks = [];
    let shown = rest;
    let last = 0;
    let frame = 0;

    const look = () => {
      const v = video.current;
      if (!ctx || !v?.videoWidth || v.paused || document.hidden) return;
      const scale = Math.max(width / v.videoWidth, height / v.videoHeight); // it fills the stage (object-fit: cover)
      const [w, h] = [across / scale, height / scale];
      ctx.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
      looks = [...looks.slice(-4), findBottle(shrink(ctx.getImageData(0, 0, canvas.width, canvas.height)))];
      found.current = agreed(looks);
      svg.current.toggleAttribute('data-on', !!found.current);
    };
    const draw = (now) => {
      shown = toward(shown, found.current || rest, 1 - Math.exp(-Math.min(100, now - last) / GLIDE_MS));
      last = now;
      const path = outlinePath(shown, across, left);
      for (const el of [line, edge, inside]) el.current.setAttribute('d', path);
      dim.current.setAttribute('d', `M0 0H${width}V${height}H0Z ${path}`);
      const top = (shown.y - shown.height / 2) * across;
      const part = (1 - Math.cos((now / SWEEP_MS) * Math.PI)) / 2;
      light.current.setAttribute('transform', `translate(0 ${(top + 10 + part * (shown.height * across - 20)).toFixed(1)})`);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    let timer = 0;
    const again = () => {
      const began = performance.now();
      look();
      timer = setTimeout(again, Math.max(LOOK_EVERY_MS, (performance.now() - began) * 3));
    };
    again();
    if (still) light.current.setAttribute('display', 'none');
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); found.current = null; };
  }, [video, width, height, across, found]);

  return (
    <svg ref={svg} className="bottle" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <clipPath id="bottle-inside"><path ref={inside} /></clipPath>
        <radialGradient id="bottle-glow"><stop offset="0" stopOpacity="0.6" /><stop offset="1" stopOpacity="0" /></radialGradient>
      </defs>
      <path ref={dim} className="bottle-dim" fillRule="evenodd" />
      <g clipPath="url(#bottle-inside)">
        <g ref={light} className="bottle-light">
          <ellipse cx={width / 2} rx={across * 0.6} ry="36" fill="url(#bottle-glow)" />
          <rect x="0" y="-1.5" width={width} height="3" />
        </g>
      </g>
      <path ref={edge} className="bottle-edge" />
      <path ref={line} className="bottle-line" />
    </svg>
  );
}
