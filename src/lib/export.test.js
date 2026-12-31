import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { buildSummaryPdf, entriesCsv } from './export.js';
import { summaryReport } from './summary.js';

const at = (d, h = 0, m = 0) => new Date(2026, 8, d, h, m).getTime();

describe('entriesCsv', () => {
  it('writes one row per entry, oldest first, with details from detailRows', () => {
    const csv = entriesCsv([
      { type: 'med', occurredAt: at(21, 8, 5), medName: 'Keppra', dose: '250mg', status: 'missed', createdByName: 'Remy' },
      { type: 'seizure', occurredAt: at(20, 7), durationSec: 65, seizureType: 'focal', createdByName: 'Mom' },
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Date,Time,Type,Details,Logged by');
    expect(lines[1]).toBe('2026-09-20,07:00,Seizure,"Type: Focal; Duration: 1m 5s; Rescue med: No",Mom');
    expect(lines[2]).toBe('2026-09-21,08:05,Medication,"Medication: Keppra; Dose: 250mg; Status: Missed",Remy');
  });

  it('escapes quotes and neutralises spreadsheet formulas in typed text', () => {
    const csv = entriesCsv([{ type: 'note', occurredAt: at(20), note: 'said "hi"', createdByName: '=HYPERLINK("x")' }]);
    expect(csv.split('\r\n')[1]).toBe('2026-09-20,00:00,Note,"Note: said ""hi""","\'=HYPERLINK(""x"")"');
  });
});

describe('buildSummaryPdf', () => {
  it('puts the summary text into a PDF', () => {
    const entries = [
      { type: 'seizure', occurredAt: at(26, 7), durationSec: 320, seizureType: 'focal', triggers: ['illness'], note: 'Tired after — slept 2h' },
      { type: 'seizure', occurredAt: at(25, 7), durationSec: 40 },
    ];
    const circle = { personName: 'Maya', profile: { diagnoses: ['epilepsy', 'autism'], diagnosisOther: 'CDKL5' } };
    const doc = buildSummaryPdf(jsPDF, circle, summaryReport(entries, 7, at(27, 12)));
    const out = doc.output();
    expect(out.startsWith('%PDF')).toBe(true);
    expect(out).toContain('Care summary: Maya');
    expect(out).toContain('Diagnoses: Epilepsy, Autism, CDKL5');
    expect(out).toContain('No behavior logged in this range.');
    expect(out).toContain('Illness x1');
    expect(out).toContain('5 min or longer');
    expect(out).toContain('Seizures over time');
    expect(out).toContain('Seizures per day, last 7 days: 2 in total');
    expect(out).toContain('(5 min or longer)'); // the 320s seizure is flagged on its card
    expect(out).toMatch(/Page 1 of [0-9]/);
    expect(out).toContain('Tired after - slept 2h'); // dashes the built-in font can't draw are swapped
    expect(out).not.toMatch(/\(\? /); // no line starts with a "?" from an undrawable character
    expect(out).not.toContain('Questions from the family'); // none to ask
  });

  it('lists medication changes and side effects, and marks the changes on the chart', () => {
    const entries = [
      { type: 'sideeffect', occurredAt: at(26, 9), effects: ['sleepy'], medName: 'Keppra', intensity: 'mild', note: 'Asleep by four' },
      { type: 'medchange', occurredAt: at(24, 8), medName: 'Keppra', change: 'changed', from: '500 mg', to: '750 mg' },
      { type: 'seizure', occurredAt: at(23, 7), durationSec: 40 },
    ];
    const pdf = (list) => buildSummaryPdf(jsPDF, { personName: 'Maya' }, summaryReport(list, 7, at(27, 12))).output();
    const out = pdf(entries);
    expect(out).toContain('Keppra: 500 mg -> 750 mg');
    expect(out).toContain('1 side effect logged since the change');
    expect(out).toContain('Side effects noticed: Sleepy or tired x1');
    expect(out).toContain('Asleep by four');
    expect(out).toContain('Medication changed Sep 24. Green lines mark the changes.');
    const none = pdf([]);
    expect(none).toContain('Medication changes and side effects');
    expect(none).not.toContain('Green lines');
  });

  // Where each piece of text was drawn: its page and height. Letter pages keep their last 64pt for the footer.
  function drawn(questions) {
    const at = [];
    class Spy extends jsPDF {
      constructor(options) {
        super(options);
        const text = this.text;
        this.text = (str, x, y, ...rest) => {
          at.push({ str: String(str), y, page: this.getCurrentPageInfo().pageNumber });
          return text.call(this, str, x, y, ...rest);
        };
      }
    }
    buildSummaryPdf(Spy, { personName: 'Maya' }, summaryReport([], 7, Date.now()), questions);
    return at;
  }
  const many = (n) => Array.from({ length: n }, (_, i) => ({ text: `Question number ${i + 1}, ${'with more to say '.repeat(6)}` }));

  it('puts the questions first, numbered, before the seizure numbers', () => {
    const at = drawn([{ text: 'Is the tiredness from the new dose?' }, { text: 'New plan for school?' }]);
    const strs = at.map((d) => d.str);
    const order = ['Questions from the family', '1.', 'Is the tiredness from the new dose?', '2.', 'New plan for school?', 'Seizures'].map((s) => strs.indexOf(s));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it.each([1, 3, 5, 6, 12, 20, 60])('keeps every question and the seizure numbers on the page with %i questions', (n) => {
    const at = drawn(many(n)).filter((d) => !/^Page |^EVIE care summary/.test(d.str));
    expect(at.filter((d) => d.str.startsWith('Question number'))).toHaveLength(n);
    for (const label of ['Seizures', 'Scheduled doses given']) expect(at.some((d) => d.str === label)).toBe(true);
    expect(Math.max(...at.map((d) => d.y))).toBeLessThanOrEqual(792 - 64);
    // The heading stays with its chart, and the two rows of numbers with each other.
    expect(at.find((d) => d.str === 'Seizures over time').page).toBe(at.find((d) => d.str.startsWith('Seizures per day')).page);
    expect(new Set(['Seizures', 'Scheduled doses given'].map((l) => at.find((d) => d.str === l).page)).size).toBe(1);
  });
});
