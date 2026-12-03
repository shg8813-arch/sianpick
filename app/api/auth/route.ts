import { NextRequest, NextResponse } from 'next/server';
import { getServerUsers, saveServerUsers, logServerError, ServerUserAccount } from '@/lib/server/storage';
import {
  hashPassword,
  verifyPassword,
  generateTempPassword,
  requireAdmin,
  isRateLimited,
  recordFailure,
  clearFailures,
  clientKey,
  MIN_PASSWORD_LENGTH,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  getSession,
} from '@/lib/server/security';
import { UserProfile } from '@/types';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toSafeUser(user: ServerUserAccount): UserProfile {
  const { passwordHash, ...rest } = user;
  return rest as UserProfile;
}

function withSession(user: ServerUserAccount): NextResponse {
  const res = NextResponse.json({ success: true, user: toSafeUser(user) });
  // AUTH_SECRET 이 없으면 쿠키 없이 응답 (클라이언트는 로컬 모드로 동작)
  const token = createSessionToken(user.id, 'designer');
  if (token) setSessionCookie(res, token);
  return res;
}

/** 현재 로그인 세션 확인 (?me=1) / 전체 계정 목록은 관리자만 조회 가능 */
export async function GET(req: NextRequest) {
  if (new URL(req.url).searchParams.get('me') === '1') {
    const session = getSession(req);
    if (!session) return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
    const users = await getServerUsers();
    const me = users.find((u) => u.id === session.uid);
    if (!me || me.status === 'suspended') {
      return NextResponse.json({ success: false, error: '유효하지 않은 세션입니다.' }, { status: 401 });
    }
    return NextResponse.json({ success: true, user: toSafeUser(me) });
  }
  const guard = requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const users = await getServerUsers();
    return NextResponse.json({ success: true, users: users.map(toSafeUser) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;
    const users = await getServerUsers();

    if (action === 'login') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const key = clientKey(req, email);

      if (isRateLimited(key)) {
        return NextResponse.json(
          { success: false, error: '로그인 시도가 너무 많습니다. 10분 후 다시 시도해주세요.' },
          { status: 429 }
        );
      }

      const user = users.find((u) => u.email.toLowerCase() === email);
      if (!user) {
        recordFailure(key);
        await logServerError({
          type: 'auth',
          severity: 'warning',
          message: `로그인 실패: 등록되지 않은 이메일 (${email})`,
          source: '/api/auth',
        });
        return NextResponse.json(
          { success: false, error: '등록되지 않은 이메일 주소입니다.' },
          { status: 401 }
        );
      }

      if (user.status === 'suspended') {
        return NextResponse.json(
          { success: false, error: '관리자에 의해 일시 정지된 계정입니다. 관리자에게 문의하세요.' },
          { status: 403 }
        );
      }

      const check = verifyPassword(password, user.passwordHash);
      if (!check.ok) {
        recordFailure(key);
        await logServerError({
          type: 'auth',
          severity: 'warning',
          message: `로그인 실패: 비밀번호 불일치 (${email})`,
          source: '/api/auth',
        });
        return NextResponse.json(
          { success: false, error: '비밀번호가 일치하지 않습니다.' },
          { status: 401 }
        );
      }

      clearFailures(key);
      if (check.needsRehash) {
        // 평문으로 저장돼 있던 비밀번호를 해시로 교체
        user.passwordHash = hashPassword(password);
        await saveServerUsers(users);
      }

      return withSession(user);
    }

    // 로그아웃
    if (action === 'logout') {
      const res = NextResponse.json({ success: true });
      clearSessionCookie(res);
      return res;
    }

    // 비밀번호 변경: 로그인 세션(디자이너/관리자) + 현재 비밀번호 확인 필수
    // scope 가 'admin' 이면 관리자 화면에서 온 요청이므로, 같은 브라우저에 디자이너 로그인이
    // 남아 있어도 반드시 관리자 계정을 대상으로 한다.
    if (action === 'change_password') {
      let session: { uid: string } | null;
      if (body.scope === 'admin') {
        const admin = requireAdmin(req);
        if (admin instanceof NextResponse) return admin;
        session = admin;
      } else {
        session = getSession(req);
      }
      if (!session) {
        return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
      }
      const current = String(body.currentPassword || '');
      const next = String(body.newPassword || '');
      if (next.length < MIN_PASSWORD_LENGTH) {
        return NextResponse.json(
          { success: false, error: `새 비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.` },
          { status: 400 }
        );
      }
      if (next === current) {
        return NextResponse.json(
          { success: false, error: '현재 비밀번호와 다른 비밀번호를 입력해주세요.' },
          { status: 400 }
        );
      }

      const key = clientKey(req, `chpw:${session.uid}`);
      if (isRateLimited(key)) {
        return NextResponse.json(
          { success: false, error: '시도가 너무 많습니다. 10분 후 다시 시도해주세요.' },
          { status: 429 }
        );
      }

      const me = users.find((u) => u.id === session.uid);
      if (!me || me.status === 'suspended') {
        return NextResponse.json({ success: false, error: '유효하지 않은 세션입니다.' }, { status: 401 });
      }
      if (!verifyPassword(current, me.passwordHash).ok) {
        recordFailure(key);
        return NextResponse.json({ success: false, error: '현재 비밀번호가 일치하지 않습니다.' }, { status: 401 });
      }

      clearFailures(key);
      me.passwordHash = hashPassword(next);
      await saveServerUsers(users);
      await logServerError({
        type: 'auth',
        severity: 'info',
        message: `비밀번호 변경: ${me.email}`,
        source: '/api/auth',
      });
      return NextResponse.json({ success: true, message: '비밀번호가 변경되었습니다.' });
    }

    // 아이디 찾기 (이메일 조회)
    if (action === 'find_account') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) {
        return NextResponse.json({ success: false, error: '이메일을 입력해주세요.' }, { status: 400 });
      }

      const user = users.find((u) => u.email.toLowerCase() === email);
      if (!user) {
        return NextResponse.json(
          { success: false, error: '해당 이메일로 등록된 스튜디오 계정을 찾을 수 없습니다.' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        account: {
          email: user.email,
          name: user.name,
          studioName: user.studioName,
          role: user.role,
          createdAt: user.createdAt,
        },
      });
    }

    // 비밀번호 재설정: 이메일 인증 수단이 없으므로 관리자만 수행할 수 있다.
    if (action === 'reset_password') {
      const guard = requireAdmin(req);
      if (guard instanceof NextResponse) return guard;

      const email = String(body.email || '').trim().toLowerCase();
      const requested = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (!email) {
        return NextResponse.json({ success: false, error: '이메일이 필요합니다.' }, { status: 400 });
      }
      if (requested && requested.length < MIN_PASSWORD_LENGTH) {
        return NextResponse.json(
          { success: false, error: `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.` },
          { status: 400 }
        );
      }

      const target = users.find((u) => u.email.toLowerCase() === email);
      if (!target) {
        return NextResponse.json(
          { success: false, error: '해당 이메일의 계정을 찾을 수 없습니다.' },
          { status: 404 }
        );
      }

      const newPassword = requested || generateTempPassword();
      target.passwordHash = hashPassword(newPassword);
      await saveServerUsers(users);

      await logServerError({
        type: 'auth',
        severity: 'info',
        message: `관리자가 비밀번호를 재설정함: ${email}`,
        source: '/api/auth',
      });

      return NextResponse.json({
        success: true,
        // 직접 지정하지 않은 경우에만 임시 비밀번호를 1회 반환
        tempPassword: requested ? undefined : newPassword,
        message: '비밀번호가 재설정되었습니다.',
      });
    }

    if (action === 'register') {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const studioName = String(body.studioName || `${name} 디자인 스튜디오`).trim();
      const password = String(body.password || '');

      if (!email || !EMAIL_RE.test(email)) {
        return NextResponse.json({ success: false, error: '올바른 이메일 주소를 입력해주세요.' }, { status: 400 });
      }
      if (!name) {
        return NextResponse.json({ success: false, error: '이름을 입력해주세요.' }, { status: 400 });
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        return NextResponse.json(
          { success: false, error: `비밀번호는 최소 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.` },
          { status: 400 }
        );
      }

      if (users.some((u) => u.email.toLowerCase() === email)) {
        return NextResponse.json(
          { success: false, error: '이미 등록된 이메일 주소입니다. 로그인해주세요.' },
          { status: 409 }
        );
      }

      const newUser: ServerUserAccount = {
        id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        email,
        name,
        studioName,
        role: 'designer',
        status: 'active',
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(password),
      };

      users.push(newUser);
      await saveServerUsers(users);

      return withSession(newUser);
    }

    // 브라우저에만 저장돼 있던 가입 계정을 서버로 옮기는 용도.
    // 권한(role/status)은 절대 클라이언트 값을 신뢰하지 않고, 비밀번호가 없는 항목은 무시한다.
    if (action === 'sync') {
      const localUsers: any[] = Array.isArray(body.users) ? body.users : [];
      let updated = false;

      for (const lu of localUsers) {
        if (!lu || typeof lu.email !== 'string' || typeof lu.name !== 'string') continue;
        if (lu.role !== 'designer') continue; // 업체(Company) 등 계정이 아닌 객체, 관리자 사칭 차단
        if (typeof lu.passwordHash !== 'string' || lu.passwordHash.length === 0) continue;
        const email = lu.email.trim().toLowerCase();
        if (!EMAIL_RE.test(email)) continue;
        if (users.some((u) => u.email.toLowerCase() === email)) continue;

        users.push({
          id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          email,
          name: lu.name.trim().slice(0, 100),
          studioName: typeof lu.studioName === 'string' ? lu.studioName.trim().slice(0, 100) : undefined,
          role: 'designer',
          status: 'active',
          createdAt: typeof lu.createdAt === 'string' ? lu.createdAt : new Date().toISOString(),
          passwordHash: hashPassword(lu.passwordHash),
        });
        updated = true;
      }

      if (updated) {
        await saveServerUsers(users);
      }

      // 공개 응답에는 개인정보를 돌려주지 않는다.
      return NextResponse.json({ success: true, users: [] });
    }

    return NextResponse.json({ success: false, error: '잘못된 요청입니다.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
