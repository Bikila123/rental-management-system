import type { CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import { env, isProduction } from '../../config/env.js';
import type { TokenPayload } from './auth.types.js';

export const AUTH_COOKIE = 'access_token';

export function signAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_TTL_HOURS * 3600 });
}

export function verifyAccessToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string') return null;
    return decoded as unknown as TokenPayload;
  } catch {
    return null;
  }
}

export const authCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.COOKIE_SECURE ?? isProduction,
  path: '/',
  maxAge: env.JWT_TTL_HOURS * 3600 * 1000,
};
