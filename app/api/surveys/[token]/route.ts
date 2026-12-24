import { NextRequest, NextResponse } from 'next/server';
import { deleteServerSurvey, getServerSurvey, getServerSurveyNames } from '@/lib/server/storage';
import { requireSession } from '@/lib/server/security';
import { canAccess } from '@/lib/server/access';

export const dynamic = 'force-dynamic';

type Ctx = { params: { token: string } };
const notFound = () =>
  NextResponse.json({ success: false, error: '설문지를 찾을 수 없습니다.' }, { status: 404 });

export async function GET(req: NextRequest, { params }: Ctx) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const survey = await getServerSurvey(params.token);
    if (!survey || !canAccess(guard, survey.ownerId)) return notFound();
    return NextResponse.json({ success: true, survey, names: await getServerSurveyNames(params.token) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;
  try {
    const survey = await getServerSurvey(params.token);
    if (!survey || !canAccess(guard, survey.ownerId)) return notFound();
    await deleteServerSurvey(params.token);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
