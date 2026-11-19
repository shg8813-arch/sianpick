import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

/**
 * 상태 확인 + Supabase 무료 프로젝트 자동 일시정지 방지용.
 * vercel.json 의 크론이 하루 1회 호출해 DB 에 가벼운 조회를 발생시킨다. (민감 정보는 반환하지 않음)
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json({ ok: true, storage: 'file' });
  }
  try {
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (i, init) => fetch(i, { ...init, cache: 'no-store' }) },
    });
    const { error } = await db.from('kv_documents').select('key').limit(1);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, storage: 'supabase' });
  } catch {
    return NextResponse.json({ ok: false, storage: 'supabase' }, { status: 503 });
  }
}
