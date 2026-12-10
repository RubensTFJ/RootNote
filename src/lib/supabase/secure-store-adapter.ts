type SecureStoreLike = {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
};

const allowedKeyCharacters = /[^A-Za-z0-9._-]/g;

function safeKey(key: string) {
  return key.replace(allowedKeyCharacters, '_');
}

/**
 * SecureStore values have a small platform-dependent size limit, so sessions
 * are split across entries. SecureStore keys may contain only alphanumeric
 * characters, dots, hyphens, and underscores.
 */
export function createSecureStoreAdapter(store: SecureStoreLike, chunkSize = 1800) {
  const keyFor = (key: string, suffix: string) => `${safeKey(key)}.${suffix}`;

  const removeItem = async (key: string) => {
    const partCount = Number((await store.getItemAsync(keyFor(key, 'parts'))) ?? '0');
    await Promise.all(Array.from({ length: partCount }, (_, index) => store.deleteItemAsync(keyFor(key, String(index)))));
    await store.deleteItemAsync(keyFor(key, 'parts'));
  };

  return {
    async getItem(key: string) {
      const partCount = Number((await store.getItemAsync(keyFor(key, 'parts'))) ?? '0');
      if (!partCount) return null;
      const parts = await Promise.all(Array.from({ length: partCount }, (_, index) => store.getItemAsync(keyFor(key, String(index)))));
      return parts.every((part): part is string => part !== null) ? parts.join('') : null;
    },
    async setItem(key: string, value: string) {
      await removeItem(key);
      const parts = value.match(new RegExp(`.{1,${chunkSize}}`, 'gs')) ?? [];
      await Promise.all(parts.map((part, index) => store.setItemAsync(keyFor(key, String(index)), part)));
      await store.setItemAsync(keyFor(key, 'parts'), String(parts.length));
    },
    removeItem,
  };
}
