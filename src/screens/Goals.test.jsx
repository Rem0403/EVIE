// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/goals.js', () => ({ addGoal: vi.fn(() => 'g9'), updateGoal: vi.fn(), deleteGoal: vi.fn() }));
vi.mock('../data/entries.js', () => ({ addEntry: vi.fn(() => 'e9'), deleteEntry: vi.fn() }));

import Goals from './Goals.jsx';
import GoalForm from './GoalForm.jsx';
import { addGoal, deleteGoal, updateGoal } from '../data/goals.js';
import { addEntry, deleteEntry } from '../data/entries.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const circle = { id: 'c1', personName: 'Maya' };
const me = { uid: 'u1', name: 'Remy' };
const handlers = () => ({ me, onBack: vi.fn(), onEdit: vi.fn(), onPractice: vi.fn(), onOpen: vi.fn() });
const DAY = 24 * 3600 * 1000;
const talk = { id: 'g1', title: 'Ask for more', area: 'communication', status: 'active', workingWith: 'speech therapist', details: 'Counts if she signs it.', createdAt: 2 };
const shoes = { id: 'g2', title: 'Shoes on', area: 'other', status: 'met', workingWith: '', details: '', createdAt: 1 };
const tryOf = (id, ago, result, goalId = 'g1') => ({ id, type: 'goal', goalId, goalTitle: 'Ask for more', result, occurredAt: Date.now() - ago });
const button = (name) => screen.getByRole('button', { name });
// The undo of the last toast, as tapping Undo would run it.
const lastUndo = () => window.dispatchEvent.mock.calls.at(-1)[0].detail.undo;

it('adds a goal typed on the page, signed, with only a title needed', () => {
  render(<Goals circle={circle} goals={[]} entries={[]} {...handlers()} />);
  expect(screen.getByText('No goals yet.')).toBeTruthy();
  const field = screen.getByLabelText('New goal');
  fireEvent.click(button('Add'));
  expect(screen.getByRole('alert').textContent).toBe('Say what the goal is.');
  expect(addGoal).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: ' Ask for more ' } });
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(button('Add'));
  expect(addGoal).toHaveBeenCalledWith('c1', expect.objectContaining({
    title: 'Ask for more', area: 'other', status: 'active', createdBy: 'u1', createdByName: 'Remy',
  }));
  expect(field.value).toBe('');
});

it('shows placeholder cards, not "No goals yet", while goals are loading', () => {
  const { container } = render(<Goals circle={circle} goals={[]} entries={[]} loading {...handlers()} />);
  expect(container.querySelectorAll('.sk-item')).toHaveLength(2);
  expect(screen.getByRole('status').textContent).toBe('Loading goals…');
  expect(screen.queryByText('No goals yet.')).toBeNull();
});

it('shows the last two weeks of tries as dots, oldest first, and in words', () => {
  const entries = [tryOf('a', 1000, 'own'), tryOf('b', 2000, 'help'), tryOf('c', 3000, 'not_yet'), tryOf('d', 30 * DAY, 'own'), tryOf('x', 1000, 'own', 'g2')];
  const { container } = render(<Goals circle={circle} goals={[talk]} entries={entries} {...handlers()} />);
  expect([...container.querySelectorAll('.goal-dots .goal-dot')].map((d) => d.className)).toEqual(['goal-dot not_yet', 'goal-dot help', 'goal-dot own']);
  expect(screen.getByText('Last 2 weeks: 1 on their own · 1 with help · 1 not yet')).toBeTruthy();
});

it('logs a try with one tap, signed and timed now, and can undo it', () => {
  vi.spyOn(window, 'dispatchEvent');
  render(<Goals circle={circle} goals={[talk]} entries={[]} {...handlers()} />);
  const before = Date.now();
  fireEvent.click(button('With help'));
  fireEvent.click(button('With help')); // a double tap is one try
  expect(addEntry).toHaveBeenCalledTimes(1);
  const [id, entry] = addEntry.mock.calls[0];
  expect([id, entry]).toEqual(['c1', {
    type: 'goal', goalId: 'g1', goalTitle: 'Ask for more', result: 'help', createdBy: 'u1', createdByName: 'Remy', occurredAt: expect.any(Number),
  }]);
  expect(entry.occurredAt).toBeGreaterThanOrEqual(before);
  lastUndo()();
  expect(deleteEntry).toHaveBeenCalledWith('c1', 'e9');
});

