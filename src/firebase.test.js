import { beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => {
  const currentUser = { providerData: [] };
  class GoogleAuthProvider {
    constructor() { this.addScope = vi.fn(); }
  }
  GoogleAuthProvider.credentialFromResult = vi.fn(() => ({ accessToken: 'tok' }));
  GoogleAuthProvider.credentialFromError = vi.fn(() => ({ accessToken: 'tok-other' }));
  return {
    currentUser,
    GoogleAuthProvider,
    linkWithPopup: vi.fn(),
    reauthenticateWithPopup: vi.fn(),
    signInWithCredential: vi.fn(),
  };
});

vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({})) }));
vi.mock('firebase/app-check', () => ({ initializeAppCheck: vi.fn(), ReCaptchaEnterpriseProvider: vi.fn() }));
vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({ currentUser: m.currentUser })),
  GoogleAuthProvider: m.GoogleAuthProvider,
  linkWithPopup: m.linkWithPopup,
  reauthenticateWithPopup: m.reauthenticateWithPopup,
  signInAnonymously: vi.fn(),
  signInWithCredential: m.signInWithCredential,
  signOut: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  clearIndexedDbPersistence: vi.fn(),
  initializeFirestore: vi.fn(() => ({})),
  persistentLocalCache: vi.fn(),
  persistentMultipleTabManager: vi.fn(),
  terminate: vi.fn(),
  waitForPendingWrites: vi.fn(),
}));

import { connectGoogle, googleAccessToken } from './firebase.js';

beforeEach(() => vi.clearAllMocks());

it('re-authenticates a Google-linked user with the calendar scopes', async () => {
  m.currentUser.providerData = [{ providerId: 'google.com' }];
  m.reauthenticateWithPopup.mockResolvedValue({});
  expect(await googleAccessToken(['s1', 's2'])).toBe('tok');
  expect(m.reauthenticateWithPopup.mock.calls[0][1].addScope.mock.calls).toEqual([['s1'], ['s2']]);
  expect(m.linkWithPopup).not.toHaveBeenCalled();
});

it('links Google for an anonymous user', async () => {
  m.currentUser.providerData = [];
  m.linkWithPopup.mockResolvedValue({});
  expect(await googleAccessToken(['s1'])).toBe('tok');
});

it('uses a Google account already linked elsewhere without switching identity', async () => {
  m.currentUser.providerData = [];
  m.linkWithPopup.mockRejectedValue({ code: 'auth/credential-already-in-use' });
  expect(await googleAccessToken(['s1'])).toBe('tok-other');
  expect(m.signInWithCredential).not.toHaveBeenCalled();
});

it('returns null when the popup is closed', async () => {
  m.currentUser.providerData = [{ providerId: 'google.com' }];
  m.reauthenticateWithPopup.mockRejectedValue({ code: 'auth/popup-closed-by-user' });
  expect(await googleAccessToken(['s1'])).toBeNull();
});

it('rethrows a blocked popup so the screen can explain it', async () => {
  m.currentUser.providerData = [];
  m.linkWithPopup.mockRejectedValue({ code: 'auth/popup-blocked' });
  await expect(googleAccessToken(['s1'])).rejects.toMatchObject({ code: 'auth/popup-blocked' });
});

it('treats Continue with Google as done when Google is already linked', async () => {
  m.currentUser.providerData = [{ providerId: 'google.com' }];
  m.linkWithPopup.mockRejectedValue({ code: 'auth/provider-already-linked' });
  expect(await connectGoogle(() => true)).toBe(m.currentUser);
});
