import { findIdNumber, ID_NUMBER_MESSAGE } from './privacy.js';

// Questions the family wants to ask the doctor. Each is a doc in circles/{id}/questions: open ones print
// at the top of the care summary PDF, and asked ones keep what the doctor said.
// Sizes match validQuestion in firestore.rules.
export const QUESTION_MAX = 300;
export const ANSWER_MAX = 2000;

// Form → stored fields, or an error to show.
export function cleanQuestion({ text, answer = '' }) {
  const q = { text: text.trim(), answer: answer.trim() };
  if (!q.text) return [null, 'Type the question.'];
  if (findIdNumber(`${q.text}\n${q.answer}`)) return [null, ID_NUMBER_MESSAGE];
  return [q, null];
}

// Still to ask, oldest first: the order they're printed in.
export const openQuestions = (questions) => questions
  .filter((q) => q.status !== 'asked').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

// Already asked, latest first.
export const askedQuestions = (questions) => questions
  .filter((q) => q.status === 'asked').sort((a, b) => (b.askedAt || 0) - (a.askedAt || 0));

// A made-up person's questions (demoPeople.js) as saved ones, a day apart so they keep their order.
// One with an answer has been asked.
export function demoQuestions(list, now, me) {
  const day = 24 * 3600 * 1000;
  return list.map(({ text, answer = '' }, i) => ({
    text, answer, status: answer ? 'asked' : 'open', askedAt: answer ? now - day : 0,
    createdAt: now - (list.length - i + 1) * day, createdBy: me.uid, createdByName: me.name,
  }));
}
