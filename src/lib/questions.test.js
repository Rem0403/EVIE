import { expect, it } from 'vitest';
import { askedQuestions, cleanQuestion, demoQuestions, openQuestions } from './questions.js';
import { DEMO_QUESTIONS } from './demoWeek.js';

it('trims a question and its answer, and needs only the question', () => {
  expect(cleanQuestion({ text: ' Why? ', answer: ' Because. ' })).toEqual([{ text: 'Why?', answer: 'Because.' }, null]);
  expect(cleanQuestion({ text: 'Why?' })).toEqual([{ text: 'Why?', answer: '' }, null]);
  expect(cleanQuestion({ text: '  ' })).toEqual([null, 'Type the question.']);
});

it('refuses ID numbers in the question or the answer', () => {
  expect(cleanQuestion({ text: 'Is 123-45-6789 right?' })[1]).toMatch(/ID numbers/);
  expect(cleanQuestion({ text: 'Which plan?', answer: 'Medicaid 1234567890' })[1]).toMatch(/ID numbers/);
});

it('lists what’s left to ask oldest first, and what was asked latest first', () => {
  const list = [
    { id: 'b', status: 'open', createdAt: 2 }, { id: 'x', status: 'asked', createdAt: 1, askedAt: 5 },
    { id: 'a', status: 'open', createdAt: 1 }, { id: 'y', status: 'asked', createdAt: 0, askedAt: 9 },
  ];
  expect(openQuestions(list).map((q) => q.id)).toEqual(['a', 'b']);
  expect(askedQuestions(list).map((q) => q.id)).toEqual(['y', 'x']);
});

it('saves demo questions in order, signed, in the past, and asked when they have an answer', () => {
  const now = Date.now();
  const saved = demoQuestions(DEMO_QUESTIONS, now, { uid: 'u1', name: 'Remy' });
  for (const q of saved) {
    expect(cleanQuestion(q)).toEqual([{ text: q.text, answer: q.answer }, null]);
    expect(q).toMatchObject({ createdBy: 'u1', createdByName: 'Remy' });
    expect(q.createdAt).toBeLessThan(now);
  }
  expect(openQuestions(saved).map((q) => q.text)).toEqual(DEMO_QUESTIONS.slice(1).map((q) => q.text));
  expect(askedQuestions(saved)).toHaveLength(1);
  expect(saved[0].askedAt).toBeGreaterThan(saved[0].createdAt);
});
