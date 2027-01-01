// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toEntries } from '../lib/medicines.js';

const LIST = toEntries({ version: 'test', meds: [['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']]] });
vi.mock('../lib/medicines.js', async (real) => ({ ...(await real()), loadMedicines: async () => LIST }));
vi.mock('../lib/avatar.js', () => ({ sharpestLook: vi.fn(async () => ({ canvas: 'look', square: {} })), squareForReading: vi.fn(() => 'picture'), squareToDataUrl: () => 'data:look' }));
const reader = { look: vi.fn(), close: vi.fn() };
vi.mock('../lib/ocr.js', () => ({ openReader: vi.fn(async () => reader), QUICK: 640, CLOSER: 960 }));

const { default: LabelScanner } = await import('./LabelScanner.jsx');

const track = { stop: vi.fn(), addEventListener: vi.fn(), getCapabilities: () => ({ zoom: { max: 5 } }), applyConstraints: vi.fn(async () => {}) };
const getUserMedia = vi.fn();
const props = () => ({ onFound: vi.fn(), onCancel: vi.fn(), onPhoto: vi.fn() });

beforeEach(() => {
  vi.clearAllMocks();
  getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  HTMLMediaElement.prototype.play = vi.fn(async () => {});
  HTMLMediaElement.prototype.pause = vi.fn();
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { value: 1080, configurable: true });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { value: 1920, configurable: true });
});
afterEach(cleanup);

it('keeps looking until two looks agree, then hands over what it read and turns the camera off', async () => {
  reader.look.mockReset().mockResolvedValue('KEPPRA 500 MG TABLET\n').mockResolvedValueOnce('\n').mockResolvedValueOnce('KEPPRA 250 MG TABLET\n');
  const p = props();
  render(<LabelScanner {...p} />);
  await waitFor(() => expect(p.onFound).toHaveBeenCalledTimes(1), { timeout: 3000 });
  const { list, photo } = p.onFound.mock.calls[0][0];
  expect([list[0].entry.name, list[0].entry.strengths[list[0].strength], photo]).toEqual(['Keppra', '500 mg Tab', 'data:look']);
  expect(reader.look).toHaveBeenCalledTimes(4);
  expect(track.stop).toHaveBeenCalled();
  expect(reader.close).toHaveBeenCalled();
  expect(getUserMedia.mock.calls[0][0]).toMatchObject({ audio: false, video: { facingMode: { ideal: 'environment' } } });
  expect(track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ zoom: 2 }] });
});

it('says which medicine it’s reading, and has a light where the phone allows it', async () => {
  let see;
  reader.look.mockReset().mockResolvedValueOnce('KEPPRA TABLET\n').mockImplementation(() => new Promise((r) => { see = r; }));
  track.getCapabilities = () => ({ zoom: { max: 5 }, torch: true });
  render(<LabelScanner {...props()} />);
  expect((await screen.findByText('Keppra. Hold still…')).getAttribute('role')).toBe('status');
  expect(screen.getByText('We never save or send what the camera sees')).toBeTruthy();
  const light = screen.getByRole('button', { name: 'Light' });
  expect(light.getAttribute('aria-pressed')).toBe('false');
  await act(async () => { fireEvent.click(light); });
  expect(track.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ zoom: 2, torch: true }] }); // the zoom stays
  expect(light.getAttribute('aria-pressed')).toBe('true');
  track.getCapabilities = () => ({ zoom: { max: 5 } });
  see('');
});

it('turns the camera off when it’s closed, and finds nothing afterwards', async () => {
  let see;
  reader.look.mockReset().mockImplementation(() => new Promise((r) => { see = r; }));
  const p = props();
  const { unmount } = render(<LabelScanner {...p} />);
  await waitFor(() => expect(reader.look).toHaveBeenCalled());
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Scan the label' }), { key: 'Escape' });
  expect(p.onCancel).toHaveBeenCalled();
  unmount();
  expect(track.stop).toHaveBeenCalled();
  expect(reader.close).toHaveBeenCalled();
  await act(async () => { see('KEPPRA 500 MG TABLET\n'); });
  expect(reader.look).toHaveBeenCalledTimes(1);
  expect(p.onFound).not.toHaveBeenCalled();
});

it('turns off a camera that only opens after it’s closed', async () => {
  let open;
  getUserMedia.mockReset().mockReturnValue(new Promise((r) => { open = r; }));
  const { unmount } = render(<LabelScanner {...props()} />);
  unmount();
  await act(async () => { open({ getTracks: () => [track], getVideoTracks: () => [track] }); });
  expect(track.stop).toHaveBeenCalled();
});

it('says why when the camera isn’t allowed, and a photo still works', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  getUserMedia.mockReset().mockRejectedValue(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
  const p = props();
  render(<LabelScanner {...p} />);
  expect((await screen.findByRole('alert')).textContent).toMatch(/isn’t allowed to use the camera/);
  fireEvent.click(screen.getByRole('button', { name: 'Use a photo' }));
  expect(p.onPhoto).toHaveBeenCalled();
  quiet.mockRestore();
});
