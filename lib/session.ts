import { browser } from 'wxt/browser';
import { STORAGE_KEYS } from './config';
import { createApi } from './api';
import { createSessionStore } from './auth';

const key = STORAGE_KEYS.token;

export const sessionStore = createSessionStore({
  async getToken() {
    const r = await browser.storage.local.get(key);
    return (r[key] as string) ?? null;
  },
  async setToken(t) { await browser.storage.local.set({ [key]: t }); },
  async removeToken() { await browser.storage.local.remove(key); },
  login(email, password) { return createApi({ token: null }).login(email, password); },
});
