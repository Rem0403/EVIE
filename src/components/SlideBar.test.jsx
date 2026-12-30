// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import SlideBar from './SlideBar.jsx';

// 300px from the first stop to the last: stops 0 to 3 are at 0, 100, 200 and 300.
beforeEach(() => { vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function show(start) {
  const onChange = vi.fn();
  function Form() {
    const [value, setValue] = useState(start);
    return <SlideBar value={value} max={3} stops={[0, 1, 2, 3]} label="Strength" onChange={(v) => { onChange(v); setValue(v); }} />;
  }
  render(<Form />);
  const slider = screen.getByRole('slider');
  const send = (pointerType) => (type, clientX, clientY = 0, more) =>
    fireEvent[type](slider, { pointerId: 1, pointerType, isPrimary: true, clientX, clientY, ...more });
  return { slider, finger: send('touch'), mouse: send('mouse'), doses: () => onChange.mock.calls.map(([v]) => v), held: () => !!document.querySelector('[data-held]') };
}

it('goes to the stop nearest a tap, wherever on the bar it lands', () => {
  const { slider, finger, doses, held } = show(0);
  finger('pointerDown', 190);
  expect(held()).toBe(true);
  expect(doses()).toEqual([]); // it may still be the start of a scroll
  finger('pointerUp', 192, 4);
  fireEvent.click(slider, { clientX: 20 }); // the click that follows says nothing new
  expect(doses()).toEqual([2]);
  expect(held()).toBe(false);
});

it('follows a sideways drag from anywhere, until the finger lifts', () => {
  const { slider, finger, doses, held } = show(0);
  finger('pointerDown', 90);
  finger('pointerMove', 94, 1); // not yet a slide
  expect(doses()).toEqual([]);
  finger('pointerMove', 110, 3);
  finger('pointerMove', 205, 60); // drifting down is fine once it slides
  finger('pointerUp', 205);
  finger('pointerMove', 300);
  fireEvent.click(slider);
  expect(doses()).toEqual([1, 2]);
  expect(held()).toBe(false);
});

it('ends where the finger is, even when moves come faster than the screen updates', () => {
  const { slider, finger, doses } = show(0);
  finger('pointerDown', 0);
  act(() => { finger('pointerMove', 205); finger('pointerMove', 3); }); // both before the next render
  finger('pointerUp', 3);
  expect(doses()).toEqual([2, 0]);
  expect(slider.value).toBe('0');
});

it('never changes the dose for a scroll that starts on it, or for a touch that stops a moving page', () => {
  const { finger, doses, held } = show(0);
  finger('pointerDown', 300, 0);
  finger('pointerMove', 296, 5);
  finger('pointerMove', 290, 40);
  finger('pointerCancel', 290, 40); // the page is scrolling now
  finger('pointerDown', 300, 0);
  finger('pointerUp', 300, 60); // or there was nothing to scroll
  fireEvent.scroll(document.body); // moving on after a flick
  finger('pointerDown', 300);
  finger('pointerUp', 300);
  expect(doses()).toEqual([]);
  expect(held()).toBe(false);
});

it('takes a tap again once the page has come to rest', async () => {
  const { finger, doses } = show(0);
  fireEvent.scroll(document.body);
  await new Promise((r) => { setTimeout(r, 170); });
  finger('pointerDown', 300);
  finger('pointerUp', 300);
  expect(doses()).toEqual([3]);
});

it.each([['1.25'], ['30'], ['']])('puts back exactly what was there (%j) when the phone interrupts a slide', (before) => {
  const { finger, doses } = show(before);
  finger('pointerDown', 0);
  finger('pointerMove', 205);
  finger('pointerCancel', 205);
  expect(doses()).toEqual([2, before]);
});

it('leaves everything alone when the interrupted slide had not changed the dose yet', () => {
  const { finger, doses } = show('1');
  finger('pointerDown', 100);
  finger('pointerMove', 110);
  finger('pointerCancel', 110);
  expect(doses()).toEqual([]);
});

it('takes the focus from a text field, so a phone’s keyboard closes, but not for a scroll', () => {
  const { slider, finger } = show(0);
  const field = document.body.appendChild(document.createElement('input'));
  field.focus();
  finger('pointerDown', 0);
  finger('pointerCancel', 0, 30);
  expect(document.activeElement).toBe(field);
  finger('pointerDown', 200);
  finger('pointerUp', 200);
  expect(document.activeElement).toBe(slider);
  field.remove();
});

it('jumps to the mouse at once and takes the arrow keys, but not the right button or a second finger', () => {
  const { slider, mouse, finger, doses } = show(0);
  mouse('pointerDown', 290, 0, { button: 2 });
  finger('pointerDown', 290, 0, { isPrimary: false });
  fireEvent.click(slider);
  expect(doses()).toEqual([]);
  mouse('pointerDown', 290);
  expect(doses()).toEqual([3]);
  expect(document.activeElement).toBe(slider);
  mouse('pointerMove', 120);
  mouse('pointerUp', 120);
  fireEvent.click(slider);
  expect(doses()).toEqual([3, 1]);
});

it('listens to the browser’s own slider for keys and screen readers, but not to its idea of a touch', async () => {
  const { slider, finger, doses } = show(0);
  finger('pointerDown', 0);
  fireEvent.change(slider, { target: { value: '3' } }); // some move at the first touch
  expect(slider.value).toBe('0');
  finger('pointerCancel', 0, 30);
  fireEvent.change(slider, { target: { value: '3' } }); // and some once it ends
  expect(doses()).toEqual([]);
  await new Promise((r) => { setTimeout(r); });
  fireEvent.change(slider, { target: { value: '1' } });
  fireEvent.click(slider, { clientX: 150 }); // a screen reader's press, with no finger behind it
  expect(doses()).toEqual([1]);
});

it('keeps following the first finger when a second one comes and goes', () => {
  const { slider, finger, doses, held } = show(0);
  const second = { pointerId: 2, isPrimary: false };
  finger('pointerDown', 0);
  finger('pointerMove', 100);
  finger('pointerDown', 300, 0, second);
  finger('pointerMove', 290, 0, second);
  finger('pointerUp', 290, 0, second);
  fireEvent.lostPointerCapture(slider, { pointerId: 2 });
  finger('pointerCancel', 290, 0, second);
  expect(held()).toBe(true);
  finger('pointerMove', 200);
  finger('pointerUp', 200);
  expect(doses()).toEqual([1, 2]);
});

it('lets go when the browser takes the pointer away without a word', () => {
  const { slider, mouse, doses, held } = show(0);
  mouse('pointerDown', 100);
  fireEvent.lostPointerCapture(slider, { pointerId: 1 });
  expect(held()).toBe(false);
  mouse('pointerMove', 300);
  expect(doses()).toEqual([1]);
});

it('holds the page still while sliding, and only then', () => {
  const { slider, finger } = show(0);
  const moved = () => { const e = createEvent.touchMove(slider, { cancelable: true }); fireEvent(slider, e); return e.defaultPrevented; };
  finger('pointerDown', 0);
  expect(moved()).toBe(false);
  finger('pointerMove', 40);
  expect(moved()).toBe(true);
  finger('pointerCancel', 40);
  expect(moved()).toBe(false);
});
