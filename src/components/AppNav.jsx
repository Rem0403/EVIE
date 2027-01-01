import { useCallback, useEffect, useRef, useState } from 'react';
import { versionText } from '../lib/version.js';
import GoogleButton from './GoogleButton.jsx';
import BottomBar from './BottomBar.jsx';
import ColorSelector from './ColorSelector.jsx';
import Feedback from './Feedback.jsx';
import Icon from './Icon.jsx';
import Avatar from './Avatar.jsx';
import Tabs from './Tabs.jsx';
import TimerNotice from './TimerNotice.jsx';
import { feedbackForm, feedbackOn } from '../lib/feedback.js';
import { showToast } from '../lib/toast.js';
import { useEscape } from '../lib/useEscape.js';
import { useSwipeDismiss } from '../lib/useSwipeDismiss.js';
import { loadPalette, loadTheme, PALETTES, savePalette, saveTheme, THEMES } from '../lib/theme.js';
import { seedDemo } from '../data/demo.js';

// Swatch shown for each palette: a mid tone of its page color, so the circles are easy to tell apart.
const SWATCH = { lavender: '#c9b8ea', cream: '#eadfc4', blue: '#a9cbea', green: '#b3cfb8', pink: '#e9bcd6' };

// The label scanner's model (models/pp-ocrv6-tiny), for the thank-you at the end of More.
const LABEL_MODEL_URL = 'https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_rec_onnx';

const DOUBLE_TAP_MS = 400;

const QUICK_TYPES = [
  ['med', 'Medication'],
  ['sideeffect', 'Side effect'],
  ['sleep', 'Sleep'],
  ['behavior', 'Behavior'],
  ['goal', 'Goal'],
  ['note', 'Note'],
];

// The floating nav on every screen (except the seizure timer), with its Log menu and More sheet.
// onGoogle resolves to an error message, or '' when done.
// Opens the Log sheet from outside the bar (the tour, Help), like showToast's event.
export const openLogSheet = () => window.dispatchEvent(new Event('evie-open-log'));

