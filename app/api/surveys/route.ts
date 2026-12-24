import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getNameClaims, getServerSurveysFor, saveServerSurvey } from '@/lib/server/storage';
import { lowStock } from '@/lib/server/naming-names';
import { requireSession } from '@/lib/server/security';
import { NamingSurvey } from '@/types';

export const dynamic = 'force-dynamic';

/** 내가 만든 설문지 목록 */
export async function GET(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const [surveys, claims] = await Promise.all([getServerSurveysFor(guard.uid), getNameClaims()]);
    return NextResponse.json({ success: true, surveys, lowNames: lowStock(claims.map((c) => c.name)) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const body = await req.json();
    const clientName = typeof body.clientName === 'string' ? body.clientName.trim().slice(0, 60) : '';
    if (!clientName) {
      return NextResponse.json({ success: false, error: '고객 이름을 적어 주세요.' }, { status: 400 });
    }
    const survey: NamingSurvey = {
      token: crypto.randomBytes(16).toString('hex'),
      ownerId: guard.uid,
      clientName,
      createdAt: new Date().toISOString(),
    };
    await saveServerSurvey(survey);
    return NextResponse.json({ success: true, survey });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
