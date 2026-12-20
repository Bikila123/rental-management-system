import type { Request, Response } from 'express';
import { AUTH_COOKIE, authCookieOptions } from './auth.tokens.js';
import { getAuth } from './auth.middleware.js';
import * as authService from './auth.service.js';
import { changePasswordSchema, loginSchema, registerSchema, updateProfileSchema } from './auth.validation.js';

export async function register(req: Request, res: Response) {
  const result = await authService.register(registerSchema.parse(req.body));
  res.cookie(AUTH_COOKIE, result.token, authCookieOptions).status(201).json({ data: result });
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(loginSchema.parse(req.body));
  res.cookie(AUTH_COOKIE, result.token, authCookieOptions).json({ data: result });
}

export function logout(_req: Request, res: Response) {
  const { maxAge: _maxAge, ...options } = authCookieOptions;
  res.clearCookie(AUTH_COOKIE, options).status(204).end();
}

export async function me(req: Request, res: Response) {
  res.json({ data: await authService.getCurrentUser(getAuth(req).userId) });
}

export async function updateProfile(req: Request, res: Response) {
  const { name } = updateProfileSchema.parse(req.body);
  res.json({ data: await authService.updateProfile(getAuth(req).userId, name) });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
  await authService.changePassword(getAuth(req).userId, currentPassword, newPassword);
  res.status(204).end();
}
