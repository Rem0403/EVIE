import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Tabs, { tabPanelProps } from '../components/Tabs.jsx';
import Media from '../components/Media.jsx';
import Icon from '../components/Icon.jsx';
import Loader from '../components/Loader.jsx';
import Skeleton from '../components/Skeleton.jsx';
import SeizureChart from '../components/SeizureChart.jsx';
import { historyNeeded, LONG_SEIZURE_SEC, summaryReport } from '../lib/summary.js';
import { downloadBlob, downloadSummaryPdf, entriesCsv, fileDate } from '../lib/export.js';
import { progressText } from '../lib/goals.js';
import { openQuestions } from '../lib/questions.js';
import { sideEffectQuestion } from '../lib/medChanges.js';
import { afterText, diagnosisText, effectsText, formatDuration, formatTime, INTENSITY, labelOf, medChangeText, SEIZURE_TYPES, SLEEP_QUALITY } from '../lib/format.js';

const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days']];
const shortDate = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
// "Dec 24–30", or "Oct 2 – Dec 30" across months.
const shortRange = (a, b) => (new Date(a).getMonth() === new Date(b).getMonth() ? `${shortDate(a)}–${new Date(b).getDate()}` : `${shortDate(a)} – ${shortDate(b)}`);

// "Focal ×1" is just "Focal"; "×2" and up stay.
const once = (text) => text.replace(/ ×1(?=,|$)/g, '');
const hasMarks = (day) => day.seizures > 0 || day.missedMeds > 0 || Boolean(day.sleepQuality);

