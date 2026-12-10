import { createResilientStorage } from '../resilient-storage';

describe('createResilientStorage', () => {
  it('keeps a session available when a native write stalls', async () => {
    const never = new Promise<void>(() => undefined);
    const storage = createResilientStorage({
      getItem: async () => null,
      setItem: async () => never,
      removeItem: async () => undefined,
    }, 5);

    await storage.setItem('session', 'token');

    await expect(storage.getItem('session')).resolves.toBe('token');
  });

  it('loads an existing persisted session', async () => {
    const storage = createResilientStorage({
      getItem: async () => 'persisted-token',
      setItem: async () => undefined,
      removeItem: async () => undefined,
    }, 5);

    await expect(storage.getItem('session')).resolves.toBe('persisted-token');
  });
});
