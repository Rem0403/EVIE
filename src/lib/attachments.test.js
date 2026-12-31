import { describe, expect, it, vi } from 'vitest';

vi.mock('./mediaStore.js', () => ({ putMedia: vi.fn(() => Promise.resolve()), getMedia: vi.fn(), deleteMedia: vi.fn(() => Promise.resolve()) }));

import { allowedType, checkFiles, formatBytes, kindOf, mediaKey, saveAttachments } from './attachments.js';
import { putMedia } from './mediaStore.js';

const file = (name, size, type = '') => ({ name, size, type });

describe('kindOf', () => {
  it('tells images, PDFs and other files apart', () => {
    expect(kindOf('image/png', 'rash.png')).toBe('image');
    expect(kindOf('application/pdf', 'plan.pdf')).toBe('pdf');
    expect(kindOf('', 'Seizure plan.PDF')).toBe('pdf');
    expect(kindOf('application/msword', 'letter.doc')).toBe('file');
  });
});

describe('formatBytes', () => {
  it('reads like a person would write it', () => {
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(25 * 1024 * 1024)).toBe('25 MB');
    expect(formatBytes(0)).toBe('');
  });
});

describe('checkFiles', () => {
  it('rejects files over the size limit, and anything past the file limit, with reasons', () => {
    const { accepted, rejected } = checkFiles(8, [file('a.pdf', 10), file('big.pdf', 30 * 1024 * 1024), file('b.pdf', 10), file('c.pdf', 10)]);
    expect(accepted.map((f) => f.name)).toEqual(['a.pdf', 'b.pdf']);
    expect(rejected.map((r) => r.reason)).toEqual([
      'big.pdf is too large (max 25 MB).',
      "c.pdf wasn't added: the limit is 10 files.",
    ]);
  });
});

describe('only photos, PDFs and documents', () => {
  it('lets those in, by type, or by name when the picker gives no type', () => {
    expect(allowedType('image/heic', 'IMG_1.HEIC')).toBe('image/heic');
    expect(allowedType('application/pdf', 'plan')).toBe('application/pdf');
    expect(allowedType('', 'Letter.DOCX')).toMatch(/wordprocessingml/);
    expect(allowedType('application/octet-stream', 'scan.pdf')).toBe('application/pdf');
    expect(allowedType('text/plain;charset=utf-8', 'notes.txt')).toBe('text/plain');
  });

  it('keeps everything else out, whatever it is called', () => {
    const bad = [
      file('page.html', 10, 'text/html'), file('page.html', 10), file('plan.pdf', 10, 'text/html'), file('plan.pdf.html', 10),
      file('drawing.svg', 10, 'image/svg+xml'), file('drawing.svg', 10), file('app.exe', 10, 'application/x-msdownload'),
      file('clip.mov', 10, 'video/quicktime'), file('files.zip', 10, 'application/zip'), file('script.js', 10, 'text/javascript'),
      file('macro.docm', 10), file('noending', 10), file('x.constructor', 10),
    ];
    const { accepted, rejected } = checkFiles(0, bad);
    expect(accepted).toEqual([]);
    expect(rejected).toHaveLength(bad.length);
    expect(rejected[0].reason).toBe("page.html wasn't added: only photos, PDFs and documents.");
  });
});

describe('saveAttachments', () => {
  it('stores each file on this phone and returns only the list for Firestore', async () => {
    const saved = await saveAttachments([file('plan.pdf', 2048, 'application/pdf')]);
    expect(saved).toEqual([{ id: expect.any(String), name: 'plan.pdf', type: 'application/pdf', size: 2048 }]);
    expect(putMedia).toHaveBeenCalledWith(mediaKey(saved[0].id), expect.objectContaining({ name: 'plan.pdf' }));
  });
});
