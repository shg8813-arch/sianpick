import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/security';
import { uploadsAvailable, externalizeDataUrls } from '@/lib/server/uploads';
import {
  getServerProjects,
  saveServerProject,
  getServerUsers,
  getServerStudioProfileFor,
  saveServerStudioProfileFor,
} from '@/lib/server/storage';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** 기존에 JSON 안에 들어 있는 base64 이미지를 Storage 로 일괄 이전한다 (관리자 전용, 재실행 안전). */
export async function POST(req: NextRequest) {
  const guard = requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  if (!uploadsAvailable()) {
    return NextResponse.json({ success: false, error: '이미지 저장소(Supabase)가 설정되지 않았습니다.' }, { status: 501 });
  }
  try {
    let projectsUpdated = 0;
    let imagesMoved = 0;
    for (const p of await getServerProjects()) {
      const { replaced } = await externalizeDataUrls(p);
      if (replaced > 0) {
        await saveServerProject(p); // 저장 과정에서 외부화됨
        projectsUpdated++;
        imagesMoved += replaced;
      }
    }
    let studiosUpdated = 0;
    for (const u of await getServerUsers()) {
      const profile = await getServerStudioProfileFor(u.id);
      if (!profile) continue;
      const { replaced } = await externalizeDataUrls(profile);
      if (replaced > 0) {
        await saveServerStudioProfileFor(u.id, profile);
        studiosUpdated++;
        imagesMoved += replaced;
      }
    }
    return NextResponse.json({ success: true, projectsUpdated, studiosUpdated, imagesMoved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
