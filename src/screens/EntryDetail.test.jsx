// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../data/entries.js', () => ({ deleteEntry: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/circles.js', () => ({ ownerOf: (c) => c.memberIds[0], updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/clips.js', () => ({ attachClip: vi.fn() }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn(), subscribeMedPhoto: vi.fn(() => () => {}) }));
vi.mock('../lib/mediaStore.js', () => ({ getMedia: vi.fn(() => Promise.resolve(undefined)), putMedia: vi.fn(), deleteMedia: vi.fn(() => Promise.resolve()) }));

import EntryDetail from './EntryDetail.jsx';
import { deleteEntry } from '../data/entries.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { deleteMedia } from '../lib/mediaStore.js';

const circle = { id: 'c1', personName: 'Maya', memberIds: ['mom', 'sam', 'lee'] }; // mom started it
const seizure = { id: 'e1', type: 'seizure', occurredAt: Date.now(), durationSec: 60, clipStatus: 'done', createdBy: 'sam', createdByName: 'Sam' };
const show = (uid, entry = seizure) => {
  const onBack = vi.fn();
  render(<EntryDetail circle={circle} entry={entry} me={{ uid, name: uid }} onBack={onBack} />);
  return onBack;
};
const answer = (name = 'Delete') => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name }));
const button = () => screen.queryByRole('button', { name: 'Delete entry' });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

it('lets the author delete it, along with its video on this phone', () => {
  const onBack = show('sam');
  fireEvent.click(button());
  expect(deleteEntry).not.toHaveBeenCalled(); // it asks first
  expect(screen.getByRole('alertdialog', { name: 'Delete this entry for everyone? Its video will be deleted too.' })).toBeTruthy();
  answer();
  expect(deleteEntry).toHaveBeenCalledWith('c1', 'e1');
  expect(deleteMedia).toHaveBeenCalledWith('clip:e1');
  expect(onBack).toHaveBeenCalled();
});

it('lets whoever started the circle delete someone else’s, naming whose it is', () => {
  show('mom');
  fireEvent.click(button());
  expect(screen.getByRole('alertdialog', { name: 'Delete the entry Sam logged for everyone? Its video will be deleted too.' })).toBeTruthy();
  answer();
  expect(deleteEntry).toHaveBeenCalledWith('c1', 'e1');
});

it('shows no Delete to anyone else', () => {
  show('lee');
  expect(button()).toBeNull();
});

it('deletes nothing when the answer is Cancel', () => {
  const onBack = show('sam');
  fireEvent.click(button());
  answer('Cancel');
  expect(deleteEntry).not.toHaveBeenCalled();
  expect(deleteMedia).not.toHaveBeenCalled();
  expect(onBack).not.toHaveBeenCalled();
});

it('takes a dose’s shared photo with it', () => {
  show('mom', { id: 'm1', type: 'med', medName: 'Keppra', status: 'given', occurredAt: Date.now(), photoStatus: 'shared', createdBy: 'sam', createdByName: 'Sam' });
  fireEvent.click(button());
  answer();
  expect(saveMedPhotos).toHaveBeenCalledWith('c1', 'mom', { add: [], remove: ['m1'] });
});
