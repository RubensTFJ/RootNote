export type NoteTextSegment = { text: string; url?: string };

const noteLinkPattern = /(?:https?:\/\/|rootnote:\/\/+|mailto:|www\.)[^\s<>"']+/gi;

export function noteTextSegments(value: string): NoteTextSegment[] {
  const segments: NoteTextSegment[] = [];
  let cursor = 0;
  for (const match of value.matchAll(noteLinkPattern)) {
    const start = match.index ?? 0;
    if (start > cursor) segments.push({ text: value.slice(cursor, start) });
    let link = match[0];
    let suffix = '';
    while (/[.,!?;:]$/.test(link)) {
      suffix = link.at(-1) + suffix;
      link = link.slice(0, -1);
    }
    segments.push({ text: link, url: link.startsWith('www.') ? `https://${link}` : link });
    if (suffix) segments.push({ text: suffix });
    cursor = start + match[0].length;
  }
  if (cursor < value.length) segments.push({ text: value.slice(cursor) });
  return segments.length ? segments : [{ text: value }];
}
