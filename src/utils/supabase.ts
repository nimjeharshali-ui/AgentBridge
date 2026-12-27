
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
const REMEMBER_SESSION_KEY = 'agentbridge_remember_supabase_session';

const sessionStorageAdapter = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    const remember = window.localStorage.getItem(REMEMBER_SESSION_KEY) === 'true';
    const storage = remember ? window.localStorage : window.sessionStorage;
    const otherStorage = remember ? window.sessionStorage : window.localStorage;
    storage.setItem(key, value);
    otherStorage.removeItem(key);
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export const supabase =
  supabaseUrl?.trim() && supabasePublishableKey?.trim()
    ? createClient(supabaseUrl.trim(), supabasePublishableKey.trim(), {
        auth: {
          storage: sessionStorageAdapter,
          persistSession: true,
        },
      })
    : null;
