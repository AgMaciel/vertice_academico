const SESSION_PREFERENCE_KEY = 'vertice-academico-remember-session';

export interface BrowserSessionStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  setRememberSession(remember: boolean): void;
  getRememberSession(): boolean;
}

export function createBrowserSessionStorage(): BrowserSessionStorage {
  let rememberSession = window.localStorage.getItem(SESSION_PREFERENCE_KEY) !== 'false';

  const preferredStorage = () => rememberSession ? window.localStorage : window.sessionStorage;
  const fallbackStorage = () => rememberSession ? window.sessionStorage : window.localStorage;
  const moveAuthSessions = () => {
    const target = preferredStorage();
    const source = fallbackStorage();
    const keys = new Set<string>();

    for (let index = 0; index < source.length; index += 1) {
      const key = source.key(index);
      if (key?.startsWith('sb-')) keys.add(key);
    }

    for (const key of keys) {
      const value = source.getItem(key);
      if (value !== null) target.setItem(key, value);
      source.removeItem(key);
    }
  };

  moveAuthSessions();

  return {
    async getItem(key) {
      return preferredStorage().getItem(key) ?? fallbackStorage().getItem(key);
    },
    async setItem(key, value) {
      preferredStorage().setItem(key, value);
      fallbackStorage().removeItem(key);
    },
    async removeItem(key) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    },
    setRememberSession(remember) {
      rememberSession = remember;
      window.localStorage.setItem(SESSION_PREFERENCE_KEY, String(remember));
      moveAuthSessions();
    },
    getRememberSession() {
      return rememberSession;
    }
  };
}
