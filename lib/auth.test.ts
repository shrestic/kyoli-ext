import { describe, it, expect, vi } from 'vitest';
import { createSessionStore, type SessionDeps } from './auth';

function fakeDeps(over: Partial<SessionDeps> = {}): SessionDeps {
  let stored: string | null = null;
  return {
    getToken: vi.fn(async () => stored),
    setToken: vi.fn(async (t: string) => { stored = t; }),
    removeToken: vi.fn(async () => { stored = null; }),
    login: vi.fn(async () => 'jwt-xyz'),
    ...over,
  };
}

describe('session store', () => {
  it('init hydrates token → authed when present', async () => {
    const deps = fakeDeps({ getToken: vi.fn(async () => 'existing') });
    const store = createSessionStore(deps);
    await store.getState().init();
    expect(store.getState().token).toBe('existing');
    expect(store.getState().status).toBe('authed');
  });

  it('signIn stores token and sets authed', async () => {
    const deps = fakeDeps();
    const store = createSessionStore(deps);
    await store.getState().signIn('a@b.com', 'pw');
    expect(store.getState().token).toBe('jwt-xyz');
    expect(store.getState().status).toBe('authed');
    expect(deps.setToken).toHaveBeenCalledWith('jwt-xyz');
  });

  it('signIn sets error status on failure (no token stored)', async () => {
    const deps = fakeDeps({ login: vi.fn(async () => { throw new Error('INVALID_CREDENTIALS'); }) });
    const store = createSessionStore(deps);
    await store.getState().signIn('a@b.com', 'bad');
    expect(store.getState().status).toBe('error');
    expect(store.getState().error).toContain('INVALID');
    expect(store.getState().token).toBeNull();
    expect(deps.setToken).not.toHaveBeenCalled();
  });

  it('signOut clears token', async () => {
    const deps = fakeDeps();
    const store = createSessionStore(deps);
    await store.getState().signIn('a@b.com', 'pw');
    await store.getState().signOut();
    expect(store.getState().token).toBeNull();
    expect(store.getState().status).toBe('idle');
    expect(deps.removeToken).toHaveBeenCalled();
  });
});
