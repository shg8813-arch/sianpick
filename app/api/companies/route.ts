import { NextRequest, NextResponse } from 'next/server';
import { getServerCompanies, saveServerCompanies } from '@/lib/server/storage';
import { requireSession } from '@/lib/server/security';
import { canAccessCompany } from '@/lib/server/access';
import { Company } from '@/types';

export const dynamic = 'force-dynamic';

const isValid = (c: any): c is Company => !!c && typeof c.id === 'string' && typeof c.name === 'string' && c.name.trim() !== '';

export async function GET(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const companies = (await getServerCompanies()).filter((c) => canAccessCompany(guard, c));
    return NextResponse.json({ success: true, companies });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const body = await req.json();
    const all = await getServerCompanies();

    // 내 업체 목록 전체 교체: 다른 계정 소유 업체는 건드리지 않는다
    if (body.action === 'save_all') {
      const incoming: Company[] = (Array.isArray(body.companies) ? body.companies : []).filter(isValid);
      const foreignIds = new Set(all.filter((c) => !canAccessCompany(guard, c)).map((c) => c.id));
      const mine = incoming.filter((c) => !foreignIds.has(c.id)).map((c) => ({ ...c, ownerId: guard.uid }));
      const others = all.filter((c) => !canAccessCompany(guard, c));
      await saveServerCompanies([...mine, ...others]);
      return NextResponse.json({ success: true, companies: mine });
    }

    if (body.action === 'sync') {
      const incoming: Company[] = (Array.isArray(body.companies) ? body.companies : []).filter(isValid);
      const next = [...all];
      for (const lc of incoming) {
        if (next.some((c) => c.id === lc.id)) continue; // 기존 id 는 소유자와 무관하게 덮어쓰지 않음
        if (next.some((c) => c.ownerId === guard.uid && c.name === lc.name)) continue;
        next.push({ ...lc, ownerId: guard.uid });
      }
      await saveServerCompanies(next);
      return NextResponse.json({ success: true, companies: next.filter((c) => canAccessCompany(guard, c)) });
    }

    const company: Company = body.company || body;
    if (!isValid(company)) {
      return NextResponse.json({ success: false, error: '유효한 업체 정보가 필요합니다.' }, { status: 400 });
    }
    const idx = all.findIndex((c) => c.id === company.id);
    if (idx >= 0) {
      if (!canAccessCompany(guard, all[idx])) {
        return NextResponse.json({ success: false, error: '이 업체에 대한 권한이 없습니다.' }, { status: 403 });
      }
      all[idx] = { ...company, ownerId: all[idx].ownerId };
    } else {
      all.push({ ...company, ownerId: guard.uid });
    }
    await saveServerCompanies(all);
    return NextResponse.json({ success: true, company });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: '삭제할 업체 ID가 필요합니다.' }, { status: 400 });
    }

    const all = await getServerCompanies();
    const target = all.find((c) => c.id === id);
    if (target && !canAccessCompany(guard, target)) {
      return NextResponse.json({ success: false, error: '이 업체에 대한 권한이 없습니다.' }, { status: 403 });
    }
    const remaining = all.filter((c) => c.id !== id);
    await saveServerCompanies(remaining);

    return NextResponse.json({ success: true, companies: remaining.filter((c) => canAccessCompany(guard, c)) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
