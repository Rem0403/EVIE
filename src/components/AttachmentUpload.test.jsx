// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AttachmentUpload from './AttachmentUpload.jsx';

URL.createObjectURL = vi.fn(() => 'blob:x');
URL.revokeObjectURL = vi.fn();
afterEach(cleanup);

function Harness() {
  const [files, setFiles] = useState([]);
  return <AttachmentUpload files={files} onChange={setFiles} />;
}
const pick = (...files) => fireEvent.change(document.querySelector('input[type=file]'), { target: { files } });

it('lists picked files and lets you remove one', () => {
  render(<Harness />);
  pick(new File(['a'], 'rash.png', { type: 'image/png' }), new File(['b'], 'letter.pdf', { type: 'application/pdf' }));
  expect(screen.getByRole('button', { name: 'Preview rash.png' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove letter.pdf' }));
  expect(screen.queryByText('letter.pdf')).toBeNull();
});

it('explains why a file was not added', () => {
  render(<Harness />);
  pick({ name: 'huge.pdf', size: 40 * 1024 * 1024, type: 'application/pdf' });
  expect(screen.getByRole('alert').textContent).toMatch(/huge.pdf is too large/);
});

it('refuses anything but photos, PDFs and documents, picked or dropped', () => {
  render(<Harness />);
  const page = new File(['<script></script>'], 'page.html', { type: 'text/html' });
  pick(page);
  expect(screen.getByRole('alert').textContent).toMatch(/page.html wasn't added: only photos, PDFs and documents/);
  fireEvent.drop(screen.getByRole('button', { name: /Add photos/ }), { dataTransfer: { files: [page, new File(['b'], 'letter.pdf', { type: 'application/pdf' })] } });
  expect(screen.getByRole('button', { name: 'Remove letter.pdf' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Remove page.html' })).toBeNull();
});

it('opens a full-size photo preview that closes with Escape', () => {
  render(<Harness />);
  pick(new File(['a'], 'rash.png', { type: 'image/png' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview rash.png' }));
  expect(screen.getByRole('dialog', { name: 'Preview of rash.png' })).toBeTruthy();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('warns not to attach ID cards', () => {
  render(<Harness />);
  expect(screen.getByText(/No ID numbers or insurance cards/)).toBeTruthy();
});
