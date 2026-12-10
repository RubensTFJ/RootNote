import { authenticatedUserChanged } from '../auth-session';

describe('authenticatedUserChanged', () => {
  it('keeps the workspace ready when Supabase reaffirms the same user', () => {
    expect(authenticatedUserChanged('user-1', 'user-1')).toBe(false);
  });

  it('requires a blocking load when the authenticated identity changes', () => {
    expect(authenticatedUserChanged(null, 'user-1')).toBe(true);
    expect(authenticatedUserChanged('user-1', 'user-2')).toBe(true);
    expect(authenticatedUserChanged('user-1', null)).toBe(true);
  });
});
