import { keepPrivateFields } from '@/lib/server/private-fields';
import { NextRequest, NextResponse } from 'next/server';
import {
  getServerProjects,
  getServerProjectById,
  saveServerProject,
  getServerProjectsAndDeleted,
  isServerProjectDeleted,
} from '@/lib/server/storage';
import { requireSession, getSession } from '@/lib/server/security';
import { canAccessProject, canAccess } from '@/lib/server/access';
import { mergeClientChanges } from '@/lib/server/client-merge';
import { Project } from '@/types';

export const dynamic = 'force-dynamic';

/** 다른 프로젝트가 이미 쓰는 공유 토큰인지 (토큰 탈취/충돌 방지) */
function isTokenTaken(all: Project[], token: string | undefined, selfId: string): boolean {
  return !!token && all.some((p) => p.id !== selfId && p.shareToken === token);
}

/** 프로젝트 전체 목록은 로그인한 디자이너/관리자만 */
export async function GET(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get('companyId');

    const { projects: all, deleted } = await getServerProjectsAndDeleted();
    const projects = all.filter((p) => canAccessProject(guard, p));
    if (companyId) {
      return NextResponse.json({
        success: true,
        projects: projects.filter((p) => p.companyId === companyId),
      });
    }

    // 지워진 프로젝트 id: 다른 기기의 브라우저에 남은 옛 사본을 지우는 데 쓴다
    // (예전 기록은 소유자 정보가 없어 id 만 알려 준다)
    const deletedIds = deleted
      .filter((m) => !m.ownerId || canAccess(guard, m.ownerId))
      .map((m) => m.id);

    return NextResponse.json({ success: true, projects, deletedIds });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const session = getSession(req);

    // Batch sync from client localStorage
    if (body.action === 'sync') {
      const localProjects: Project[] = Array.isArray(body.projects) ? body.projects : [];

      // 비로그인(고객): 공유 토큰이 일치하는 기존 프로젝트의 허용된 필드만 반영
      if (!session) {
        for (const lp of localProjects) {
          if (!lp || !lp.id) continue;
          const existing = await getServerProjectById(lp.id);
          if (!existing || !lp.shareToken || existing.shareToken !== lp.shareToken) continue;
          await saveServerProject(mergeClientChanges(existing, lp));
        }
        return NextResponse.json({ success: true, projects: [] });
      }

      const currentProjects = await getServerProjects();
      const currentMap = new Map(currentProjects.map((p) => [p.id, p]));

      for (const lp of localProjects) {
        if (!lp || !lp.id) continue;
        const existing = currentMap.get(lp.id);
        if (!existing) {
          // 이미 지운 프로젝트를 다른 기기의 옛 사본이 되살리지 않게 한다
          if (await isServerProjectDeleted(lp.id)) continue;
          // 새 프로젝트: 소유자는 항상 로그인한 계정, 공유 토큰은 전역 고유해야 함
          if (isTokenTaken(currentProjects, lp.shareToken, lp.id)) continue;
          await saveServerProject({ ...lp, ownerId: session.uid });
        } else {
          if (!canAccessProject(session, existing)) continue; // 타인 소유 프로젝트는 무시
          if (isTokenTaken(currentProjects, lp.shareToken, lp.id)) continue;
          // If local project is customized, always save
          const isCustomized =
            lp.title !== existing.title ||
            lp.companyName !== existing.companyName ||
            (lp.concepts?.length || 0) !== (existing.concepts?.length || 0) ||
            JSON.stringify(lp.concepts) !== JSON.stringify(existing.concepts);

          const localTime = new Date(lp.updatedAt || lp.createdAt || 0).getTime();
          const serverTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();

          if (isCustomized || localTime >= serverTime) {
            await saveServerProject({ ...keepPrivateFields(existing, lp), ownerId: existing.ownerId });
          }
        }
      }

      const merged = (await getServerProjects()).filter((p) => canAccessProject(session, p));
      return NextResponse.json({ success: true, projects: merged });
    }

    // Single project create or update
    const project: Project = body.project || body;
    if (!project || !project.id) {
      return NextResponse.json({ success: false, error: '유효한 프로젝트 데이터가 필요합니다.' }, { status: 400 });
    }

    if (!session) {
      const existing = await getServerProjectById(project.id);
      if (!existing || !project.shareToken || existing.shareToken !== project.shareToken) {
        return NextResponse.json({ success: false, error: '권한이 없습니다. 로그인이 필요합니다.' }, { status: 401 });
      }
      const saved = await saveServerProject(mergeClientChanges(existing, project));
      return NextResponse.json({ success: true, project: saved });
    }

    const all = await getServerProjects();
    const existing = all.find((p) => p.id === project.id);
    if (existing && !canAccessProject(session, existing)) {
      return NextResponse.json({ success: false, error: '이 프로젝트에 대한 권한이 없습니다.' }, { status: 403 });
    }
    if (!existing && (await isServerProjectDeleted(project.id))) {
      return NextResponse.json({ success: false, deleted: true, error: '이미 삭제된 프로젝트입니다.' }, { status: 410 });
    }
    if (isTokenTaken(all, project.shareToken, project.id)) {
      return NextResponse.json({ success: false, error: '이미 사용 중인 공유 토큰입니다.' }, { status: 409 });
    }
    const saved = await saveServerProject({ ...keepPrivateFields(existing, project), ownerId: existing ? existing.ownerId : session.uid });
    return NextResponse.json({ success: true, project: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
