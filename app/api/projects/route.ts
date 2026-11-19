import { NextRequest, NextResponse } from 'next/server';
import { getServerProjects, getServerProjectById, saveServerProject } from '@/lib/server/storage';
import { requireSession, getSession } from '@/lib/server/security';
import { mergeClientChanges } from '@/lib/server/client-merge';
import { Project } from '@/types';

export const dynamic = 'force-dynamic';

/** 프로젝트 전체 목록은 로그인한 디자이너/관리자만 */
export async function GET(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get('companyId');

    const projects = await getServerProjects();
    if (companyId) {
      return NextResponse.json({
        success: true,
        projects: projects.filter((p) => p.companyId === companyId),
      });
    }

    return NextResponse.json({ success: true, projects });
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
        if (!currentMap.has(lp.id)) {
          await saveServerProject(lp);
        } else {
          const existing = currentMap.get(lp.id)!;
          // If local project is customized, always save
          const isCustomized =
            lp.title !== existing.title ||
            lp.companyName !== existing.companyName ||
            (lp.concepts?.length || 0) !== (existing.concepts?.length || 0) ||
            JSON.stringify(lp.concepts) !== JSON.stringify(existing.concepts);

          const localTime = new Date(lp.updatedAt || lp.createdAt || 0).getTime();
          const serverTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();

          if (isCustomized || localTime >= serverTime) {
            await saveServerProject(lp);
          }
        }
      }

      const merged = await getServerProjects();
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

    const saved = await saveServerProject(project);
    return NextResponse.json({ success: true, project: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
