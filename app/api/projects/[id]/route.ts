import { keepPrivateFields } from '@/lib/server/private-fields';
import { NextRequest, NextResponse } from 'next/server';
import { getServerProjectById, saveServerProject, deleteServerProject } from '@/lib/server/storage';
import { requireSession } from '@/lib/server/security';
import { canAccessProject } from '@/lib/server/access';
import { getServerProjects } from '@/lib/server/storage';
import { Project } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const project = await getServerProjectById(params.id);
    // 타인 소유 프로젝트는 존재 여부도 알려주지 않는다
    if (!project || !canAccessProject(guard, project)) {
      return NextResponse.json({ success: false, error: '프로젝트를 찾을 수 없습니다.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, project });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const existing = await getServerProjectById(params.id);
    if (!existing || !canAccessProject(guard, existing)) {
      return NextResponse.json({ success: false, error: '프로젝트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const updates = await req.json();
    if (updates.shareToken && updates.shareToken !== existing.shareToken) {
      const all = await getServerProjects();
      if (all.some((p) => p.id !== existing.id && p.shareToken === updates.shareToken)) {
        return NextResponse.json({ success: false, error: '이미 사용 중인 공유 토큰입니다.' }, { status: 409 });
      }
    }
    const updated: Project = {
      ...existing,
      ...keepPrivateFields(existing, { ...existing, ...updates }),
      id: existing.id, // prevent ID overwrite
      ownerId: existing.ownerId, // prevent ownership transfer
      updatedAt: new Date().toISOString(),
    };

    const saved = await saveServerProject(updated);
    return NextResponse.json({ success: true, project: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const target = await getServerProjectById(params.id);
    if (target && !canAccessProject(guard, target)) {
      return NextResponse.json({ success: false, error: '이 프로젝트에 대한 권한이 없습니다.' }, { status: 403 });
    }
    await deleteServerProject(params.id, target?.ownerId);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
