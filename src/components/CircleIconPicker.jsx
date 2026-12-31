import { useId, useState } from 'react';
import ColorPicker from './ColorPicker.jsx';
import Icon from './Icon.jsx';
import Tabs, { tabPanelProps } from './Tabs.jsx';
import { usePhotoChooser } from './usePhotoChooser.jsx';
import { CIRCLE_COLORS, CIRCLE_ICONS, circleIconOf, colorKeyOf, hexOf } from '../lib/circleIcon.js';
import { needsLightInk } from '../lib/color.js';

const KINDS = [['symbol', 'Symbol'], ['color', 'Color'], ['photo', 'Photo']];

// A big preview, then Symbol, Color or Photo, so each fits on a phone's screen. Symbol: a grid of them.
// Color: a row of soft ones, or any color at all (both rows are native radio groups, so Tab and the
// arrow keys work). Photo: choose one and frame it in Move and scale.
// value: { icon, iconColor, iconPhoto }; iconPhoto is '' unless Photo is picked and a photo chosen.
// A photo picked earlier is remembered while switching back and forth.
export default function CircleIconPicker({ value, onChange }) {
  const name = useId();
  const setColor = (hex) => onChange({ ...value, iconColor: colorKeyOf(hex) });
  const [kind, setKind] = useState(value.iconPhoto ? 'photo' : 'symbol');
  const [photo, setPhoto] = useState(value.iconPhoto || '');
  const chooser = usePhotoChooser((p) => {
    setPhoto(p);
    onChange({ ...value, iconPhoto: p });
  }, { shape: 'rounded' });

  function switchTo(next) {
    setKind(next);
    onChange({ ...value, iconPhoto: next === 'photo' ? photo : '' });
  }

  function removePhoto() {
    setPhoto('');
    chooser.setError('');
    onChange({ ...value, iconPhoto: '' });
  }

  return (
    <div className="circle-icon-picker">
      <CircleIcon icon={circleIconOf(value)} size={80} />
      <Tabs id={`${name}-kind`} label="Icon type" options={KINDS} value={kind} onChange={switchTo} />
      <div {...tabPanelProps(`${name}-kind`, kind)} className="circle-icon-panel">
        {kind === 'symbol' && (
          <fieldset className="color-selector">
            <legend className="sr-only">Symbol</legend>
            <div className="icon-grid">
              {CIRCLE_ICONS.map(([key, symbol, label]) => (
                <label key={key} className="swatch">
                  <input type="radio" name={name} value={key} checked={value.icon === key}
                    onChange={() => onChange({ ...value, icon: key })} />
                  <span className="swatch-ring" aria-hidden="true"><Icon icon={symbol} size={20} /></span>
                  <span className="sr-only">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {kind === 'color' && (
          <>
            <fieldset className="color-selector">
              <legend className="sr-only">Soft colors</legend>
              <div className="soft-colors">
                {CIRCLE_COLORS.map(([key, label, color]) => (
                  <label key={key} className="swatch" style={{ '--swatch': color }}>
                    <input type="radio" name={`${name}-color`} value={key} checked={value.iconColor === key} onChange={() => setColor(color)} />
                    <span className="swatch-ring" aria-hidden="true"><span className="swatch-dot" /></span>
                    <span className="sr-only">{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <ColorPicker value={hexOf(value.iconColor)} onChange={setColor} />
          </>
        )}
        {kind === 'photo' && (
          <div className="photo-picker">
            <div className="photo-actions">
              <button ref={chooser.buttonRef} type="button" className="btn small" disabled={chooser.busy} onClick={chooser.open}>
                {chooser.busy ? 'Opening…' : photo ? 'Change photo' : 'Choose photo'}
              </button>
              {photo && <button type="button" className="btn small danger" disabled={chooser.busy} onClick={removePhoto}>Remove photo</button>}
            </div>
            {chooser.error && <p className="error" role="alert">{chooser.error}</p>}
          </div>
        )}
      </div>
      {chooser.elements}
    </div>
  );
}

// The icon itself: a photo, or the symbol on its color. Decorative; the circle's name is always nearby.
export function CircleIcon({ icon, size = 40 }) {
  if (!icon) return null;
  const style = { width: size, height: size };
  if (icon.photo) return <img className="circle-icon" src={icon.photo} alt="" style={style} draggable={false} />;
  const ink = needsLightInk(icon.color) ? 'var(--on-fill)' : 'var(--icon-ink)';
  return (
    <span className="circle-icon" aria-hidden="true" style={{ ...style, background: icon.color, color: ink }}>
      <Icon icon={icon.symbol} size={Math.round(size * 0.5)} />
    </span>
  );
}
