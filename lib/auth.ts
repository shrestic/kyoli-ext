import { createStore } from 'zustand/vanilla';

export interface SessionDeps {
  getToken: () => Promise<string | null>;
  setToken: (t: string) => Promise<void>;
  removeToken: () => Promise<void>;
  login: (email: string, password: string) => Promise<string>; // returns JWT
}

export interface SessionState {
  token: string | null;
  status: 'idle' | 'loading' | 'authed' | 'error';
  error: string | null;
  init: () => Promise<void>;          // hydrate token from storage
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export function createSessionStore(deps: SessionDeps) {
  return createStore<SessionState>((set) => ({
    token: null,
    status: 'idle',
    error: null,
    async init() {
      const t = await deps.getToken();
      set({ token: t, status: t ? 'authed' : 'idle' });
    },
    async signIn(email, password) {
      set({ status: 'loading', error: null });
      try {
        const token = await deps.login(email, password);
        await deps.setToken(token);
        set({ token, status: 'authed', error: null });
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : 'login failed' });
      }
    },
    async signOut() {
      await deps.removeToken();
      set({ token: null, status: 'idle', error: null });
    },
  }));
}