export default function AppNav({
  circle, me, resources = [], goals = [], questions = [], demo, active, tab = active, email = '', photo = '', onProfile,
  onHome, onSummary, onSeizure, onQuickLog, onCarePlan, onSchedule, onReminders, onSupport, onGoals, onQuestions, onInvite, onPeople, onPrivacy, onHelp,
  onGoogle, onSignOut, onExit, onLeave,
}) {
  const [sheet, setSheet] = useState(null); // 'log' | 'more' | null
  const [leaving, setLeaving] = useState(false); // it's sliding away: the bar's highlight goes back at once
  const [feedback, setFeedback] = useState(false);
  const contactTitle = feedbackOn() && !feedbackForm() ? 'Send feedback' : 'Contact';
  const endFeedback = useCallback(() => setFeedback(false), []);
  const openedAt = useRef(0);
  function open(name) {
    openedAt.current = Date.now();
    setSheet(name);
    setLeaving(false);
  }
  const closed = (name) => () => setSheet((s) => (s === name ? null : s));
  useEffect(() => {
    const openLog = () => open('log');
    window.addEventListener('evie-open-log', openLog);
    return () => window.removeEventListener('evie-open-log', openLog);
  }, []);
  const [theme, setTheme] = useState(loadTheme);
  const [palette, setPalette] = useState(loadPalette);
  const [seeding, setSeeding] = useState(false);
  const logSheet = useSwipeDismiss(closed('log'), () => setLeaving(true));
  const moreSheet = useSwipeDismiss(closed('more'), () => setLeaving(true));
  useEscape(sheet === 'log', logSheet.dismiss);
  useEscape(sheet === 'more', moreSheet.dismiss);

  async function google() {
    const message = await onGoogle();
    if (message) showToast(message);
  }

  async function loadDemo() {
    if (!window.confirm('Add a demo week of entries to this circle?')) return;
    setSeeding(true);
    try {
      await seedDemo(circle, me, { hasResources: resources.length > 0, hasGoals: goals.length > 0, hasQuestions: questions.length > 0 });
    } catch (err) {
      console.error(err);
      showToast("Couldn't load demo data.");
    } finally {
      setSeeding(false);
    }
  }

  // The nav stays tappable over open sheets (so the seizure button is always there), and any
  // tap on it closes them first.
  const andClose = (action) => () => {
    setSheet(null);
    action();
  };
  // + and ⋯ open their sheet, or close it if it's open. A shaky double tap still only opens it.
  const toggle = (name, { dismiss }) => () => {
    if (sheet !== name) open(name);
    else if (!leaving && Date.now() - openedAt.current > DOUBLE_TAP_MS) dismiss();
  };

  function chooseTheme(t) {
    setTheme(t);
    saveTheme(t);
  }

  function choosePalette(p) {
    setPalette(p);
    savePalette(p);
  }

  return (
    <>
      <BottomBar
        active={active}
        tab={tab}
        open={leaving ? null : sheet}
        onHome={andClose(onHome)}
        onSeizure={andClose(onSeizure)}
        onLog={toggle('log', logSheet)}
        onSummary={andClose(onSummary)}
        onMore={toggle('more', moreSheet)}
      />

      {feedback && <Feedback title={contactTitle} onClose={endFeedback} />}

      {sheet === 'log' && (
        <div className="sheet-backdrop" onClick={logSheet.dismiss}>
          <div ref={logSheet.ref} {...logSheet.handlers} className="sheet nav-sheet" role="dialog" aria-modal="true" aria-label="Log" onClick={(e) => e.stopPropagation()}>
            {QUICK_TYPES.map(([type, label]) => (
              <button key={type} className={`btn log-type type-${type}`} onClick={andClose(() => onQuickLog(type))}>
                <Icon name={type} size={22} />
                <span className="log-type-name">{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {sheet === 'more' && (
        <div className="sheet-backdrop" onClick={moreSheet.dismiss}>
          <div ref={moreSheet.ref} {...moreSheet.handlers} className="sheet nav-sheet panel grouped" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
            <h2>More</h2>
            {onProfile && (
              <div className="group">
                <button className="list-row profile-row" onClick={andClose(onProfile)}>
                  <span className="with-icon">
                    <Avatar name={me.name} photo={photo} size={44} />
                    {me.name}
                  </span>
                  <Icon name="chevron" size={18} />
                </button>
              </div>
            )}
            <div className="group">
              <button className="list-row" onClick={andClose(onCarePlan)}>Care plan<Icon name="chevron" size={18} /></button>
              <button className="list-row" onClick={andClose(onGoals)}>Goals<Icon name="chevron" size={18} /></button>
              <button className="list-row" onClick={andClose(onQuestions)}>Questions for the doctor<Icon name="chevron" size={18} /></button>
              <button className="list-row" onClick={andClose(onSchedule)}>Caregiver schedule<Icon name="chevron" size={18} /></button>
              {onReminders && (
                <button className="list-row" onClick={andClose(onReminders)}>Reminders<Icon name="chevron" size={18} /></button>
              )}
              <button className="list-row" onClick={andClose(onSupport)}>Support<Icon name="chevron" size={18} /></button>
            </div>
            <div className="group appearance">
              <span className="field-label">Appearance</span>
              <Tabs id="mode" label="Mode" options={THEMES} value={theme} onChange={chooseTheme} radio />
              <ColorSelector
                legend="Colors"
                value={palette}
                onChange={choosePalette}
                options={PALETTES.map(([key, label]) => ({ value: key, label, color: SWATCH[key] }))}
              />
            </div>
            <div className="group"><TimerNotice /></div>
            <div className="group">
              <button className="list-row" onClick={andClose(onInvite)}>Add a caregiver<Icon name="chevron" size={18} /></button>
              <button className="list-row" onClick={andClose(onPeople)}>People in this circle<Icon name="chevron" size={18} /></button>
              {email ? (
                <button className="list-row" onClick={andClose(onSignOut)}>Sign out of Google</button>
              ) : (
                <div className="list-row google-row"><GoogleButton onClick={andClose(google)} /></div>
              )}
              {demo && (
                <button className="list-row" onClick={andClose(loadDemo)} disabled={seeding}>
                  {seeding ? 'Loading…' : 'Load demo week'}
                </button>
              )}
            </div>
            <div className="group">
              {onHelp && <button className="list-row" onClick={andClose(onHelp)}>Help<Icon name="chevron" size={18} /></button>}
              <button className="list-row" onClick={andClose(() => setFeedback(true))}>{contactTitle}<Icon name="chevron" size={18} /></button>
              <button className="list-row" onClick={andClose(onPrivacy)}>Privacy<Icon name="chevron" size={18} /></button>
              <button className="list-row" onClick={andClose(onExit)}>Exit EVIE</button>
              <button className="list-row danger" onClick={andClose(onLeave)}>Leave this circle</button>
            </div>
            <div className="group credits">
              <span className="field-label">Thank you, PaddlePaddle</span>
              <a className="list-row" href={LABEL_MODEL_URL} target="_blank" rel="noopener noreferrer">PP-OCRv6 tiny, our label scanner<Icon name="external" size={16} /></a>
            </div>
            <p className="muted small version-line">{versionText()}</p>
            <button className="btn" onClick={moreSheet.dismiss}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
