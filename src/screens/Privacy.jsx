import { useState } from 'react';
import Feedback from '../components/Feedback.jsx';
import Icon from '../components/Icon.jsx';
import { feedbackForm, feedbackOn } from '../lib/feedback.js';

// What EVIE keeps, where, who sees it, and how to remove it. Every statement here describes the
// code as it is (see docs/DECISIONS.md); change this page in the same change as the behavior.
export default function Privacy({ onBack }) {
  const [contact, setContact] = useState(false);
  return (
    <section className="stack privacy">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1>Privacy</h1>
      <p className="muted">EVIE holds health information about someone who may not be able to speak for themselves. This is how it’s handled.</p>

      <h2>What EVIE keeps</h2>
      <ul>
        <li>The names you type: yours, and the first name of the person the circle is for.</li>
        <li>How you’re involved, if you say: caregiver, family or friend, or your own words.</li>
        <li>The care plan: emergency number, seizure plan, allergies, diagnoses, medications with their photos, refill dates and how much is left, contacts, routines and documents’ names.</li>
        <li>Logs: seizures, medications and changes to them, side effects, sleep, behavior, goals, notes and handoffs, with who logged them and when.</li>
        <li>Questions for the doctor, and what you write down of the answers.</li>
        <li>The caregiver schedule, the hours people say they’re free, and the family’s list of support programs.</li>
        <li>If you sign in with Google, your Google email address, to recognize you on another phone.</li>
      </ul>

      <h2>Where it’s kept</h2>
      <ul>
        <li>Circle information is stored in Google Firebase, sent over encrypted connections, and encrypted by Google where it’s stored.</li>
        <li><strong>Videos, photos and files added to a log or the care plan’s documents never leave the phone that added them</strong>, apart from the shared photos below and anything you share yourself. Others see only that they exist and whose phone has them.</li>
        <li><strong>Three kinds of photo are shared with the circle:</strong> profile pictures, the circle’s icon, and photos of medicines, in the care plan or with a logged dose. Before taking a medicine’s photo, keep the full name, address and prescription number out of the frame.</li>
        <li>Each phone keeps a copy of the circle so EVIE works without a signal.</li>
        <li>Medicine search happens on this phone: the medicine list comes with EVIE, so nothing you type in it is sent anywhere.</li>
        <li>Medicine labels are read on this phone too: what the camera sees while scanning isn’t saved or sent, and a label’s photo isn’t sent anywhere to be read. Only the medicine and strength you say yes to are filled in, and the rest of its text isn’t kept.</li>
        <li>Only if you tap it, <strong>Send to Google Calendar</strong> copies their name, caregiver names and notes into your own Google account, where Google’s privacy policy applies. <strong>Import from Google Calendar</strong> reads event titles and times from the calendar you pick, and you choose which become shifts. EVIE doesn’t keep the Google access token.</li>
        <li>Only if you tap it, <strong>Send reminders</strong> adds medicine times, follow-up dates and shift times to a calendar in your own Google account, titled with their first name and no other details. This phone remembers which calendar it made and what it sent, so it can tell you when the reminders are out of date.</li>
        <li>Only if you turn it on in More, this phone’s lock screen says a seizure timer is running and when it started, without anyone’s name. It comes from this phone, not a server.</li>
        {feedbackForm() && <li><strong>Contact</strong> links to a Google Form. What you type there goes to Google and the person who runs EVIE. Nothing from your circle is sent.</li>}
        {feedbackOn() && !feedbackForm() && <li>Only if you tap Send, <strong>Send feedback</strong> and <strong>Contact</strong> email your message, EVIE’s version and your email address, if you type it, to the person who runs EVIE, through Google. Nothing from your circle is sent.</li>}
        <li>This phone remembers when you last opened the circle, to show what others logged since.</li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>Everyone in the circle can see everything in it. Anyone with the join code can join, so share it only with people who care for them.</li>
        <li>There are no passwords: anyone holding an unlocked phone that’s in the circle can see it. Keep your phone locked.</li>
        <li>EVIE has no ads, no tracking or analytics, and doesn’t sell or share information with anyone.</li>
        <li>To block automated abuse, EVIE may use Google reCAPTCHA, which Google provides under its own privacy policy.</li>
      </ul>

      <h2>Removing information</h2>
      <ul>
        <li>You can delete any entry you logged, and whoever started the circle can delete anyone’s. Its video and files go too: from this phone straight away, and from another phone the next time EVIE is opened there.</li>
        <li><strong>Leave this circle</strong> (in More) takes you out and clears this phone’s copy, including the videos, photos and files kept only here.</li>
        <li>Whoever started the circle can remove people, and can <strong>delete the circle for everyone</strong> (in People). That removes all its information from EVIE’s database straight away. A copy already on someone’s phone can stay there until they tap <strong>Clear EVIE data from this phone</strong> on the welcome screen.</li>
      </ul>

      <h2>Medicine list</h2>
      <ul>
        <li>
          This product uses publicly available data courtesy of the U.S. National Library of Medicine (NLM), National Institutes of Health, Department of Health and Human Services; NLM is not responsible for the product and does not endorse or recommend this or any other product.
        </li>
        <li>Medicine list: RxTerms, December 2026. It may not include the newest medicines; you can always type a name.</li>
        <li>
          It is not the intention of NLM to provide specific medical advice, but rather to provide users with information to better understand their health and their medications. NLM urges you to consult with a qualified physician for medical advice.
        </li>
      </ul>

      <h2>Please don’t add</h2>
      <p>Social Security, Medicaid, Medicare or insurance numbers. EVIE refuses text that looks like one, because everyone in the circle can read it.</p>

      <p className="muted small">
        EVIE is an early test, for ages 18 and up. It’s not an emergency service and doesn’t give medical advice.
      </p>
      <button className="btn" onClick={() => setContact(true)}>Contact</button>
      {contact && <Feedback title="Contact" onClose={() => setContact(false)} />}
    </section>
  );
}
