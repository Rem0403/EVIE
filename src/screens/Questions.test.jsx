// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/questions.js', () => ({ addQuestion: vi.fn(() => 'q9'), updateQuestion: vi.fn(), deleteQuestion: vi.fn() }));

import Questions from './Questions.jsx';
import { okToLeave } from '../lib/unsaved.js';
import { addQuestion, deleteQuestion, updateQuestion } from '../data/questions.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const tired = { id: 'q1', text: 'Is this tiredness normal?', answer: '', status: 'open', createdAt: 1, createdBy: 'u2', createdByName: 'Mom' };
const plan = { id: 'q2', text: 'New plan for school?', answer: 'Yes, by Friday.', status: 'asked', createdAt: 2, askedAt: 3, createdByName: 'Remy' };
const page = (props) => (
  <Questions circle={{ id: 'c1', personName: 'Maya' }} me={{ uid: 'u1', name: 'Remy' }} questions={[tired, plan]} onBack={vi.fn()} {...props} />
);
const button = (name) => screen.getByRole('button', { name });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const lastToast = () => window.dispatchEvent.mock.calls.at(-1)[0].detail;

it('adds a typed question, signed, and refuses an empty one', () => {
  render(page({ questions: [] }));
  expect(screen.getByText('No questions yet.')).toBeTruthy();
  fireEvent.click(button('Add'));
  expect(screen.getByRole('alert').textContent).toBe('Type the question.');
  expect(addQuestion).not.toHaveBeenCalled();
  type('New question', ' Why? ');
  fireEvent.click(button('Add'));
  expect(addQuestion).toHaveBeenCalledWith('c1', {
    text: 'Why?', answer: '', status: 'open', createdAt: expect.any(Number), createdBy: 'u1', createdByName: 'Remy',
  });
  expect(screen.getByLabelText('New question').value).toBe('');
});

it('says who added a question, and keeps asked ones with their answer in a folded list', () => {
  const { container } = render(page());
  expect(screen.getByText(/^Added by Mom · /)).toBeTruthy();
  const fold = container.querySelector('details');
  expect(fold.open).toBe(false);
  expect(fold.querySelector('summary').textContent).toBe('Asked (1)');
  expect(fold.textContent).toContain('Yes, by Friday.');
  expect(fold.textContent).not.toContain(tired.text);
});

it('marks a question asked with its answer, and Undo puts it back but keeps the answer', () => {
  vi.spyOn(window, 'dispatchEvent');
  render(page());
  fireEvent.click(button(tired.text));
  type('What the doctor said', 'Give it two weeks.');
  fireEvent.click(button('Asked'));
  expect(updateQuestion).toHaveBeenCalledWith('c1', 'q1', {
    status: 'asked', askedAt: expect.any(Number), answer: 'Give it two weeks.', updatedAt: expect.any(Number), updatedByName: 'Remy',
  });
  expect(screen.queryByLabelText('What the doctor said')).toBeNull();
  expect(lastToast().text).toBe('Moved to Asked');
  lastToast().undo();
  expect(updateQuestion).toHaveBeenLastCalledWith('c1', 'q1', { status: 'open', askedAt: 0, updatedAt: expect.any(Number), updatedByName: 'Remy' });
});

it('needs no answer to mark one asked, and can put an asked one back', () => {
  render(page());
  fireEvent.click(button(tired.text));
  fireEvent.click(button('Asked'));
  expect(updateQuestion.mock.calls[0][2]).not.toHaveProperty('answer');
  fireEvent.click(button(plan.text));
  fireEvent.click(button('Ask again'));
  expect(updateQuestion.mock.calls[1][2]).toMatchObject({ status: 'open', askedAt: 0 });
});

it('saves only what changed, and nothing when nothing did', () => {
  render(page());
  fireEvent.click(button(tired.text));
  fireEvent.click(button('Save'));
  expect(updateQuestion).not.toHaveBeenCalled();
  fireEvent.click(button(tired.text));
  type('Question', 'Is this normal?');
  fireEvent.click(button('Save'));
  expect(updateQuestion).toHaveBeenCalledWith('c1', 'q1', { text: 'Is this normal?', updatedAt: expect.any(Number), updatedByName: 'Remy' });
});

it('never wipes an answer someone else saved meanwhile', () => {
  const { rerender } = render(page());
  fireEvent.click(button(tired.text));
  const theirs = { ...tired, answer: 'Mom’s answer', updatedByName: 'Mom' };
  rerender(page({ questions: [theirs, plan] }));
  fireEvent.click(button('Asked')); // typed nothing here: theirs stays
  expect(updateQuestion.mock.calls[0][2]).not.toHaveProperty('answer');
});

it('shows the other answer first when both wrote one, and saving again replaces it', () => {
  const { rerender } = render(page());
  fireEvent.click(button(tired.text));
  type('What the doctor said', 'Mine');
  rerender(page({ questions: [{ ...tired, answer: 'Theirs', updatedByName: 'Mom' }, plan] }));
  fireEvent.click(button('Asked'));
  expect(updateQuestion).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toBe('Mom just wrote: “Theirs” Save again to replace it with yours.');
  expect(screen.getByLabelText('What the doctor said').value).toBe('Mine');
  fireEvent.click(button('Asked'));
  expect(updateQuestion.mock.calls[0][2]).toMatchObject({ answer: 'Mine', status: 'asked' });
});

it('refuses ID numbers in an answer and keeps what was typed', () => {
  render(page());
  fireEvent.click(button(tired.text));
  type('What the doctor said', 'SSN 123-45-6789');
  fireEvent.click(button('Asked'));
  expect(screen.getByRole('alert').textContent).toMatch(/ID numbers/);
  expect(updateQuestion).not.toHaveBeenCalled();
  expect(screen.getByLabelText('What the doctor said').value).toBe('SSN 123-45-6789');
});

it('asks before losing a typed answer or question: closing it, Back, or the bar', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const onBack = vi.fn();
  render(page({ onBack }));
  expect(okToLeave()).toBe(true);
  type('New question', 'Half a quest');
  expect(okToLeave()).toBe(false);
  type('New question', '');
  fireEvent.click(button(tired.text));
  type('What the doctor said', 'Two weeks');
  expect(okToLeave()).toBe(false);
  fireEvent.click(button('Back'));
  expect(onBack).not.toHaveBeenCalled();
  fireEvent.click(button(tired.text));
  expect(screen.getByLabelText('What the doctor said').value).toBe('Two weeks');
  confirm.mockReturnValue(true);
  fireEvent.click(button('Back'));
  expect(onBack).toHaveBeenCalled();
});

it('asks before removing one for everyone', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(page());
  fireEvent.click(button(tired.text));
  fireEvent.click(button('Remove'));
  expect(deleteQuestion).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  fireEvent.click(button('Remove'));
  expect(deleteQuestion).toHaveBeenCalledWith('c1', 'q1');
});

it('never says there are none while loading or when they can’t be loaded', () => {
  const { rerender } = render(page({ questions: [], status: 'loading' }));
  expect(screen.getByText('Loading questions…')).toBeTruthy();
  expect(screen.queryByText('No questions yet.')).toBeNull();
  rerender(page({ questions: [], status: 'failed' }));
  expect(screen.getByRole('alert').textContent).toMatch(/^Couldn’t load all the questions/);
  expect(screen.queryByText('No questions yet.')).toBeNull();
});
