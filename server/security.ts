import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { User } from './types.js';

const derive = promisify(scrypt);
export const token = () => randomBytes(32).toString('hex');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export async function hashPassword(password: string) { const salt = randomBytes(16).toString('hex'); const hash = await derive(password, salt, 64) as Buffer; return `${salt}:${hash.toString('hex')}`; }
export async function verifyPassword(password: string, stored: string) { const [salt, expected] = stored.split(':'); if (!salt || !expected) return false; const actual = await derive(password, salt, 64) as Buffer; return safeEqual(expected, actual.toString('hex')); }
export const publicUser = (user: User) => ({ id: user.id, name: user.name, email: user.email, role: user.role, addresses: user.addresses, wishlist: user.wishlist, createdAt: user.createdAt });
export function signSession(value: string, secret: string) { return `${value}.${createHmac('sha256', secret).update(value).digest('hex')}`; }
export function verifySession(value: unknown, secret: string) { if (typeof value !== 'string') return null; const [raw, signature, extra] = value.split('.'); if (!raw || !signature || extra || raw.length !== 64) return null; return safeEqual(signature, createHmac('sha256', secret).update(raw).digest('hex')) ? raw : null; }
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
