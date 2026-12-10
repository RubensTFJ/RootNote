import { signUpSchema } from '../schemas';

describe('account validation', () => {
  it('trims profile names and accepts a strong password', () => {
    const result = signUpSchema.parse({ displayName: '  Alex  ', email: 'alex@example.com', password: 'a-safe-password' });
    expect(result.displayName).toBe('Alex');
  });
  it('rejects passwords shorter than twelve characters', () => {
    expect(signUpSchema.safeParse({ displayName: 'Alex', email: 'alex@example.com', password: 'short' }).success).toBe(false);
  });
});
