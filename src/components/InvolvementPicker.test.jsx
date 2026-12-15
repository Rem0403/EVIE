// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import InvolvementPicker from './InvolvementPicker.jsx';

afterEach(cleanup);

it('asks how you’re involved, with a note field only for Other', () => {
  const onChange = vi.fn();
  const { rerender } = render(<InvolvementPicker legend="How are you involved with them?" value="" note="" onChange={onChange} />);
  const group = screen.getByRole('group', { name: 'How are you involved with them?' });
  expect([...group.querySelectorAll('.chip')].map((c) => c.textContent)).toEqual(['I help care for them', 'Family or friend', 'Other']);
  expect(screen.queryByLabelText('How do you know them?')).toBeNull();
  fireEvent.click(screen.getByText('Other'));
  expect(onChange).toHaveBeenLastCalledWith({ involvement: 'other', note: '' });
  rerender(<InvolvementPicker legend="How are you involved with them?" value="other" note="" onChange={onChange} />);
  const note = screen.getByLabelText('How do you know them?');
  expect(note.placeholder).toBe('e.g. teacher, nurse, neighbor');
  expect(note.maxLength).toBe(40);
  fireEvent.change(note, { target: { value: 'Teacher' } });
  expect(onChange).toHaveBeenLastCalledWith({ involvement: 'other', note: 'Teacher' });
  expect(screen.getByText('Other').getAttribute('aria-pressed')).toBe('true');
});
