// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AmountSlider from './AmountSlider.jsx';

afterEach(cleanup);
const show = (value) => {
  const onChange = vi.fn();
  render(<AmountSlider value={value} onChange={onChange} />);
  return onChange;
};

it('starts unset, and slides in half-ml steps', () => {
  const onChange = show('');
  const slider = screen.getByRole('slider', { name: 'Slide to set the ml' });
  expect(slider.getAttribute('aria-valuetext')).toBe('Not set');
  expect(slider.step).toBe('0.5');
  expect(screen.getByRole('spinbutton', { name: 'Amount (ml)' }).checkValidity()).toBe(false); // so the form can't be saved yet
  fireEvent.change(slider, { target: { value: '7.5' } });
  expect(onChange).toHaveBeenLastCalledWith('7.5');
});

it('can be slid back to not set, and goes back to it if the phone interrupts a slide', () => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200); // 10px a ml
  const onChange = show('2');
  fireEvent.change(screen.getByRole('slider'), { target: { value: '0' } });
  expect(onChange).toHaveBeenLastCalledWith('');
  cleanup();
  const unset = show('');
  const touch = (type, clientX) => fireEvent[type](screen.getByRole('slider'), { pointerId: 1, pointerType: 'touch', isPrimary: true, clientX });
  touch('pointerDown', 0);
  touch('pointerMove', 76);
  expect(unset).toHaveBeenLastCalledWith('7.5');
  touch('pointerCancel', 76);
  expect(unset).toHaveBeenLastCalledWith('');
  vi.restoreAllMocks();
});

it('steps with − and +, and takes an exact typed amount', () => {
  const onChange = show('1.25');
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(onChange).toHaveBeenLastCalledWith('1.75');
  fireEvent.click(screen.getByRole('button', { name: 'Less' }));
  expect(onChange).toHaveBeenLastCalledWith('0.75');
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Amount (ml)' }), { target: { value: '3.2' } });
  expect(onChange).toHaveBeenLastCalledWith('3.2');
});
