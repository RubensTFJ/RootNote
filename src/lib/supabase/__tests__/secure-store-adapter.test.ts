import { createSecureStoreAdapter } from '../secure-store-adapter';

function createStrictStore() {
  const values = new Map<string, string>();
  const assertValidKey = (key: string) => {
    if (!/^[A-Za-z0-9._-]+$/.test(key)) throw new Error(`Invalid SecureStore key: ${key}`);
  };
  return {
    values,
    store: {
      async getItemAsync(key: string) {
        assertValidKey(key);
        return values.get(key) ?? null;
      },
      async setItemAsync(key: string, value: string) {
        assertValidKey(key);
        values.set(key, value);
      },
      async deleteItemAsync(key: string) {
        assertValidKey(key);
        values.delete(key);
      },
    },
  };
}

describe('createSecureStoreAdapter', () => {
  it('sanitizes keys and restores a chunked session', async () => {
    const { store, values } = createStrictStore();
    const adapter = createSecureStoreAdapter(store, 4);

    await adapter.setItem('sb:project/auth-token', 'session-value');

    expect(await adapter.getItem('sb:project/auth-token')).toBe('session-value');
    expect([...values.keys()]).toEqual([
      'sb_project_auth-token.0',
      'sb_project_auth-token.1',
      'sb_project_auth-token.2',
      'sb_project_auth-token.3',
      'sb_project_auth-token.parts',
    ]);
  });

  it('removes all session chunks', async () => {
    const { store, values } = createStrictStore();
    const adapter = createSecureStoreAdapter(store, 4);
    await adapter.setItem('auth:key', 'abcdefgh');

    await adapter.removeItem('auth:key');

    expect(values.size).toBe(0);
    expect(await adapter.getItem('auth:key')).toBeNull();
  });
});