it('counts a second try a moment later', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  render(<Goals circle={circle} goals={[talk]} entries={[]} {...handlers()} />);
  fireEvent.click(button('Not yet'));
  clock.mockReturnValue(1_800_000_001_000);
  fireEvent.click(button('On their own'));
  expect(addEntry.mock.calls.map((c) => c[1].result)).toEqual(['not_yet', 'own']);
});

it('opens a goal for its details, latest tries, another day and editing', () => {
  const h = handlers();
  const entries = Array.from({ length: 7 }, (_, i) => tryOf(`e${i}`, i * DAY + 1000, 'own'));
  const { container } = render(<Goals circle={circle} goals={[talk]} entries={entries} {...h} />);
  expect(container.querySelector('.goal-more')).toBeNull();
  fireEvent.click(button('Ask for more'));
  expect(button('Ask for more').getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByText('Speech and communication · with speech therapist')).toBeTruthy();
  expect(screen.getByText('Counts if she signs it.')).toBeTruthy();
  const tries = container.querySelectorAll('.goal-try');
  expect(tries).toHaveLength(5);
  fireEvent.click(tries[0]);
  expect(h.onOpen).toHaveBeenCalledWith('e0');
  fireEvent.click(button('Other day or note'));
  expect(h.onPractice).toHaveBeenCalledWith('g1');
  fireEvent.click(button('Edit Ask for more'));
  expect(h.onEdit).toHaveBeenCalledWith('g1');
});

it('marks a goal met from its card, and can undo that', () => {
  vi.spyOn(window, 'dispatchEvent');
  render(<Goals circle={circle} goals={[talk]} entries={[]} {...handlers()} />);
  fireEvent.click(button('Ask for more'));
  fireEvent.click(button('Working on it')); // already is
  expect(updateGoal).not.toHaveBeenCalled();
  fireEvent.click(button('Met'));
  expect(updateGoal).toHaveBeenLastCalledWith('c1', 'g1', { status: 'met', updatedAt: expect.any(Number), updatedByName: 'Remy' });
  lastUndo()();
  expect(updateGoal).toHaveBeenLastCalledWith('c1', 'g1', expect.objectContaining({ status: 'active' }));
});

it('keeps a met goal to one line, with nothing to log', () => {
  const { container } = render(<Goals circle={circle} goals={[shoes, talk]} entries={[]} {...handlers()} />);
  const cards = [...container.querySelectorAll('.card.goal')];
  expect(cards.map((c) => c.querySelector('h2').textContent)).toEqual(['Ask for more ', 'Shoes on Met']);
  expect(cards[1].querySelector('.goal-results')).toBeNull();
  fireEvent.click(button('Shoes on Met'));
  expect(screen.queryByText('Other')).toBeNull(); // no area was chosen, so none is named
  expect(screen.queryByText('Other day or note')).toBeNull();
});

it('edits a goal without changing who made it, or a status someone else just set', () => {
  render(<GoalForm circle={circle} me={me} goal={{ ...talk, createdBy: 'u2' }} onDone={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Goal'), { target: { value: 'Ask for help' } });
  fireEvent.click(screen.getByText('Social'));
  fireEvent.click(screen.getByText('Save'));
  const [circleId, id, patch] = updateGoal.mock.calls[0];
  expect([circleId, id]).toEqual(['c1', 'g1']);
  expect(patch).toEqual({
    title: 'Ask for help', area: 'social', workingWith: 'speech therapist', details: 'Counts if she signs it.', updatedAt: expect.any(Number), updatedByName: 'Remy',
  });
});

it('needs a goal title, and confirms before removing', () => {
  render(<GoalForm circle={circle} me={me} goal={{ ...talk, title: '' }} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Say what the goal is.')).toBeTruthy();
  expect(updateGoal).not.toHaveBeenCalled();
  cleanup();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<GoalForm circle={circle} me={me} goal={{ id: 'g1', title: 'Old', status: 'active' }} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('Remove goal'));
  expect(deleteGoal).toHaveBeenCalledWith('c1', 'g1');
});

it('says when a goal was last practiced, if not in the last two weeks', () => {
  const { container } = render(<Goals circle={circle} goals={[talk]} entries={[tryOf('e1', 20 * DAY, 'own')]} {...handlers()} />);
  expect(screen.getByText(/^Last practiced [A-Z][a-z]{2}, [A-Z][a-z]{2} \d+$/)).toBeTruthy();
  expect(container.querySelector('.goal-dots')).toBeNull();
});
