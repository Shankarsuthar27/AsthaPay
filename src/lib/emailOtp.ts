// Server-only helper for Business Email OTP generation, verification, and signed verification tokens.
import crypto from 'crypto';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const VERIFIED_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const SEND_COOLDOWN_MS = 59 * 1000; // 59 seconds between resends
const SEND_WINDOW_MS = 10 * 60 * 1000; // 10-minute rate-limit window
const MAX_SENDS_PER_WINDOW = 5;
const MAX_FAILED_ATTEMPTS = 5;

interface OtpChallengePayload {
  email: string;
  otpHash: string;
  nonce: string;
  exp: number;
}

interface VerifiedEmailPayload {
  email: string;
  purpose: 'demo_email_verified';
  nonce: string;
  exp: number;
}

const sendHistoryMap = new Map<string, { count: number; windowStart: number; lastSentAt: number }>();
const failedAttemptsMap = new Map<string, { count: number; exp: number }>();
const consumedNoncesMap = new Map<string, number>();
const usedVerificationNoncesMap = new Map<string, number>();

function cleanupMaps(now: number): void {
  if (sendHistoryMap.size > 500) {
    for (const [k, v] of sendHistoryMap.entries()) {
      if (now - v.windowStart > SEND_WINDOW_MS) sendHistoryMap.delete(k);
    }
  }
  if (failedAttemptsMap.size > 500) {
    for (const [k, v] of failedAttemptsMap.entries()) {
      if (v.exp <= now) failedAttemptsMap.delete(k);
    }
  }
  if (consumedNoncesMap.size > 500) {
    for (const [k, exp] of consumedNoncesMap.entries()) {
      if (exp <= now) consumedNoncesMap.delete(k);
    }
  }
  if (usedVerificationNoncesMap.size > 500) {
    for (const [k, exp] of usedVerificationNoncesMap.entries()) {
      if (exp <= now) usedVerificationNoncesMap.delete(k);
    }
  }
}

function getOtpSigningSecret(): string {
  const secret =
    process.env.OTP_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
    process.env.RESEND_API_KEY ||
    process.env.EMAIL_PASSWORD;
  if (secret && secret.trim().length > 0) {
    return secret;
  }
  // Last-resort ephemeral per-process fallback for local dev with zero env config
  return globalThis.__asthaOtpFallbackSecret || (globalThis.__asthaOtpFallbackSecret = crypto.randomBytes(32).toString('hex'));
}

