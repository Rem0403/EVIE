// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PickMenu from './PickMenu.jsx';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const OPTIONS = [['a', 'Tired'], ['b', 'Hungry'], ['c', 'Pain']];
function Form() {
  const [value, setValue] = useState([]);
  return <><PickMenu title="Before?" options={OPTIONS} value={value} onChange={setValue} /><button type="button">Save</button></>;
}
const row = () => screen.getByRole('button', { name: /Before/ });
const item = (name) => screen.getByRole('menuitemcheckbox', { name });
const tap = (el) => fireEvent.click(el, { detail: 1 });
const key = (k) => fireEvent.keyDown(document.activeElement, { key: k });

it('stays open to pick several, says what is picked, and folds away on a tap elsewhere', () => {
  render(<Form />);
  expect(row().textContent).toBe('Optional');
  tap(row());
  expect(document.activeElement).toBe(screen.getByRole('menu')); // no choice looks picked already
  tap(item('Pain'));
  tap(item('Tired'));
  tap(item('Pain'));
  expect(item('Tired').getAttribute('aria-checked')).toBe('true');
  expect(row()).toBe(screen.getByRole('button', { name: 'Before? Tired' }));
  fireEvent.pointerDown(item('Tired'));
  expect(row().getAttribute('aria-expanded')).toBe('true');
  fireEvent.pointerDown(screen.getByText('Save'));
  expect(row().getAttribute('aria-expanded')).toBe('false');
  // jsdom has no AnimationEvent, so React listens for the event's old prefixed name here
  fireEvent(document.querySelector('.pick-menu'), new Event('webkitAnimationEnd', { bubbles: true }));
  expect(document.querySelector('.pick-menu')).toBeNull();
});

it('shows each pick as a chip, and takes one off with its ×', () => {
  const { container } = render(<Form />);
  tap(row());
  tap(item('Pain'));
  tap(item('Tired'));
  const chips = () => [...container.querySelectorAll('.pick-chip')].map((c) => c.textContent);
  expect(chips()).toEqual(['Pain', 'Tired']); // in the order they were picked, so none of them jumps
  tap(screen.getByRole('button', { name: 'Remove Pain' }));
  expect(chips()).toEqual(['Tired']);
  expect(item('Pain').getAttribute('aria-checked')).toBe('false');
  expect(document.activeElement).toBe(row());
});

it('picks just one: closes, and the same choice again clears it unless one is required', () => {
  const One = ({ required }) => {
    const [value, setValue] = useState('b');
    return <PickMenu title="Before?" options={OPTIONS} value={value} onChange={setValue} required={required} />;
  };
  const one = (name) => { tap(row()); tap(screen.getByRole('menuitemradio', { name })); };
  render(<One />);
  one('Pain');
  expect(row().textContent).toBe('Pain');
  expect(row().getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(row());
  one('Pain');
  expect(row().textContent).toBe('Optional');
  cleanup();
  render(<One required />);
  one('Hungry');
  expect(row().textContent).toBe('Hungry');
});

it('takes a choice of your own, without saving the form or repeating one that is there', () => {
  const onAdd = vi.fn();
  const onForget = vi.fn();
  const onSubmit = vi.fn((e) => e.preventDefault());
  const Own = () => {
    const [value, setValue] = useState([]);
    return <form onSubmit={onSubmit}><PickMenu title="Before?" options={OPTIONS} value={value} onChange={setValue} own={['Vacuum']} onAdd={onAdd} onForget={onForget} /></form>;
  };
  render(<Own />);
  tap(row());
  const field = screen.getByLabelText('Other: Before?');
  const type = (value) => { fireEvent.change(field, { target: { value } }); field.focus(); key('Enter'); };
  type('  Loud   blender ');
  expect(onAdd).toHaveBeenCalledWith('Loud blender');
  expect(field.value).toBe('');
  type('tired');
  type('VACUUM');
  type('  ');
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(item('Tired').getAttribute('aria-checked')).toBe('true');
  expect(item('Vacuum').getAttribute('aria-checked')).toBe('true');
  tap(screen.getByRole('menuitem', { name: 'Take Vacuum off the list' }));
  expect(onForget).toHaveBeenCalledWith('Vacuum');
  expect(onSubmit).not.toHaveBeenCalled();
});

it('keeps what was typed when the menu is closed without Add, and picks just the one', () => {
  const One = () => {
    const [value, setValue] = useState('a');
    return <><PickMenu title="Before?" options={OPTIONS} value={value} onChange={setValue} required own={['Vacuum']} onAdd={setValue} /><button type="button">Save</button></>;
  };
  render(<One />);
  const type = (value) => { tap(row()); fireEvent.change(screen.getByLabelText('Other: Before?'), { target: { value } }); };
  type('Loud blender');
  fireEvent.pointerDown(screen.getByText('Save'));
  expect(row().textContent).toBe('Loud blender');
  type('vacuum');
  tap(screen.getByRole('button', { name: 'Add' }));
  expect(row().textContent).toBe('Vacuum');
  expect(row().getAttribute('aria-expanded')).toBe('false');
  type('pain');
  tap(row());
  expect(row().textContent).toBe('Pain');
});

it('closes for a choice that can’t wait, and “Other:” stands in for a plain Other', () => {
  const Urgent = () => {
    const [value, setValue] = useState([]);
    return <PickMenu title="Now?" titleHidden options={[['hurt', 'Hurt'], ['sore', 'Sore'], ['other', 'Other']]} value={value} onChange={setValue} closeOn={['hurt']} onAdd={vi.fn()} />;
  };
  render(<Urgent />);
  const field = screen.getByRole('button', { name: /^Now\?/ });
  tap(field);
  expect(screen.queryByRole('menuitemcheckbox', { name: 'Other' })).toBeNull();
  tap(item('Sore'));
  expect(field.getAttribute('aria-expanded')).toBe('true');
  tap(item('Hurt'));
  expect(field.getAttribute('aria-expanded')).toBe('false');
});

it('works with keys, and gives the focus back', () => {
  render(<Form />);
  row().focus();
  key('ArrowDown');
  expect(document.activeElement).toBe(item('Tired'));
  key('ArrowUp');
  expect(document.activeElement).toBe(item('Pain'));
  key('ArrowDown');
  expect(document.activeElement).toBe(item('Tired'));
  key('End');
  key('Escape');
  expect(document.querySelector('.pick-menu')).toBeNull();
  expect(document.activeElement).toBe(row());
});

it('opens upward when there is more room there, and never over the bottom bar', () => {
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(400);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
    return this.className === 'bottom-nav' ? { top: 556 } : { top: 400, bottom: 448 };
  });
  render(<><nav className="bottom-nav" /><Form /></>);
  tap(row());
  const menu = document.querySelector('.pick-menu');
  expect(menu.hasAttribute('data-up')).toBe(true);
  expect(menu.style.maxHeight).toBe('386px');
});
