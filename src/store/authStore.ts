export type UserRole = 'player' | 'admin';

export interface AuthAccount {
  username: string;
  password: string;
  role: UserRole;
  createdAt: string;
}

const ACCOUNTS_KEY = 'anime_pixel_defense_accounts_v1';
const SESSION_KEY = 'anime_pixel_defense_session_v1';

export function getAccounts(): AuthAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as AuthAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: AuthAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCurrentUser(): AuthAccount | null {
  try {
    const username = localStorage.getItem(SESSION_KEY);
    if (!username) return null;
    const accounts = getAccounts();
    return accounts.find((a) => a.username === username) ?? null;
  } catch {
    return null;
  }
}

export function loginAccount(
  rawUsername: string,
  password: string
): { ok: boolean; user?: AuthAccount; error?: string } {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !password) {
    return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' };
  }

  const accounts = getAccounts();
  const found = accounts.find((a) => a.username.toLowerCase() === username);
  if (!found || found.password !== password) {
    return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  localStorage.setItem(SESSION_KEY, found.username);
  return { ok: true, user: found };
}

export function registerAccount(
  rawUsername: string,
  password: string
): { ok: boolean; user?: AuthAccount; error?: string } {
  const username = rawUsername.trim().toLowerCase();
  if (username.length < 3) {
    return { ok: false, error: 'ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร' };
  }
  if (!/^[a-z0-9_]+$/.test(username)) {
    return { ok: false, error: 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, 0-9 และ _' };
  }
  if (password.length < 4) {
    return { ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร' };
  }

  const accounts = getAccounts();
  if (accounts.some((a) => a.username.toLowerCase() === username)) {
    return { ok: false, error: 'ชื่อผู้ใช้นี้มีอยู่แล้ว' };
  }

  const newUser: AuthAccount = {
    username,
    password,
    role: 'player',
    createdAt: new Date().toISOString(),
  };

  saveAccounts([...accounts, newUser]);
  localStorage.setItem(SESSION_KEY, newUser.username);
  return { ok: true, user: newUser };
}

export function logoutAccount() {
  localStorage.removeItem(SESSION_KEY);
}
