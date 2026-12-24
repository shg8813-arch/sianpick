'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Navbar } from '@/components/shared/navbar';
import { NamingGuideView } from '@/components/surveys/naming-guide-view';
import { SuggestedNamesView } from '@/components/surveys/suggested-names';
import type { NamingSurvey, SurveyNames } from '@/types';
import { answerText, answersToText, questionsFor } from '@/lib/survey/naming-questions';
import { formatDateTimeKR } from '@/lib/utils/format';

export default function SurveyAnswersPage({ params }: { params: { token: string } }) {
  const [survey, setSurvey] = useState<NamingSurvey | null>(null);
  const [names, setNames] = useState<SurveyNames | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/surveys/${encodeURIComponent(params.token)}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setSurvey(data.survey);
        setNames(data.names);
      })
      .catch((e) => setError(e?.message || '설문지를 불러오지 못했습니다.'));
  }, [params.token]);

  const copy = async () => {
    if (!survey?.answers) return;
    try {
      await navigator.clipboard.writeText(answersToText(survey.clientName, survey.answers));
      toast.success('답변을 글로 복사했습니다.');
    } catch {
      toast.error('답변을 복사하지 못했습니다.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFA]">
      <Navbar />
      <main className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
        <Link
          href="/dashboard?tab=surveys"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-4 h-4" />
          설문지 목록
        </Link>

        {!survey ? (
          <p className="py-20 text-center text-sm text-zinc-500">{error || '불러오는 중...'}</p>
        ) : (
          <div className="bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-zinc-900 tracking-tight">{survey.clientName}</h1>
                <p className="text-sm text-zinc-500 mt-1">
                  {survey.submittedAt ? `${formatDateTimeKR(survey.submittedAt)} 답변 도착` : '아직 답변이 오지 않았습니다.'}
                </p>
              </div>
              {survey.answers && (
                <button
                  type="button"
                  onClick={copy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  글로 복사
                </button>
              )}
            </div>

            {names?.status === 'off' && (
              <p className="mt-6 px-4 py-3 bg-zinc-50 text-sm text-zinc-600 leading-relaxed [word-break:keep-all]">
                AI 추천 이름을 짓지 못했습니다. Vercel의 AI Gateway 크레딧을 확인해 주세요. 고객 화면에는 이름 부분만 보이지 않습니다.
              </p>
            )}

            {survey.answers && (
              <details className="mt-6 bg-zinc-50">
                <summary className="px-4 py-3 text-sm font-semibold text-zinc-700 cursor-pointer hover:text-zinc-900">
                  고객이 본 예측과 이름 방향
                </summary>
                <div className="bg-white border border-zinc-100 p-5 sm:p-6">
                  <NamingGuideView
                    answers={survey.answers}
                    names={names?.names.length ? <SuggestedNamesView names={names.names} /> : undefined}
                  />
                </div>
              </details>
            )}

            {survey.answers && (
              <dl className="mt-6 border-t border-zinc-200">
                {questionsFor(survey.answers).map((q) => {
                  const text = answerText(survey.answers![q.id]);
                  return (
                    <div key={q.id} className="py-4 border-b border-zinc-100 grid sm:grid-cols-[9rem_1fr] gap-1 sm:gap-4">
                      <dt className="text-sm text-zinc-500 leading-6">{q.label}</dt>
                      <dd className={`text-base leading-relaxed whitespace-pre-wrap [word-break:keep-all] [overflow-wrap:anywhere] ${text ? 'text-zinc-900' : 'text-zinc-400'}`}>
                        {text || '답변 없음'}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
