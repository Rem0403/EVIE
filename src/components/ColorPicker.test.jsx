// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ColorPicker from './ColorPicker.jsx';

afterEach(cleanup);

function setup(initial = '#c9b8ea') {
  const onChange = vi.fn();
  function Harness() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <ColorPicker value={value} onChange={(v) => { setValue(v); onChange(v); }} />
        <button onClick={() => setValue('#808080')}>gray swatch</button>
      </>
    );
  }
  const { container } = render(<Harness />);
  return { onChange, square: container.querySelector('.cp-square') };
}
const slider = (name) => screen.getByRole('slider', { name });
const code = () => screen.getByLabelText('Color code');

it('picks a color by pressing and dragging in the square, past its edges too', () => {
  const { onChange, square } = setup('#ff0000');
  square.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 100 });
  fireEvent.pointerDown(square, { pointerId: 1, isPrimary: true, clientX: 200, clientY: 100 });
  expect(onChange).toHaveBeenLastCalledWith('#ff8080');
  fireEvent.pointerMove(square, { pointerId: 1, clientX: 900, clientY: 150 });
  expect(onChange).toHaveBeenLastCalledWith('#800000');
  fireEvent.pointerUp(square, { pointerId: 1 });
  fireEvent.pointerMove(square, { pointerId: 1, clientX: 100, clientY: 100 });
  expect(onChange).toHaveBeenCalledTimes(2);
});

it('works from the keyboard and says the color’s name', () => {
  const { onChange } = setup('#ff0000');
  fireEvent.change(slider('Color'), { target: { value: '240' } });
  expect(onChange).toHaveBeenLastCalledWith('#0000ff');
  expect(slider('Color').getAttribute('aria-valuetext')).toBe('Blue');
  fireEvent.change(slider('Color strength'), { target: { value: '50' } });
  fireEvent.change(slider('Brightness'), { target: { value: '0' } });
  expect(onChange).toHaveBeenLastCalledWith('#000000');
  fireEvent.change(slider('Brightness'), { target: { value: '100' } });
  expect(onChange).toHaveBeenLastCalledWith('#8080ff'); // black didn't lose the blue
});

it('takes a typed or pasted code, and puts back what was there when it isn’t one', () => {
  const { onChange } = setup();
  fireEvent.change(code(), { target: { value: '#12' } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.blur(code());
  expect(code().value).toBe('#c9b8ea');
  fireEvent.change(code(), { target: { value: '1A2B3C' } });
  expect(onChange).toHaveBeenLastCalledWith('#1a2b3c');
  fireEvent.change(code(), { target: { value: 'f00' } });
  expect(fireEvent.keyDown(code(), { key: 'Enter' })).toBe(false); // settles it, without sending the form
  expect(onChange).toHaveBeenLastCalledWith('#ff0000');
  expect(code().value).toBe('#ff0000');
});

it('follows a swatch, keeping its place on the rainbow for a gray', () => {
  setup('#0000ff');
  fireEvent.click(screen.getByText('gray swatch'));
  expect(code().value).toBe('#808080');
  expect(slider('Color strength').value).toBe('0');
  expect(slider('Color').value).toBe('240');
});
