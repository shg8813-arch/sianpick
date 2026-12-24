import React from 'react';
import type { SurveyAnswers } from '@/types';
import { buildNamingGuide } from '@/lib/survey/naming-guide';
import { buildNamingInsight } from '@/lib/survey/naming-insight';

const title = 'text-xl font-bold tracking-[-0.02em] text-zinc-900';

function Predictions({ heading, items }: { heading: string; items: { text: string; because: string[] }[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className={title}>{heading}</h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((x) => {
          const [lead, ...rest] = x.text.split('. ');
          return (
            <li key={x.text} className="px-5 py-4 rounded-2xl bg-[#F5F6F8]">
              <p className="text-base font-semibold leading-relaxed text-zinc-900">{lead}</p>
              <p className="text-base leading-relaxed text-zinc-700">{rest.join('. ')}</p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-500">고른 답변: {x.because.join(', ')}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 고객이 설문 뒤에 보는 예측과 이름 방향 안내. names 자리에 AI 추천 이름이 들어간다. 대시보드에서도 같은 내용을 보여준다 */
export function NamingGuideView({ answers, names }: { answers: SurveyAnswers; names?: React.ReactNode }) {
  const { direction, examples, notes } = buildNamingGuide(answers);
  const { pursuits, guests } = buildNamingInsight(answers);

  return (
    <div className="space-y-12 [word-break:keep-all] [text-wrap:pretty]">
      <Predictions heading="이런 브랜드를 바라시는 것 같아요" items={pursuits} />
      <Predictions heading="이런 분들이 찾아올 것 같아요" items={guests} />
      {names}

      <section>
        <h2 className={title}>이런 방향으로 지어요</h2>
        <dl className="mt-4 px-5 py-2 rounded-2xl bg-[#F5F6F8] divide-y divide-zinc-200/80">
          {direction.map((d) => (
            <div key={d.label} className="py-4 grid sm:grid-cols-[7rem_1fr] gap-1 sm:gap-4">
              <dt className="text-sm text-zinc-500 leading-6">{d.label}</dt>
              <dd className="space-y-1 text-base leading-relaxed text-zinc-900 whitespace-pre-wrap [overflow-wrap:anywhere]">
                {d.lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {examples.length > 0 && (
        <section>
          <h2 className={title}>비슷한 방향의 이름들</h2>
          <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
            이해를 돕는 예시예요. 이미 쓰이는 이름이라 실제 후보에는 들어가지 않아요.
          </p>
          <ul className="mt-5 grid sm:grid-cols-2 gap-x-8 gap-y-6">
            {examples.map((e) => (
              <li key={e.name}>
                <p className="text-2xl font-bold tracking-[-0.03em] text-zinc-900">{e.name}</p>
                <p className="mt-1 text-sm text-zinc-600 leading-relaxed">{e.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {notes.length > 0 && (
        <section>
          <h2 className={title}>미리 알아 두면 좋아요</h2>
          <ul className="mt-4 space-y-2">
            {notes.map((n) => (
              <li key={n} className="px-5 py-4 rounded-2xl bg-[#F5F6F8] text-[15px] leading-relaxed text-zinc-700">{n}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
