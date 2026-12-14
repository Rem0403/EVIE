// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import StrengthSlider from './StrengthSlider.jsx';

const strengths = ['250 mg Tab', '500 mg Tab', '750 mg Tab', '1,000 mg Tab'];
afterEach(cleanup);

const show = (index, onChange = vi.fn(), list = strengths) =>
  render(<StrengthSlider strengths={list} index={index} onChange={onChange} label="Strength for Keppra" />);

it('is a native range slider named for the medicine, reading out the strength', () => {
  show(1);
  const slider = screen.getByRole('slider', { name: 'Strength for Keppra' });
  expect(slider.getAttribute('aria-valuetext')).toBe('500 mg Tab');
  expect(slider.getAttribute('type')).toBe('range');
  expect([slider.min, slider.max, slider.step]).toEqual(['0', '3', '1']);
});

it('reports the new stop when dragged', () => {
  const onChange = vi.fn();
  show(1, onChange);
  fireEvent.change(screen.getByRole('slider'), { target: { value: '3' } });
  expect(onChange).toHaveBeenCalledWith(3);
});

it('steps down and up with buttons, which stop at the ends', () => {
  const onChange = vi.fn();
  show(1, onChange);
  fireEvent.click(screen.getByRole('button', { name: 'Lower strength' }));
  fireEvent.click(screen.getByRole('button', { name: 'Higher strength' }));
  expect(onChange.mock.calls).toEqual([[0], [2]]);
  cleanup();
  show(0);
  expect(screen.getByRole('button', { name: 'Lower strength' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Higher strength' }).disabled).toBe(false);
  cleanup();
  show(3);
  expect(screen.getByRole('button', { name: 'Higher strength' }).disabled).toBe(true);
});

it('labels every stop by its amount, marks the selected one, and shows its full strength above', () => {
  const { container } = show(2);
  const labels = [...container.querySelectorAll('.strength-stop')];
  expect(labels.map((l) => l.textContent)).toEqual(['250 mg', '500 mg', '750 mg', '1,000 mg']);
  expect(labels.filter((l) => l.getAttribute('aria-current') === 'true').map((l) => l.textContent)).toEqual(['750 mg']);
  expect(container.querySelector('.strength-value').textContent).toBe('750 mg Tab');
  expect(container.querySelectorAll('.strength-dot')).toHaveLength(4);
});

it('keeps text-only strengths whole in the labels', () => {
  const { container } = show(0, vi.fn(), ['5% Spray', '10% Spray']);
  expect([...container.querySelectorAll('.strength-stop')].map((l) => l.textContent)).toEqual(['5% Spray', '10% Spray']);
});

it('labels all 4 stops where there is room, marking the ones a narrow phone drops', () => {
  const { container } = show(0);
  const labels = [...container.querySelectorAll('.strength-stop')];
  expect(labels.filter((l) => l.hasAttribute('data-extra')).map((l) => l.textContent)).toEqual(['500 mg', '750 mg']);
  expect(labels.map((l) => l.dataset.end)).toEqual(['start', undefined, undefined, 'end']);
});

it('with more than 4 stops, labels only the first, the last and the selected one', () => {
  const five = ['1 mg Tab', '2 mg Tab', '3 mg Tab', '4 mg Tab', '5 mg Tab'];
  const { container } = show(2, vi.fn(), five);
  expect([...container.querySelectorAll('.strength-stop')].map((l) => l.textContent)).toEqual(['1 mg', '3 mg', '5 mg']);
});

it('with more than 6 stops, labels only the first, the last and the selected one', () => {
  const many = ['1 mg Tab', '2 mg Tab', '3 mg Tab', '4 mg Tab', '5 mg Tab', '6 mg Tab', '7 mg Tab'];
  let { container } = show(3, vi.fn(), many);
  const shown = () => [...container.querySelectorAll('.strength-stop')].map((l) => l.textContent);
  expect(shown()).toEqual(['1 mg', '4 mg', '7 mg']);
  cleanup();
  // A selected stop next to an end would print on top of the end's label, so that end label steps aside.
  ({ container } = show(1, vi.fn(), many));
  expect(shown()).toEqual(['2 mg', '7 mg']);
});

it('shows a single strength as text, with no slider', () => {
  show(0, vi.fn(), ['0.5% Gel']);
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.getByText('0.5% Gel')).toBeTruthy();
});
