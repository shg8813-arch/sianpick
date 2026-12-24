import { NextRequest, NextResponse } from 'next/server';
import { getServerStudioProfileFor, getServerSurvey, saveServerSurvey } from '@/lib/server/storage';
import { cleanAnswers, firstMissing } from '@/lib/survey/naming-questions';

export const dynamic = 'force-dynamic';

type Ctx = { params: { token: string } };
const MAX_BODY = 200_000;
const notFound = () =>
  NextResponse.json({ success: false, error: '없거나 지워진 설문지입니다.' }, { status: 404 });

/** 고객 화면용 (로그인 없음): 설문과 스튜디오 이름·로고만 보낸다 */
export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const survey = await getServerSurvey(params.token);
    if (!survey) return notFound();
    const studio = await getServerStudioProfileFor(survey.ownerId);
    const { ownerId, ...publicSurvey } = survey;
    return NextResponse.json({
      success: true,
      survey: publicSurvey,
      studio: studio && { studioName: studio.studioName, logoUrl: studio.logoUrl, logoHeight: studio.logoHeight },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/** 고객이 바꿀 수 있는 것은 답변뿐이다. 다시 보내면 마지막 답변으로 바뀐다 */
export async function PUT(req: NextRequest, { params }: Ctx) {
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) {
      return NextResponse.json({ success: false, error: '답변이 너무 깁니다.' }, { status: 413 });
    }
    let body: any;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ success: false, error: '답변을 읽지 못했습니다.' }, { status: 400 });
    }
    const survey = await getServerSurvey(params.token);
    if (!survey) return notFound();
    const answers = cleanAnswers(body?.answers);
    const missing = firstMissing(answers);
    if (missing >= 0) {
      return NextResponse.json({ success: false, error: '아직 답하지 않은 질문이 있어요.', missing }, { status: 400 });
    }
    await saveServerSurvey({ ...survey, answers, submittedAt: new Date().toISOString() });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
