import { invitationUrl } from '../app-url';

describe('invitationUrl', () => {
  const original = process.env.EXPO_PUBLIC_ROOTNOTE_APP_URL;

  afterEach(() => {
    process.env.EXPO_PUBLIC_ROOTNOTE_APP_URL = original;
  });

  it('creates an HTTPS link that messaging apps can make clickable', () => {
    process.env.EXPO_PUBLIC_ROOTNOTE_APP_URL = 'https://rootnote.expo.app/';
    expect(invitationUrl('abc/123')).toBe('https://rootnote.expo.app/invite/abc%2F123');
  });

  it('does not fall back to a non-clickable custom-scheme link', () => {
    process.env.EXPO_PUBLIC_ROOTNOTE_APP_URL = '';
    expect(invitationUrl('token')).toBe('https://rootnote.expo.app/invite/token');
  });
});
