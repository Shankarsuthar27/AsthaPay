// Server-only helper for admin credential verification and signed HttpOnly session cookies.
import crypto from 'crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { AdminUser } from '@/types/admin';

export const ADMIN_SESSION_COOKIE = 'asthapay_admin_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface AdminSessionPayload {
  uid: string;
  email: string;
  displayName: string;
  isAdmin: true;
  exp: number;
}

function getSessionSecret(): string | null {
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
    process.env.ADMIN_LOGIN_PASSWORD;
  return secret && secret.trim().length > 0 ? secret : null;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeEquals(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

export function getConfiguredAdminEmail(): string | null {
  const email = process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
  return email && email.length > 0 ? email : null;
}

export function isServerAllowedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const configured = getConfiguredAdminEmail();
  if (configured && normalized === configured) {
    return true;
  }

  const allowedRaw =
    process.env.ADMIN_ALLOWED_EMAILS ||
    process.env.NEXT_PUBLIC_ADMIN_ALLOWED_EMAILS ||
    '';
  const allowedList = allowedRaw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return allowedList.includes(normalized);
}

export function verifyConfiguredAdminCredentials(email: string, password: string): boolean {
  const configuredEmail = getConfiguredAdminEmail();
  const configuredPassword = process.env.ADMIN_LOGIN_PASSWORD;

  if (!configuredEmail || !configuredPassword) {
    return false;
  }

  const emailMatches = timingSafeEquals(email.trim().toLowerCase(), configuredEmail);
  const passwordMatches = timingSafeEquals(password, configuredPassword);
  return emailMatches && passwordMatches;
}

export function createAdminSessionToken(user: AdminUser): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const payload: AdminSessionPayload = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || 'AsthaSoft Admin',
    isAdmin: true,
    exp: Date.now() + SESSION_TTL_MS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(payloadB64, 'utf8')
    .digest('base64url');

  return `${payloadB64}.${signature}`;
}

export function verifyAdminSessionToken(token: string | undefined | null): AdminUser | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payloadB64, 'utf8')
    .digest('base64url');

  if (!timingSafeEquals(signature, expectedSignature)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<AdminSessionPayload>;

    if (
      !parsed.email ||
      !parsed.uid ||
      parsed.isAdmin !== true ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    if (!isServerAllowedAdminEmail(parsed.email)) {
      return null;
    }

    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName || 'AsthaSoft Admin',
      isAdmin: true,
    };
  } catch {
    return null;
  }
}

export function getAdminSessionFromRequest(req: NextRequest): AdminUser | null {
  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export function attachAdminSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearAdminSessionCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}
