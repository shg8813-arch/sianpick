import { NextRequest, NextResponse } from 'next/server';
import { getServerUsers, saveServerUsers, logServerError } from '@/lib/server/storage';
import {
  verifyPassword,
  hashPassword,
  createAdminToken,
  setAdminCookie,
  clearAdminCookie,
  isAuthConfigured,
  isRateLimited,
  recordFailure,
  clearFailures,
  clientKey,
} from '@/lib/server/security';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    if (!isAuthConfigured()) {
      return NextResponse.json(
        { success: false, error: '서버에 AUTH_SECRET 환경변수가 설정되지 않아 관리자 로그인이 비활성화되어 있습니다.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const key = clientKey(req, `admin:${email}`);

    if (isRateLimited(key)) {
      return NextResponse.json(
        { success: false, error: '로그인 시도가 너무 많습니다. 10분 후 다시 시도해주세요.' },
        { status: 429 }
      );
    }

    const users = await getServerUsers();
    // role 이 admin 인 계정만 관리자 (이메일 하드코딩 우회 제거)
    const adminUser = users.find((u) => u.role === 'admin' && u.email.toLowerCase() === email);

    if (!adminUser) {
      recordFailure(key);
      await logServerError({
        type: 'auth',
        severity: 'warning',
        message: `관리자 로그인 접근 차단: 비인가 이메일 (${email})`,
        source: '/api/admin/auth',
      });
      return NextResponse.json(
        { success: false, error: '최고 관리자 권한을 가진 계정이 아닙니다.' },
        { status: 403 }
      );
    }

    if (adminUser.status === 'suspended') {
      return NextResponse.json({ success: false, error: '정지된 계정입니다.' }, { status: 403 });
    }

    const check = verifyPassword(password, adminUser.passwordHash);
    if (!check.ok) {
      recordFailure(key);
      await logServerError({
        type: 'auth',
        severity: 'warning',
        message: `관리자 로그인 비밀번호 오류 (${email})`,
        source: '/api/admin/auth',
      });
      return NextResponse.json(
        { success: false, error: '관리자 비밀번호가 일치하지 않습니다.' },
        { status: 401 }
      );
    }

    clearFailures(key);
    if (check.needsRehash) {
      adminUser.passwordHash = hashPassword(password);
      await saveServerUsers(users);
    }

    await logServerError({
      type: 'auth',
      severity: 'info',
      message: `플랫폼 총괄 관리자 로그인 성공 (${email})`,
      source: '/api/admin/auth',
    });

    const { passwordHash, ...safeAdmin } = adminUser;
    const res = NextResponse.json({ success: true, admin: safeAdmin });
    setAdminCookie(res, createAdminToken(adminUser.id)!);
    return res;
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/** 로그아웃: 서버 쿠키 삭제 */
export async function DELETE() {
  const res = NextResponse.json({ success: true });
  clearAdminCookie(res);
  return res;
}
