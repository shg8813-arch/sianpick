import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

/* ------------------------------------------------------------------ */
/* Password hashing (scrypt, 외부 의존성 없음)                         */
/* 저장 형식: scrypt$<salt hex>$<hash hex>                             */
/* 기존 평문 값은 로그인 성공 시 자동으로 해시로 교체된다.             */
/* ------------------------------------------------------------------ */

const SCRYPT_PREFIX = 'scrypt$';
export const MIN_PASSWORD_LENGTH = 8;

export function isHashed(stored?: string): boolean {
  return typeof stored === 'string' && stored.startsWith(SCRYPT_PREFIX);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32);
  return `${SCRYPT_PREFIX}${salt.toString('hex')}$${hash.toString('hex')}`;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export interface PasswordCheck {
  ok: boolean;
  /** 평문으로 저장돼 있던 값이라 해시로 교체해야 함 */
  needsRehash: boolean;
}

/** stored 가 비어 있으면 항상 실패 (비밀번호 없는 계정은 로그인 불가) */
export function verifyPassword(password: string, stored?: string): PasswordCheck {
  if (!stored || typeof password !== 'string' || password.length === 0) {
    return { ok: false, needsRehash: false };
  }
  if (isHashed(stored)) {
    const [, saltHex, hashHex] = stored.split('$');
    if (!saltHex || !hashHex) return { ok: false, needsRehash: false };
    try {
      const expected = Buffer.from(hashHex, 'hex');
      const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
      return { ok: crypto.timingSafeEqual(expected, actual), needsRehash: false };
    } catch {
      return { ok: false, needsRehash: false };
    }
  }
  // legacy 평문 값
  const ok = safeEqual(password, stored);
  return { ok, needsRehash: ok };
}

export function generateTempPassword(): string {
  // 헷갈리는 문자(0/O, 1/l/I) 제외
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/* ------------------------------------------------------------------ */
/* 관리자 세션 (HMAC 서명 쿠키)                                        */
/* ------------------------------------------------------------------ */

export const ADMIN_COOKIE = 'sianpick_admin';
const SESSION_TTL_SEC = 60 * 60 * 12; // 12h

function getSecret(): string | null {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  // 로컬 개발에서만 고정 개발용 키 허용. 운영(배포)에서는 반드시 AUTH_SECRET 필요.
  if (process.env.NODE_ENV !== 'production') return 'sianpick-dev-only-secret-change-me';
  return null;
}

export function isAuthConfigured(): boolean {
  return getSecret() !== null;
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createAdminToken(userId: string): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, role: 'admin', exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC })
  ).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyAdminToken(token?: string | null): { uid: string } | null {
  const secret = getSecret();
  if (!secret || !token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload, secret))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (data.role !== 'admin' || typeof data.uid !== 'string') return null;
    if (typeof data.exp !== 'number' || data.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: data.uid };
  } catch {
    return null;
  }
}

export function setAdminCookie(res: NextResponse, token: string): void {
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SEC,
  });
}

export function clearAdminCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_COOKIE, '', { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 0 });
}

/**
 * 관리자 전용 API 가드. 통과하면 { uid }, 실패하면 NextResponse(401/503)를 반환한다.
 * 사용: const g = requireAdmin(req); if (g instanceof NextResponse) return g;
 */
export function requireAdmin(req: NextRequest): { uid: string } | NextResponse {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { success: false, error: '서버에 AUTH_SECRET 환경변수가 설정되지 않아 관리자 기능이 잠겨 있습니다.' },
      { status: 503 }
    );
  }
  const session = verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);
  if (!session) {
    return NextResponse.json(
      { success: false, error: '관리자 로그인이 필요합니다.' },
      { status: 401 }
    );
  }
  return session;
}

/* ------------------------------------------------------------------ */
/* 로그인 시도 제한 (인스턴스 메모리 기준 best-effort)                 */
/* ------------------------------------------------------------------ */

const attempts = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

export function clientKey(req: NextRequest, email: string): string {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  return `${ip}|${email}`;
}

export function isRateLimited(key: string): boolean {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec) return false;
  if (now - rec.first > WINDOW_MS) {
    attempts.delete(key);
    return false;
  }
  return rec.count >= MAX_ATTEMPTS;
}

export function recordFailure(key: string): void {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || now - rec.first > WINDOW_MS) attempts.set(key, { count: 1, first: now });
  else rec.count += 1;
  if (attempts.size > 5000) attempts.clear();
}

export function clearFailures(key: string): void {
  attempts.delete(key);
}

/* ------------------------------------------------------------------ */
/* 디자이너/관리자 공용 세션 (로그인 시 발급, 30일)                    */
/* ------------------------------------------------------------------ */

export const SESSION_COOKIE = 'sianpick_session';
const DESIGNER_TTL_SEC = 60 * 60 * 24 * 30;

export type SessionRole = 'designer' | 'admin';
export interface Session {
  uid: string;
  role: SessionRole;
}

export function createSessionToken(uid: string, role: SessionRole): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ uid, role, exp: Math.floor(Date.now() / 1000) + DESIGNER_TTL_SEC })
  ).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token?: string | null): Session | null {
  const secret = getSecret();
  if (!secret || !token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload, secret))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (data.role !== 'designer' && data.role !== 'admin') return null;
    if (typeof data.uid !== 'string') return null;
    if (typeof data.exp !== 'number' || data.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: data.uid, role: data.role };
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DESIGNER_TTL_SEC,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

/** 로그인된 디자이너 또는 관리자 세션 (없으면 null) */
export function getSession(req: NextRequest): Session | null {
  const s = verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (s) return s;
  const a = verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);
  return a ? { uid: a.uid, role: 'admin' } : null;
}

/** 디자이너/관리자 전용 API 가드 */
export function requireSession(req: NextRequest): Session | NextResponse {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { success: false, error: '서버에 AUTH_SECRET 환경변수가 설정되지 않아 로그인이 필요한 기능이 잠겨 있습니다.' },
      { status: 503 }
    );
  }
  const session = getSession(req);
  if (!session) {
    return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
  }
  return session;
}
