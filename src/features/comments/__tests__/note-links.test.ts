import { noteTextSegments } from '../note-links';

describe('noteTextSegments', () => {
  it('turns web links into safe clickable segments and keeps punctuation outside', () => {
    expect(noteTextSegments('Read https://example.com/plan, then www.example.org.')).toEqual([
      { text: 'Read ' },
      { text: 'https://example.com/plan', url: 'https://example.com/plan' },
      { text: ',' },
      { text: ' then ' },
      { text: 'www.example.org', url: 'https://www.example.org' },
      { text: '.' },
    ]);
  });

  it('supports RootNote invitation deep links', () => {
    const invitation = 'rootnote:///invite/d4d6f48b99554ef9e52f123dfe801c537';
    expect(noteTextSegments(invitation)).toEqual([{ text: invitation, url: invitation }]);
  });
});
