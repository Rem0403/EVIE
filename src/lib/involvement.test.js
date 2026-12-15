// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { deleteField } from 'firebase/firestore';
import { ID_NUMBER_MESSAGE } from './privacy.js';
import {
  INVOLVEMENT_OPTIONS, cleanInvolvement, hideWelcome, involvementLabel, involvementPatch, isTipSeen, isWelcomeHidden, markTipSeen,
  showSeizureTip, welcomeRows,
} from './involvement.js';

describe('how you’re involved', () => {
  it('offers three answers', () => {
    expect(INVOLVEMENT_OPTIONS).toEqual([['care', 'I help care for them'], ['family', 'Family or friend'], ['other', 'Other']]);
  });
  it('checks an answer and its note', () => {
    expect(cleanInvolvement('', '')).toEqual([null, 'Choose how you’re involved.']);
    expect(cleanInvolvement('care', 'x')).toEqual([{ involvement: 'care' }, '']);
    expect(cleanInvolvement('family', '')).toEqual([{ involvement: 'family' }, '']);
    expect(cleanInvolvement('other', '  ')).toEqual([null, 'Say how you know them.']);
    expect(cleanInvolvement('other', ' Teacher ')).toEqual([{ involvement: 'other', involvementNote: 'Teacher' }, '']);
    expect(cleanInvolvement('other', 'Medicaid 12345678')).toEqual([null, ID_NUMBER_MESSAGE]);
    expect(cleanInvolvement('other', 'x'.repeat(41))).toEqual([null, 'Keep it to 40 characters.']);
    expect(cleanInvolvement('other', 'x'.repeat(40))[0].involvementNote).toHaveLength(40);
  });
  it('labels each answer for the People screen', () => {
    expect(involvementLabel({ involvement: 'care' })).toBe('Caregiver');
    expect(involvementLabel({ involvement: 'family' })).toBe('Family or friend');
    expect(involvementLabel({ involvement: 'other', involvementNote: 'Teacher' })).toBe('Teacher');
    expect(involvementLabel({})).toBe('');
  });
  it('drops the note when the answer isn’t Other', () => {
    expect(involvementPatch({ involvement: 'care' })).toEqual({ involvement: 'care', involvementNote: deleteField() });
    expect(involvementPatch({ involvement: 'other', involvementNote: 'Nurse' })).toEqual({ involvement: 'other', involvementNote: 'Nurse' });
  });
});

describe('the welcome card', () => {
  it('gives caregivers three rows and everyone else two', () => {
    const titles = (rows) => rows.map((r) => r.title);
    expect(titles(welcomeRows('care', 'Maya'))).toEqual(['If a seizure starts', 'Log what happens', 'Starting a shift']);
    for (const answer of ['family', 'other', '']) {
      expect(titles(welcomeRows(answer, 'Maya'))).toEqual(['See how Maya’s doing', 'Maya’s Emergency info']);
    }
    expect(welcomeRows('care', 'Maya').map((r) => r.action)).toEqual(['emergency', 'log', 'handoff']);
    expect(welcomeRows('family', 'Maya').map((r) => r.action)).toEqual(['timeline', 'emergency']);
    expect(welcomeRows('care', 'Maya')[2].text).toBe('Tap Take over on the card about who’s with Maya, so everyone knows.');
  });
  it('remembers Got it per circle, and the tip once per phone', () => {
    localStorage.clear();
    expect(isWelcomeHidden('c1')).toBe(false);
    hideWelcome('c1');
    expect(isWelcomeHidden('c1')).toBe(true);
    expect(isWelcomeHidden('c2')).toBe(false);
    expect(isTipSeen()).toBe(false);
    markTipSeen();
    expect(isTipSeen()).toBe(true);
  });
  it('still remembers them until the app reloads when the phone blocks storage', () => {
    const blocked = () => { throw new Error('blocked'); };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    try {
      expect(isWelcomeHidden('c9')).toBe(false);
      hideWelcome('c9');
      expect(isWelcomeHidden('c9')).toBe(true);
      expect(isWelcomeHidden('c8')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('the Seizure-button tip', () => {
  const at = (o) => showSeizureTip({ screen: 'home', sheetOpen: false, welcomeShowing: false, seen: false, ...o });
  it('shows only on Home, with nothing over it, after the welcome card, and once', () => {
    expect(at({})).toBe(true);
    expect(at({ screen: 'other' })).toBe(false);
    expect(at({ sheetOpen: true })).toBe(false);
    expect(at({ welcomeShowing: true })).toBe(false);
    expect(at({ seen: true })).toBe(false);
    expect(at({ welcomeShowing: undefined })).toBe(false); // your record hasn't loaded yet, so it can't flash
  });
});