declare global {
  // eslint-disable-next-line no-var
  var __asthaOtpFallbackSecret: string | undefined;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeEquals(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function signPayload(payloadObj: object): string {
  const secret = getOtpSigningSecret();
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payloadB64, 'utf8').digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const secret = getOtpSigningSecret();
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64, 'utf8')
    .digest('base64url');

  if (!timingSafeEquals(sig, expectedSig)) return null;

  try {
    return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function checkOtpSendRateLimit(
  email: string,
  ip: string
): { allowed: true } | { allowed: false; error: string; retryAfterSeconds?: number } {
  const now = Date.now();
  cleanupMaps(now);

  const normalizedEmail = normalizeEmail(email);
  const emailKey = `email:${normalizedEmail}`;
  const ipKey = `ip:${ip}`;

  const emailRecord = sendHistoryMap.get(emailKey);
  if (emailRecord) {
    const sinceLast = now - emailRecord.lastSentAt;
    if (sinceLast < SEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((SEND_COOLDOWN_MS - sinceLast) / 1000);
      return {
        allowed: false,
        error: `Please wait ${waitSec}s before requesting a new OTP.`,
        retryAfterSeconds: waitSec,
      };
    }

    if (now - emailRecord.windowStart <= SEND_WINDOW_MS && emailRecord.count >= MAX_SENDS_PER_WINDOW) {
      return {
        allowed: false,
        error: 'Too many OTP requests for this email. Please wait 10 minutes and try again.',
      };
    }
  }

  const ipRecord = sendHistoryMap.get(ipKey);
  if (ipRecord && now - ipRecord.windowStart <= SEND_WINDOW_MS && ipRecord.count >= MAX_SENDS_PER_WINDOW * 2) {
    return {
      allowed: false,
      error: 'Too many OTP requests from your network. Please try again shortly.',
    };
  }

  return { allowed: true };
}

export function recordOtpSent(email: string, ip: string): void {
  const now = Date.now();
  const normalizedEmail = normalizeEmail(email);

  for (const key of [`email:${normalizedEmail}`, `ip:${ip}`]) {
    const existing = sendHistoryMap.get(key);
    if (!existing || now - existing.windowStart > SEND_WINDOW_MS) {
      sendHistoryMap.set(key, { count: 1, windowStart: now, lastSentAt: now });
    } else {
      existing.count += 1;
      existing.lastSentAt = now;
    }
  }
}

export function createOtpChallenge(email: string): {
  otp: string;
  challengeToken: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
} {
  const normalizedEmail = normalizeEmail(email);
  const otp = crypto.randomInt(100000, 1000000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  const exp = Date.now() + OTP_TTL_MS;

  const payload: OtpChallengePayload = {
    email: normalizedEmail,
    otpHash: sha256Hex(`${otp}:${normalizedEmail}:${nonce}`),
    nonce,
    exp,
  };

  return {
    otp,
    challengeToken: signPayload(payload),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    cooldownSeconds: Math.floor(SEND_COOLDOWN_MS / 1000),
  };
}

export function verifyOtpChallenge(
  challengeToken: string,
  email: string,
  otp: string
): { ok: true; verificationToken: string } | { ok: false; error: string; status: number } {
  const now = Date.now();
  cleanupMaps(now);

  const normalizedEmail = normalizeEmail(email);
  const cleanOtp = otp.trim();

  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, error: 'Please enter the 6-digit OTP code.', status: 400 };
  }

  const payload = verifySignedPayload<OtpChallengePayload>(challengeToken);
  if (!payload || !payload.email || !payload.otpHash || !payload.nonce || typeof payload.exp !== 'number') {
    return { ok: false, error: 'Invalid OTP session. Please request a new OTP.', status: 400 };
  }

  if (payload.exp <= now) {
    return { ok: false, error: 'OTP has expired. Please request a new OTP.', status: 400 };
  }

  if (payload.email !== normalizedEmail) {
    return { ok: false, error: 'Email changed since OTP was sent. Please request a new OTP.', status: 400 };
  }

  if (consumedNoncesMap.has(payload.nonce)) {
    return { ok: false, error: 'This OTP has already been used. Please request a new OTP.', status: 400 };
  }

  const attempts = failedAttemptsMap.get(payload.nonce);
  if (attempts && attempts.count >= MAX_FAILED_ATTEMPTS) {
    return {
      ok: false,
      error: 'Too many incorrect attempts. Please request a new OTP.',
      status: 429,
    };
  }

  const candidateHash = sha256Hex(`${cleanOtp}:${normalizedEmail}:${payload.nonce}`);
  if (!timingSafeEquals(candidateHash, payload.otpHash)) {
    const nextCount = (attempts?.count ?? 0) + 1;
    failedAttemptsMap.set(payload.nonce, { count: nextCount, exp: payload.exp });
    const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - nextCount);
    return {
      ok: false,
      error:
        remaining > 0
          ? `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new OTP.',
      status: 400,
    };
  }

  consumedNoncesMap.set(payload.nonce, payload.exp);
  failedAttemptsMap.delete(payload.nonce);

  const verifiedPayload: VerifiedEmailPayload = {
    email: normalizedEmail,
    purpose: 'demo_email_verified',
    nonce: payload.nonce,
    exp: now + VERIFIED_TOKEN_TTL_MS,
  };

  return {
    ok: true,
    verificationToken: signPayload(verifiedPayload),
  };
}

export function verifyEmailVerificationToken(
  verificationToken: string | undefined | null,
  email: string
): boolean {
  if (!verificationToken) return false;
  const payload = verifySignedPayload<VerifiedEmailPayload>(verificationToken);
  if (!payload) return false;

  if (
    payload.purpose !== 'demo_email_verified' ||
    !payload.nonce ||
    typeof payload.exp !== 'number' ||
    payload.exp <= Date.now()
  ) {
    return false;
  }

  if (usedVerificationNoncesMap.has(payload.nonce)) {
    return false;
  }

  return payload.email === normalizeEmail(email);
}

export function consumeEmailVerificationToken(
  verificationToken: string | undefined | null,
  email: string
): boolean {
  if (!verificationToken) return false;
  const payload = verifySignedPayload<VerifiedEmailPayload>(verificationToken);
  if (!payload) return false;

  const now = Date.now();
  cleanupMaps(now);

  if (
    payload.purpose !== 'demo_email_verified' ||
    !payload.nonce ||
    typeof payload.exp !== 'number' ||
    payload.exp <= now ||
    payload.email !== normalizeEmail(email) ||
    usedVerificationNoncesMap.has(payload.nonce)
  ) {
    return false;
  }

  usedVerificationNoncesMap.set(payload.nonce, payload.exp);
  return true;
}
