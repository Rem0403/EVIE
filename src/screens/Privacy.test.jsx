// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Privacy from './Privacy.jsx';

afterEach(cleanup);

it('says what Google Calendar send and import do with the schedule', () => {
  render(<Privacy onBack={vi.fn()} />);
  const text = screen.getByRole('heading', { name: 'Privacy' }).closest('section').textContent;
  expect(text).toMatch(/copies their name, caregiver names and notes into your own Google account/);
  expect(text).toMatch(/reads event titles and times from the calendar you pick/);
  expect(text).toMatch(/doesn’t keep the Google access token/);
});

it('credits NLM for the medicine list, says how current it is, and carries NLM’s disclaimer', () => {
  render(<Privacy onBack={vi.fn()} />);
  const text = screen.getByRole('heading', { name: 'Privacy' }).closest('section').textContent;
  expect(text).toMatch(/This product uses publicly available data courtesy of the U\.S\. National Library of Medicine \(NLM\), National Institutes of Health, Department of Health and Human Services; NLM is not responsible for the product and does not endorse or recommend this or any other product\./);
  expect(text).toMatch(/Medicine list: RxTerms, December 2026\. It may not include the newest medicines; you can always type a name\./);
  expect(text).toMatch(/It is not the intention of NLM to provide specific medical advice, but rather to provide users with information to better understand their health and their medications\. NLM urges you to consult with a qualified physician for medical advice\./);
  expect(text).toMatch(/Medicine search happens on this phone/);
  expect(text).toMatch(/Medicine labels are read on this phone too/);
  expect(text).toMatch(/lock screen says a seizure timer is running and when it started, without anyone’s name/);
});

it('says it keeps how you’re involved, if you say', () => {
  render(<Privacy onBack={vi.fn()} />);
  expect(screen.getByText('How you’re involved, if you say: caregiver, family or friend, or your own words.')).toBeTruthy();
});

it('says what Send reminders puts in your Google Calendar, and what it leaves out', () => {
  render(<Privacy onBack={() => {}} />);
  expect(document.body.textContent).toContain(
    'Send reminders adds medicine times, follow-up dates and shift times to a calendar in your own Google account, titled with their first name and no other details.',
  );
});
