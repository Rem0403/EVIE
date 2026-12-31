import { deleteMedia, getMedia, putMedia } from './mediaStore.js';

// Attachments (photos, PDFs, documents) live only on the phone that added them, like clips.
// Firestore keeps just the list: [{ id, name, type, size }], plus whose phone has the files.
export const MAX_ATTACHMENTS = 10;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = 'image/*,application/pdf,.pdf,.doc,.docx,.txt,.rtf';

// The only kinds that can be added: photos, PDFs and documents. A web page or an SVG can carry code, which
// would run as EVIE when opened, so nothing outside this list gets in.
const TYPES = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
  avif: 'image/avif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff',
  pdf: 'application/pdf', txt: 'text/plain', rtf: 'application/rtf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const ALLOWED = new Set([...Object.values(TYPES), 'image/jpg', 'text/rtf']);

// The file's type if it's one of those, or null. Some pickers give no type, so then the name's ending decides.
export function allowedType(type = '', name = '') {
  const t = type.split(';')[0].trim().toLowerCase();
  if (t && t !== 'application/octet-stream') return ALLOWED.has(t) ? t : null;
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase();
  return Object.hasOwn(TYPES, ext ?? '') ? TYPES[ext] : null;
}

export const mediaKey = (id) => `file:${id}`;

export function kindOf(type = '', name = '') {
  if (type.startsWith('image/')) return 'image';
  if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return 'file';
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const v = bytes / 1024 ** exp;
  return `${v >= 10 || exp === 0 ? v.toFixed(0) : v.toFixed(1)} ${units[exp]}`;
}

// Which new files fit: an allowed kind, under the size limit, and no more than the total allowed.
export function checkFiles(existingCount, files, { maxFiles = MAX_ATTACHMENTS, maxBytes = MAX_ATTACHMENT_BYTES } = {}) {
  const accepted = [];
  const rejected = [];
  for (const file of files) {
    if (!allowedType(file.type, file.name)) rejected.push({ file, reason: `${file.name} wasn't added: only photos, PDFs and documents.` });
    else if (file.size > maxBytes) rejected.push({ file, reason: `${file.name} is too large (max ${formatBytes(maxBytes)}).` });
    else if (existingCount + accepted.length >= maxFiles) rejected.push({ file, reason: `${file.name} wasn't added: the limit is ${maxFiles} files.` });
    else accepted.push(file);
  }
  return { accepted, rejected };
}

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Stores the files on this phone and returns the list to save on the entry or care plan.
export async function saveAttachments(files) {
  const saved = [];
  for (const file of files) {
    const id = newId();
    await putMedia(mediaKey(id), file);
    saved.push({ id, name: file.name, type: allowedType(file.type, file.name) || '', size: file.size });
  }
  return saved;
}

export const loadAttachment = (id) => getMedia(mediaKey(id));
export const removeAttachment = (id) => deleteMedia(mediaKey(id)).catch(() => {});
