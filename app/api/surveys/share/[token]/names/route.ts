import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getAllServerSurveyNames,
  getServerSurvey,
  getServerSurveyNames,
  saveServerSurveyNames,
} from '@/lib/server/storage';
import { NamingAiOffError, askForNames, namingAiKey, pickNames } from '@/lib/server/naming-ai';
import type { SurveyNames } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

type Ctx = { params: { token: string } };

// 링크만 있으면 누구나 부를 수 있으므로 AI 호출 횟수를 묶어 둔다
const PER_SURVEY = 3;
const PER_DAY = 30;
const DAY = 24 * 60 * 60 * 1000;
/** 이 시간이 지나도 '짓는 중'이면 중간에 끊긴 것으로 보고 다시 시도할 수 있게 한다 */
const STUCK = 130_000;

const reply = (status: SurveyNames['status'], doc?: SurveyNames | null, extra = {}) =>
  NextResponse.json({
    success: true,
    status,
    names: status === 'ready' ? (doc?.names || []).map(({ name, meaning, reason }) => ({ name, meaning, reason })) : [],
    ...extra,
  });

/** 보낸 답변으로 이름을 짓는다. 이미 지었으면 저장된 이름을 그대로 돌려준다 */
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const survey = await getServerSurvey(params.token);
    if (!survey?.answers || !survey.submittedAt) {
      return NextResponse.json({ success: false, error: '답변이 아직 없습니다.' }, { status: 404 });
    }
    const answers = survey.answers;
    const answersHash = createHash('sha256').update(JSON.stringify(answers)).digest('hex');
    const saved = await getServerSurveyNames(params.token);
    const now = Date.now();
    const calls = saved?.calls || [];

    if (saved?.status === 'ready' && saved.answersHash === answersHash) return reply('ready', saved);
    if (saved?.status === 'making' && now - Date.parse(calls[calls.length - 1]) < STUCK) return reply('making');

    const key = namingAiKey(req.headers);
    if (!key) return reply('off');

    const all = await getAllServerSurveyNames();
    const today = all.flatMap((n) => n.calls).filter((t) => now - Date.parse(t) < DAY).length;
    if (calls.length >= PER_SURVEY || today >= PER_DAY) {
      // 답변을 여러 번 고쳤다면 마지막으로 지은 이름을 보여준다
      return saved?.names.length ? reply('ready', saved, { older: true }) : reply('off');
    }

    const doc: SurveyNames = {
      token: survey.token,
      ownerId: survey.ownerId,
      status: 'making',
      names: saved?.names || [],
      answersHash: saved?.answersHash || '',
      calls: [...calls, new Date(now).toISOString()],
      proposed: saved?.proposed || [],
    };
    await saveServerSurveyNames(doc);

    try {
      const raw = await askForNames(key, answers);
      // 짓는 동안 다른 고객에게 나간 이름까지 비교하도록 다시 읽는다
      const used = (await getAllServerSurveyNames()).filter((n) => n.token !== survey.token).flatMap((n) => n.proposed);
      const names = pickNames(raw, used, answers);
      if (!names.length) throw new Error('쓸 수 있는 이름이 없습니다.');
      const ready: SurveyNames = {
        ...doc,
        status: 'ready',
        names,
        answersHash,
        proposed: Array.from(new Set([...doc.proposed, ...names.map((n) => n.core)])),
      };
      // 짓는 동안 설문이 지워졌으면 이름만 남긴다
      const alive = await getServerSurvey(params.token);
      await saveServerSurveyNames(alive ? ready : { ...ready, names: [], answersHash: '' });
      return reply('ready', ready);
    } catch (e: any) {
      const off = e instanceof NamingAiOffError;
      console.error('[naming-ai]', e?.message);
      // 연결·결제 문제로 막힌 호출은 비용이 없으므로 횟수에서 뺀다
      await saveServerSurveyNames({ ...doc, status: off ? 'off' : 'failed', calls: off ? calls : doc.calls });
      return reply(off ? 'off' : 'failed');
    }
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
