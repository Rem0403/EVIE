// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { deleteField } from 'firebase/firestore';
import { ID_NUMBER_MESSAGE } from './privacy.js';
import {
  INVOLVEMENT_OPTIONS, cleanInvolvement, involvementLabel, involvementPatch, welcomeRows,
} from './involvement.js';

describe('how you’re involved', () => {
  it('offers four answers', () => {
    expect(INVOLVEMENT_OPTIONS).toEqual([['care', 'I help care for them'], ['family', 'Family or friend'], ['self', 'This circle is for me'], ['other', 'Other']]);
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
    expect(involvementLabel({ involvement: 'self' })).toBe('This is their circle');
    expect(involvementLabel({})).toBe('');
  });
  it('drops the note when the answer isn’t Other', () => {
    expect(involvementPatch({ involvement: 'care' })).toEqual({ involvement: 'care', involvementNote: deleteField() });
    expect(involvementPatch({ involvement: 'other', involvementNote: 'Nurse' })).toEqual({ involvement: 'other', involvementNote: 'Nurse' });
  });
});

describe('Help’s rows', () => {
  it('gives caregivers three rows and everyone else two', () => {
    const titles = (rows) => rows.map((r) => r.title);
    expect(titles(welcomeRows('care', 'Maya'))).toEqual(['If a seizure starts', 'Log what happens', 'Starting a shift']);
    for (const answer of ['family', 'other', '']) {
      expect(titles(welcomeRows(answer, 'Maya'))).toEqual(['See how Maya’s doing', 'Maya’s Emergency info']);
    }
    expect(titles(welcomeRows('self', 'Maya'))).toEqual(['Log what happens', 'Your timeline', 'Your Emergency info']);
    expect(welcomeRows('care', 'Maya').map((r) => r.action)).toEqual(['emergency', 'log', 'handoff']);
    expect(welcomeRows('family', 'Maya').map((r) => r.action)).toEqual(['timeline', 'emergency']);
  });
});
