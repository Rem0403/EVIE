// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import InvolvementPicker from './InvolvementPicker.jsx';

afterEach(cleanup);

it('asks for your role, with a note field only for Other', () => {
  const onChange = vi.fn();
  const { rerender } = render(<InvolvementPicker value="" note="" onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Your role Choose' }));
  expect(screen.getAllByRole('menuitemradio').map((c) => c.textContent)).toEqual(['I help care for them', 'Family or friend', 'This circle is for me', 'Other']);
  expect(screen.queryByLabelText('How you know them')).toBeNull();
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Other' }));
  expect(onChange).toHaveBeenLastCalledWith({ involvement: 'other', note: '' });
  rerender(<InvolvementPicker value="other" note="" onChange={onChange} />);
  const note = screen.getByLabelText('How you know them');
  expect(note.placeholder).toBe('e.g. teacher, nurse, neighbor');
  expect(note.maxLength).toBe(40);
  fireEvent.change(note, { target: { value: 'Teacher' } });
  expect(onChange).toHaveBeenLastCalledWith({ involvement: 'other', note: 'Teacher' });
  expect(screen.getByRole('button', { name: 'Your role Other' })).toBeTruthy();
});
