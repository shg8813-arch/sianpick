import { NextRequest, NextResponse } from 'next/server';
import {
  getServerStudioProfileFor,
  saveServerStudioProfileFor,
  getServerProjectByShareToken,
} from '@/lib/server/storage';
import { requireSession, getSession } from '@/lib/server/security';
import { StudioProfile } from '@/types';

export const dynamic = 'force-dynamic';

/**
 * 스튜디오 프로필 조회
 * - ?token=<공유토큰>: 고객 화면용. 해당 프로젝트 소유 스튜디오의 프로필 (공개 브랜딩 정보)
 * - 로그인 세션: 본인 스튜디오 프로필
 */
export async function GET(req: NextRequest) {
  try {
    const token = new URL(req.url).searchParams.get('token');
    let ownerId: string | null = null;

    if (token) {
      const project = await getServerProjectByShareToken(token);
      ownerId = project?.ownerId || null;
    } else {
      ownerId = getSession(req)?.uid || null;
      if (!ownerId) {
        return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
      }
    }

    const profile = ownerId ? await getServerStudioProfileFor(ownerId) : null;
    if (!profile) {
      return NextResponse.json({ success: false, error: '스튜디오 프로필이 없습니다.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, profile });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

const FIELDS: (keyof StudioProfile)[] = [
  'studioName', 'logoUrl', 'logoHeight', 'representative', 'registrationNumber',
  'contact', 'email', 'address', 'bankAccount',
];

export async function POST(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const body = await req.json();
    const current = (await getServerStudioProfileFor(guard.uid)) || ({} as Partial<StudioProfile>);
    const next: any = { ...current };
    for (const k of FIELDS) if (body[k] !== undefined) next[k] = body[k];
    if (!next.studioName || typeof next.studioName !== 'string') {
      return NextResponse.json({ success: false, error: '스튜디오명이 필요합니다.' }, { status: 400 });
    }
    next.updatedAt = new Date().toISOString();

    const saved = await saveServerStudioProfileFor(guard.uid, next as StudioProfile);
    return NextResponse.json({ success: true, profile: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
