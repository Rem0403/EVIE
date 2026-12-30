import { expect, it } from 'vitest';
import { newPhotoId, photoChanges } from './medPhotos.js';
import { cleanMeds } from './meds.js';

const med = (extra) => ({ name: 'Keppra', dose: '', times: ['08:00'], ...extra });

it('adds a new photo, and removes the one it replaces', () => {
  expect(photoChanges([med({ photoId: 'old' })], [med({ photoId: 'new', photo: 'data:x' })]))
    .toEqual({ add: [{ id: 'new', photo: 'data:x' }], remove: ['old'] });
});

it('leaves a photo that didn’t change alone, and copes with none', () => {
  expect(photoChanges([med({ photoId: 'p' })], [med({ photoId: 'p' })])).toEqual({ add: [], remove: [] });
  expect(photoChanges(undefined, [med()])).toEqual({ add: [], remove: [] });
});

it('removes the photo when it’s taken off or its medicine is removed', () => {
  expect(photoChanges([med({ photoId: 'p' })], [med({ photoId: '', photo: '' })]).remove).toEqual(['p']);
  expect(photoChanges([med({ photoId: 'p' })], []).remove).toEqual(['p']);
});

it('saves only the photo’s id with the medicine, never the picture', () => {
  expect(cleanMeds([med({ photoId: 'p', photo: 'data:x' })])[0][0]).toEqual({ ...med(), purpose: '', notes: '', photoId: 'p' });
  expect('photoId' in cleanMeds([med({ photoId: '' })])[0][0]).toBe(false);
  expect(cleanMeds([med({ name: '', times: [], photoId: 'p' })])[1]).toBe('Give each medication a name.');
});

it('makes a different id each time', () => expect(newPhotoId()).not.toBe(newPhotoId()));
