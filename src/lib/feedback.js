import { withTimeout } from './timeout.js';

// Feedback goes to the owner's email through a small Google Apps Script they host (docs/feedback-email.gs), so the
// address is never in the app. Without its URL, Contact only says to send a DM on Reddit. Only the message, the app's version and an
// email address to reply to, if they type one, are sent: nothing from the circle.
const URL = import.meta.env.VITE_FEEDBACK_URL || '';
export const feedbackOn = () => Boolean(URL);
// Or a Google Form (docs/feedback-form.gs), which takes its place in Contact. Only a Google Forms address is used, so
// a slip in .env can't send people somewhere else.
const FORM = import.meta.env.VITE_FEEDBACK_FORM_URL || '';
export const feedbackForm = () => (/^https:\/\/(docs\.google\.com\/forms|forms\.gle)\//.test(FORM) ? FORM : '');
export const FEEDBACK_MAX = 2000;

export async function sendFeedback(message, version, replyTo = '') {
  // Sent as plain text: Apps Script can't answer the browser's check for JSON.
  const res = await withTimeout(fetch(URL, { method: 'POST', body: JSON.stringify({ message, version, ...(replyTo ? { replyTo } : {}) }) }), 20000);
  const answer = await res.json(); // an error page isn't JSON, so it counts as not sent
  if (!answer.ok) throw new Error('feedback refused');
}
