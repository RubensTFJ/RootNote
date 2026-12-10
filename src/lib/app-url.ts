const fallbackWebUrl = 'https://rootnote.expo.app';

function webUrl() {
  const configured = process.env.EXPO_PUBLIC_ROOTNOTE_APP_URL?.trim().replace(/\/+$/, '');
  return configured && /^https?:\/\//i.test(configured) ? configured : fallbackWebUrl;
}

export function invitationUrl(token: string) {
  return `${webUrl()}/invite/${encodeURIComponent(token)}`;
}
