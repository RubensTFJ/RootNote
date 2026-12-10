type StorageLike = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

type BoundedResult<T> = { status: 'complete'; value: T } | { status: 'unavailable' };

async function bounded<T>(operation: Promise<T>, timeoutMs: number): Promise<BoundedResult<T>> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const unavailable = { status: 'unavailable' } as const;
  const limit = new Promise<BoundedResult<T>>((resolve) => {
    timeout = setTimeout(() => resolve(unavailable), timeoutMs);
  });
  try {
    const guarded = operation.then<BoundedResult<T>, BoundedResult<T>>(
      (value) => ({ status: 'complete', value }),
      () => unavailable,
    );
    return await Promise.race([guarded, limit]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

/**
 * Keeps auth state immediately available in memory while giving Android's
 * native storage a bounded amount of time to finish each disk operation.
 */
export function createResilientStorage(backing: StorageLike, timeoutMs = 2_000): StorageLike {
  const cache = new Map<string, string>();
  const knownKeys = new Set<string>();

  return {
    async getItem(key) {
      if (knownKeys.has(key)) return cache.get(key) ?? null;
      const result = await bounded(backing.getItem(key), timeoutMs);
      if (result.status === 'unavailable') return null;
      knownKeys.add(key);
      if (result.value === null) cache.delete(key);
      else cache.set(key, result.value);
      return result.value;
    },
    async setItem(key, value) {
      knownKeys.add(key);
      cache.set(key, value);
      await bounded(backing.setItem(key, value), timeoutMs);
    },
    async removeItem(key) {
      knownKeys.add(key);
      cache.delete(key);
      await bounded(backing.removeItem(key), timeoutMs);
    },
  };
}
