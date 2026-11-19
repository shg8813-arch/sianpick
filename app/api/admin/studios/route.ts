import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/security';
import { getServerUsers, saveServerUsers, getServerProjects, logServerError } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const guard = requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const [users, projects] = await Promise.all([
      getServerUsers(),
      getServerProjects(),
    ]);

    // Compute project counts for each studio
    const studioList = users.map((u) => {
      const userProjects = projects.filter(
        (p) =>
          p.ownerId === u.id ||
          (p.companyName && u.studioName && p.companyName.toLowerCase().includes(u.studioName.toLowerCase())) ||
          (u.email && u.email.includes('knit') && p.shareToken === 'share-2vsh74rp')
      );

      return {
        id: u.id,
        email: u.email,
        name: u.name,
        studioName: u.studioName || `${u.name} 스튜디오`,
        role: u.role,
        status: u.status || 'active',
        createdAt: u.createdAt,
        projectCount: userProjects.length,
      };
    });

    return NextResponse.json({ success: true, studios: studioList });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const guard = requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const body = await req.json();
    const { id, status, role, studioName, name } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: '스튜디오 ID가 필요합니다.' }, { status: 400 });
    }

    const users = await getServerUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: '해당 스튜디오 계정을 찾을 수 없습니다.' }, { status: 404 });
    }

    if (status !== undefined && status !== 'active' && status !== 'suspended') {
      return NextResponse.json({ success: false, error: '잘못된 상태 값입니다.' }, { status: 400 });
    }
    if (role !== undefined && role !== 'designer' && role !== 'client' && role !== 'admin') {
      return NextResponse.json({ success: false, error: '잘못된 권한 값입니다.' }, { status: 400 });
    }

    // 마지막 관리자를 정지하거나 강등해 관리자 영역이 잠기는 사고 방지
    const isAdminTarget = users[idx].role === 'admin';
    const remainingActiveAdmins = users.filter(
      (u) => u.role === 'admin' && u.status !== 'suspended' && u.id !== id
    ).length;
    if (isAdminTarget && remainingActiveAdmins === 0 && (status === 'suspended' || (role && role !== 'admin'))) {
      return NextResponse.json(
        { success: false, error: '마지막 활성 관리자 계정은 정지하거나 권한을 낮출 수 없습니다.' },
        { status: 403 }
      );
    }

    if (status) users[idx].status = status;
    if (role) users[idx].role = role;
    if (typeof studioName === 'string' && studioName.trim()) users[idx].studioName = studioName.trim();
    if (typeof name === 'string' && name.trim()) users[idx].name = name.trim();

    await saveServerUsers(users);

    await logServerError({
      type: 'system',
      severity: 'info',
      message: `관리자 계정 수정: ${users[idx].email} (상태: ${users[idx].status})`,
      source: '/api/admin/studios',
    });

    const { passwordHash, ...safeStudio } = users[idx];
    return NextResponse.json({ success: true, studio: safeStudio });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const guard = requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: '삭제할 스튜디오 ID가 필요합니다.' }, { status: 400 });
    }

    const users = await getServerUsers();
    const target = users.find((u) => u.id === id);
    if (target?.role === 'admin') {
      return NextResponse.json({ success: false, error: '최고 관리자 계정은 삭제할 수 없습니다.' }, { status: 403 });
    }

    const filtered = users.filter((u) => u.id !== id);
    await saveServerUsers(filtered);

    await logServerError({
      type: 'system',
      severity: 'warning',
      message: `스튜디오 계정 영구 삭제: ${target?.email || id}`,
      source: '/api/admin/studios',
    });

    return NextResponse.json({ success: true, message: '스튜디오 계정이 삭제되었습니다.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
