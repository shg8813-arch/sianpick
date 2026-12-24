import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  claimName,
  getNameClaims,
  getServerSurvey,
  getServerSurveyNames,
  saveServerSurveyNames,
} from '@/lib/server/storage';
import { pickNames } from '@/lib/server/naming-names';
import type { SurveyNames } from '@/types';

export const dynamic = 'force-dynamic';

type Ctx = { params: { token: string } };

/** 답변을 고칠 때마다 새 이름을 꺼내면 모아 둔 이름이 금방 줄어든다. 이만큼 꺼낸 뒤에는 이미 보여준 이름 안에서 다시 고른다 */
const MAX_SHOWN = 15;

const reply = (doc: SurveyNames) =>
  NextResponse.json({ success: true, names: doc.names.map(({ name, meaning, reason }) => ({ name, meaning, reason })) });

/** 보낸 답변에 맞는 이름을 골라 준다. 이미 골랐으면 저장된 이름을 그대로 돌려준다 */
export async function POST(_req: NextRequest, { params }: Ctx) {
  try {
    const survey = await getServerSurvey(params.token);
    if (!survey?.answers || !survey.submittedAt) {
      return NextResponse.json({ success: false, error: '답변이 아직 없습니다.' }, { status: 404 });
    }
    const answersHash = createHash('sha256').update(JSON.stringify(survey.answers)).digest('hex');
    const saved = await getServerSurveyNames(params.token);
    if (saved?.names.length && saved.answersHash === answersHash) return reply(saved);

    const claims = await getNameClaims();
    const mine = claims.filter((c) => c.token === survey.token).map((c) => c.name);
    const used = claims.filter((c) => c.token !== survey.token).map((c) => c.name);
    const only = mine.length >= MAX_SHOWN ? mine : undefined;

    // 고른 이름을 찜한다. 그 사이 다른 고객이 먼저 가져간 이름이 있으면 빼고 다시 고른다
    let names = pickNames(survey.answers, survey.token, used, only);
    for (;;) {
      const taken: string[] = [];
      for (const { core } of names) {
        if (mine.includes(core)) continue;
        if (await claimName({ name: core, token: survey.token })) mine.push(core);
        else taken.push(core);
      }
      if (!taken.length) break;
      used.push(...taken);
      names = pickNames(survey.answers, survey.token, used, only);
    }
    const doc: SurveyNames = { token: survey.token, ownerId: survey.ownerId, names, answersHash };
    await saveServerSurveyNames(doc);
    return reply(doc);
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
