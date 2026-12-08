export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_SECONDS = 300;
export const MIN_PASSWORD_LENGTH = 12;
export const IDLE_MS = 5 * 60 * 1000;
const ITERATIONS = 600000;
const utf8 = new TextEncoder();

// This is a local application. The OS account protects the app's data directory.
export function createAdminAuth(storage, clock = Date.now) {
  let running = false;
  const credentials = 'lt_admin_credentials';
  const failures = 'lt_admin_failures';

  async function derive(password, salt) {
    const key = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:ITERATIONS}, key, 256);
    return Array.from(new Uint8Array(bits));
  }

  const auth = {
    needsSetup() { return !storage.get(credentials, null); },
    status() {
      const state = storage.get(failures, {count:0, until:0});
      return state.until && state.until <= clock() ? {count:0, until:0} : state;
    },
    async setPassword(password) {
      if (password.length < MIN_PASSWORD_LENGTH || password.length > 256 || !password.trim()) throw new Error('Usá entre 12 y 256 caracteres.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hash = await derive(password, salt);
      storage.set(credentials, {salt:Array.from(salt), hash});
      if (storage.get(credentials, null)?.hash.join(',') !== hash.join(',')) throw new Error('No se pudo guardar la contraseña.');
      storage.del('lt_admin_pw');
      storage.del(failures);
    },
    async verify(password) {
      if (running) return false;
      const state = auth.status();
      if (state.until > clock()) return false;
      const saved = storage.get(credentials, null);
      if (!saved) return false;
      running = true;
      try {
        const actual = await derive(password.slice(0, 256), Uint8Array.from(saved.salt));
        const matches = password.length <= 256 && actual.reduce((difference, value, i) => difference | (value ^ saved.hash[i]), 0) === 0;
        if (matches) storage.del(failures);
        else {
          const count = state.count + 1;
          storage.set(failures, {count, until:count >= MAX_LOGIN_ATTEMPTS ? clock() + LOCKOUT_SECONDS * 1000 : 0});
        }
        return matches;
      } finally {
        running = false;
      }
    },
  };
  return auth;
}
