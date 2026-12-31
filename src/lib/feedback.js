import { withTimeout } from './timeout.js';

// Feedback goes to the owner's email through a small Google Apps Script they host (docs/feedback-email.gs), so the
// address is never in the app. Without its URL there's no feedback button. Only the message and the app's version
// are sent: not who wrote it, or anything from the circle.
const URL = import.meta.env.VITE_FEEDBACK_URL || '';
export const feedbackOn = () => Boolean(URL);
export const FEEDBACK_MAX = 2000;

export async function sendFeedback(message, version) {
  // Sent as plain text: Apps Script can't answer the browser's check for JSON.
  const res = await withTimeout(fetch(URL, { method: 'POST', body: JSON.stringify({ message, version }) }), 20000);
  const answer = await res.json(); // an error page isn't JSON, so it counts as not sent
  if (!answer.ok) throw new Error('feedback refused');
}
