// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CircleIconPicker from './CircleIconPicker.jsx';

afterEach(cleanup);

const PHOTO = 'data:image/jpeg;base64,/9j/AAAA';

function Harness({ initial, onChange }) {
  const [value, setValue] = useState(initial);
  return <CircleIconPicker value={value} onChange={(v) => { setValue(v); onChange(v); }} />;
}

it('keeps a chosen photo while switching to Symbol and back, but saves only what is showing', () => {
  const onChange = vi.fn();
  render(<Harness initial={{ icon: 'heart', iconColor: 'lavender', iconPhoto: PHOTO }} onChange={onChange} />);
  expect(screen.getByRole('tab', { name: 'Photo' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByText('Change photo')).toBeTruthy();

  fireEvent.click(screen.getByRole('tab', { name: 'Symbol' }));
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'heart', iconColor: 'lavender', iconPhoto: '' });
  fireEvent.click(screen.getByRole('radio', { name: 'Frog' }));
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'frog', iconColor: 'lavender', iconPhoto: '' });

  fireEvent.click(screen.getByRole('tab', { name: 'Photo' }));
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'frog', iconColor: 'lavender', iconPhoto: PHOTO });
});

it('removing the photo falls back to the symbol', () => {
  const onChange = vi.fn();
  render(<Harness initial={{ icon: 'star', iconColor: 'gold', iconPhoto: PHOTO }} onChange={onChange} />);
  fireEvent.click(screen.getByText('Remove photo'));
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'star', iconColor: 'gold', iconPhoto: '' });
  expect(screen.getByText('Choose photo')).toBeTruthy();
  expect(screen.queryByText(/Until you choose one/)).toBeNull(); // the symbol showing again says it
});

it('takes a soft color in one tap, or any color, and keeps the symbol', () => {
  const onChange = vi.fn();
  const { container } = render(<Harness initial={{ icon: 'frog', iconColor: 'lavender', iconPhoto: '' }} onChange={onChange} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Color' }));
  expect(screen.getByRole('radio', { name: 'Lavender' }).checked).toBe(true);
  fireEvent.click(screen.getByRole('radio', { name: 'Gold' }));
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'frog', iconColor: 'gold', iconPhoto: '' });
  expect(container.querySelector('.circle-icon').style.color).toBe('var(--icon-ink)');

  fireEvent.change(screen.getByLabelText('Color code'), { target: { value: '#101a40' } });
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'frog', iconColor: '#101a40', iconPhoto: '' });
  expect(screen.getAllByRole('radio').some((r) => r.checked)).toBe(false);
  expect(container.querySelector('.circle-icon').style.color).toBe('var(--on-fill)'); // white on a dark color
  fireEvent.change(screen.getByLabelText('Color code'), { target: { value: '#f0d58a' } });
  expect(onChange).toHaveBeenLastCalledWith({ icon: 'frog', iconColor: 'gold', iconPhoto: '' });
});
