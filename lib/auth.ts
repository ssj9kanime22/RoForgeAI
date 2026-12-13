import { cookies } from 'next/headers';
import { find, findOne, insert, now, newId, remove, readTable, update } from './store';
import { randomToken, scryptHash, scryptVerify } from './crypto';
import type { Session, User } from './types';

import { SESSION_COOKIE } from './session';

export { SESSION_COOKIE };
const SESSION_DAYS = 30;

export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function userCount(): number {
  return readTable<User>('users').length;
}

export function openRegistration(): boolean {
  // Open by default so a hosted RoForge instance is usable out of the box.
  // Set ROFORGE_CLOSE_REGISTRATION=1 on a private instance: it then allows only the
  // very first account (the owner) and refuses everyone else.
  if (process.env.ROFORGE_CLOSE_REGISTRATION === '1') return userCount() === 0;
  return true;
}

export function sanitizeUser(user: User) {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

export async function createSession(userId: string): Promise<string> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  insert<Session>('sessions', {
    id: token,
    userId,
    createdAt: now(),
    expiresAt,
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) remove('sessions', (s) => s.id === token);
  jar.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = findOne<Session>('sessions', (s) => s.id === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    remove('sessions', (s) => s.id === token);
    return null;
  }
  return findOne<User>('users', (u) => u.id === session.userId) ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError('Not authenticated', 401);
  return user;
}

export function registerUser(email: string, password: string, name: string): User {
  const normalized = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) {
    throw new HttpError('Enter a valid email address', 422);
  }
  if (password.length < 8) throw new HttpError('Password must be at least 8 characters', 422);
  if (findOne<User>('users', (u) => u.email === normalized)) {
    throw new HttpError('An account with that email already exists', 409);
  }
  if (!openRegistration()) {
    throw new HttpError('Registration is closed on this server. Ask the owner for an account.', 403);
  }
  const user: User = {
    id: newId('usr'),
    email: normalized,
    name: name.trim() || normalized.split('@')[0],
    passwordHash: scryptHash(password),
    createdAt: now(),
  };
  insert('users', user);
  return user;
}

export function loginUser(email: string, password: string): User {
  const normalized = email.trim().toLowerCase();
  const user = findOne<User>('users', (u) => u.email === normalized);
  if (!user || !scryptVerify(password, user.passwordHash)) {
    throw new HttpError('Incorrect email or password', 401);
  }
  return user;
}

export function changePassword(userId: string, current: string, next: string): void {
  const user = findOne<User>('users', (u) => u.id === userId);
  if (!user) throw new HttpError('User not found', 404);
  if (!scryptVerify(current, user.passwordHash)) throw new HttpError('Current password is incorrect', 403);
  if (next.length < 8) throw new HttpError('New password must be at least 8 characters', 422);
  update<User>('users', userId, { passwordHash: scryptHash(next) });
  // Invalidate other sessions for safety.
  const sessions = find<Session>('sessions', (s) => s.userId === userId);
  for (const session of sessions) remove('sessions', (s) => s.id === session.id);
}