// One screen: the seizures, any patterns, a short list of the rest, then two lists folded away.
// loadedDays: how many days of entries have fully arrived. The summary waits for enough (its range
// plus the range before it) so the numbers, and any PDF or CSV, never come from a partial history.
export default function Summary({
  circle, entries, days, loadedDays = Infinity, onNeedHistory = () => {}, onDaysChange, onBack, onOpen,
  questions = [], questionsStatus = 'ready', onQuestions, onAsk,
}) {
  const [exportError, setExportError] = useState('');
  const ready = loadedDays >= historyNeeded(days);
  useEffect(() => {
    onNeedHistory(historyNeeded(days));
  }, [days]);
  // Recomputed only when the entries or the range change, not on every render.
  const report = useMemo(() => summaryReport(entries, days), [entries, days]);
  const { start, end, inRange, stats, strip, seizures, medChanges, sideEffects } = report;
  // Only what was logged gets a row; the PDF also says what wasn't.
  const facts = [
    ['Type', once(report.typeText)],
    ['Triggers', once(report.triggerText)],
    ['Doses given', report.doseText !== '—' && report.doseText],
    ['Behavior', once(report.behaviorText)],
    ['Often before', once(report.beforeText)],
    ['What helped', once(report.helpedText)],
    ['Goals', report.goals.length > 0 && report.goals.map((g, i) => <div key={i}>{g.title}: {progressText(g)}</div>)],
  ].filter(([, value]) => value);
  const page = useRef(null);
  const toAsk = useMemo(() => openQuestions(questions), [questions]);
  // Ask the doctor about the side effects: one tap adds the question, unless it's already on the list.
  const question = sideEffects.length > 0 ? sideEffectQuestion(sideEffects) : '';
  const asking = toAsk.some((q) => q.text === question);
  // The PDF and Print carry the questions, so they wait for all of them, unless they can't be loaded at all.
  const canPrint = ready && ['ready', 'failed'].includes(questionsStatus);

  // Day by day and the seizure list start closed; Print opens them.
  useEffect(() => {
    const openAll = () => page.current?.querySelectorAll('details').forEach((d) => { d.open = true; });
    window.addEventListener('beforeprint', openAll);
    return () => window.removeEventListener('beforeprint', openAll);
  }, []);

  function downloadCsv() {
    // The byte-order mark makes Excel read the file as UTF-8.
    downloadBlob(new Blob(['﻿', entriesCsv(inRange)], { type: 'text/csv' }), `EVIE-log-${fileDate(end)}.csv`);
  }

  async function downloadPdf() {
    setExportError('');
    try {
      await downloadSummaryPdf(circle, report, toAsk);
    } catch (err) {
      console.error(err);
      setExportError("Couldn't make the PDF. Check your connection and try again, or use Print.");
    }
  }

  return (
    <section className="stack summary-page" ref={page}>
      <div className="spread no-print" style={{ flexWrap: 'wrap' }}>
        <button className="btn ghost small" onClick={onBack}><Icon name="back" size={16} />Back</button>
        <div className="row">
          <button className="btn small" onClick={downloadPdf} disabled={!canPrint} aria-label="Download PDF">PDF</button>
          <button className="btn small" onClick={downloadCsv} disabled={!ready} aria-label="Download CSV">CSV</button>
          <button className="btn small" onClick={() => window.print()} disabled={!canPrint}>Print</button>
        </div>
      </div>
      {exportError && <p className="error no-print">{exportError}</p>}

      <div className="sum-title">
        <h1>Care summary</h1>
        <p className="muted">{circle.personName} · {shortRange(start, end)}</p>
      </div>
      <div className="print-only">
        {diagnosisText(circle.profile) && <p>Diagnoses: {diagnosisText(circle.profile)}</p>}
        <p className="muted small">Made {shortDate(end)} at {formatTime(end)} from EVIE</p>
        {toAsk.length > 0 && (
          <>
            <h2>Questions from the family</h2>
            <ol className="print-questions">{toAsk.map((q) => <li key={q.id}>{q.text}</li>)}</ol>
          </>
        )}
      </div>

      <div className="group no-print">
        <button className="list-row" onClick={onQuestions}>
          Questions for the doctor
          <span className="row-count">{toAsk.length > 0 && <span className="muted">{toAsk.length}</span>}<Icon name="chevron" size={18} /></span>
        </button>
      </div>
      {questionsStatus === 'failed' && (
        <p className="error" role="alert">Couldn’t load all the questions. Some may be missing from the PDF and Print.</p>
      )}

      <div className="no-print">
        <Tabs id="range" label="Date range" options={RANGES} value={days} onChange={onDaysChange} />
      </div>

      {!ready && (
        <div aria-busy="true">
          <div className="loader-row"><Loader label={`Loading ${historyNeeded(days)} days of history…`} /></div>
          <Skeleton kind="stats" />
        </div>
      )}
      {ready && (
      <div {...tabPanelProps('range', days)} className="stack tab-panel">
        <section className="card sum-seizures">
          <div className="sum-top">
            <h2><span className="sum-count">{stats.count}</span> {stats.count === 1 ? 'seizure' : 'seizures'}</h2>
            <div className="muted small">
              <p>{report.seizureFree} seizure-free {report.seizureFree === 1 ? 'day' : 'days'}</p>
              {report.prevCount !== null && <p>Previous {days} days: {report.prevCount}</p>}
            </div>
          </div>
          {stats.count > 0 && (
            <>
              <SeizureChart bars={report.bars} days={days} changes={medChanges} />
              <dl className="sum-grid">
                <div><dt>Average</dt><dd>{formatDuration(stats.avgDurationSec)}</dd></div>
                <div><dt>Longest</dt><dd>{formatDuration(stats.maxDurationSec)}</dd></div>
                <div><dt>Rescue meds</dt><dd>{stats.rescueCount}</dd></div>
                <div><dt>5+ min</dt><dd>{report.longCount}</dd></div>
                <div><dt>Clusters<span className="print-only">(2+ in 24h)</span></dt><dd>{report.clusters}</dd></div>
                <div><dt>During sleep</dt><dd>{report.sleepCount}</dd></div>
              </dl>
            </>
          )}
        </section>

        {(medChanges.length > 0 || sideEffects.length > 0) && (
          <section className="card sum-meds">
            {medChanges.length > 0 && <h2>Medication changes</h2>}
            {medChanges.map((c) => (
              <div key={c.id}>
                <button type="button" className="sum-open" onClick={() => onOpen(c.id)}>
                  <strong>{medChangeText(c)}</strong>
                  <span className="muted small">{shortDate(c.occurredAt)}<Icon name="chevron" size={14} /></span>
                </button>
                {c.effectsSince > 0 && <p className="small">{c.effectsSince} side {c.effectsSince === 1 ? 'effect' : 'effects'} logged since the change</p>}
              </div>
            ))}
            {sideEffects.length > 0 && (
              <>
                <h2>Side effects</h2>
                <p>{once(report.sideEffectText)}</p>
                {onAsk && (
                  <button type="button" className="btn small no-print" disabled={asking || questionsStatus === 'loading'} onClick={() => onAsk(question)}>
                    {asking ? 'In your questions' : 'Ask the doctor about this'}
                  </button>
                )}
              </>
            )}
            <p className="muted small">From your logs, not medical advice.</p>
          </section>
        )}

        {report.patterns.length > 0 && (
          <section className="card sum-patterns">
            <h2>Seizure patterns</h2>
            <dl className="detail-rows no-print">
              {report.patterns.map((p) => <Fragment key={p.id}><dt>{p.matched} of {p.total}</dt><dd>{p.short}</dd></Fragment>)}
            </dl>
            {report.patterns.map((p) => <p key={p.id} className="print-only">{p.text}</p>)}
            <p className="muted small">From your logs, not medical advice.</p>
          </section>
        )}

        {facts.length > 0 && (
          <section className="card">
            <h2 className="sr-only">Details</h2>
            <dl className="detail-rows">
              {facts.map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}
            </dl>
          </section>
        )}

        {(seizures.length > 0 || sideEffects.length > 0 || strip.some(hasMarks)) && (
          <div className="card sum-folds">
            {strip.some(hasMarks) && (
              <details className="fold">
                <summary><h2>Day by day</h2></summary>
                <div className="strip">
                  {strip.map((d) => (
                    <div key={d.date} className={`strip-row${hasMarks(d) ? '' : ' blank'}`}>
                      <span>{shortDate(d.date)}</span>
                      <span className="strip-marks">
                        {d.seizures > 0 && <span className="with-icon type-seizure"><Icon name="seizure" size={15} />{d.seizures} {d.seizures === 1 ? 'seizure' : 'seizures'}</span>}
                        {d.missedMeds > 0 && <span className="with-icon type-med"><Icon name="med" size={15} />{d.missedMeds} missed</span>}
                      </span>
                      {d.sleepQuality && (
                        <span className="sleep-q">
                          <span className={`dot q${d.sleepQuality}`} aria-hidden="true" />
                          <span className="small muted">{labelOf(SLEEP_QUALITY, d.sleepQuality)} sleep</span>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </details>
            )}
            {sideEffects.length > 0 && (
              <details className="fold">
                <summary><h2>Side effect list</h2></summary>
                {sideEffects.map((s) => (
                  <div key={s.id} className="sum-seizure">
                    <button type="button" className="sum-open" onClick={() => onOpen(s.id)}>
                      <strong>{effectsText(s.effects)}</strong>
                      <span className="muted small">{shortDate(s.occurredAt)}, {formatTime(s.occurredAt)}<Icon name="chevron" size={14} /></span>
                    </button>
                    {(s.medName || s.intensity) && <p className="small">{[s.medName, s.intensity && labelOf(INTENSITY, s.intensity)].filter(Boolean).join(' · ')}</p>}
                    {s.note && <p className="small">{s.note}</p>}
                  </div>
                ))}
              </details>
            )}
            {seizures.length > 0 && (
              <details className="fold">
                <summary><h2>Seizure list</h2></summary>
                {seizures.map((s) => (
                  <div key={s.id} className="sum-seizure">
                    <button type="button" className="sum-open" onClick={() => onOpen(s.id)}>
                      <strong>{labelOf(SEIZURE_TYPES, s.seizureType || 'unknown')} · {formatDuration(s.durationSec)}</strong>
                      {(s.durationSec || 0) >= LONG_SEIZURE_SEC && <span className="entry-warn">5+ min</span>}
                      <span className="muted small">{shortDate(s.occurredAt)}, {formatTime(s.occurredAt)}<Icon name="chevron" size={14} /></span>
                    </button>
                    {s.rescueMedGiven && <p className="small">Rescue med given</p>}
                    {s.after?.length > 0 && <p className="small">Afterward: {afterText(s)}</p>}
                    {s.note && <p className="small">{s.note}</p>}
                    {s.clipStatus === 'done' && (
                      <>
                        <div className="no-print"><Media entry={s} kind="clip" className="entry-clip" /></div>
                        <p className="small print-only">Video clip available in the EVIE app</p>
                      </>
                    )}
                  </div>
                ))}
              </details>
            )}
          </div>
        )}
      </div>
      )}
    </section>
  );
}
