'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { toast } from 'sonner';
import type { NamingSurvey, StudioProfile, SurveyAnswer, SurveyAnswers } from '@/types';
import { NameTagBuddy } from '@/components/surveys/name-tag-buddy';
import { NamingGuideView } from '@/components/surveys/naming-guide-view';
import { ClientSuggestedNames } from '@/components/surveys/suggested-names';
import {
  MAX_TEXT_LENGTH,
  QUESTION_COUNT,
  answerText,
  cleanAnswers,
  firstMissing,
  isAnswered,
  questionsFor,
  scaleValues,
} from '@/lib/survey/naming-questions';

const TOTAL = QUESTION_COUNT;
/** 0 = 시작, 1~TOTAL = 질문, TOTAL+1 = 확인 */
const REVIEW = TOTAL + 1;

type PublicSurvey = Omit<NamingSurvey, 'ownerId'>;
type Studio = Pick<StudioProfile, 'studioName' | 'logoUrl' | 'logoHeight'>;

const draftKey = (token: string) => `sianpick_survey_${token}`;

function readDraft(token: string): SurveyAnswers | null {
  try {
    return JSON.parse(localStorage.getItem(draftKey(token)) || 'null');
  } catch {
    return null;
  }
}

function stepFromUrl(): number {
  const n = Number(new URLSearchParams(window.location.search).get('q'));
  return Number.isInteger(n) && n >= 0 && n <= REVIEW ? n : 0;
}

const primaryBtn =
  'w-full h-14 rounded-2xl bg-[#2F6BFF] hover:bg-[#1F5AEB] text-white text-[17px] font-bold transition active:scale-[0.98] disabled:bg-zinc-100 disabled:text-zinc-500 disabled:active:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F6BFF]';

/** 업종은 그림이 있으면 훨씬 빨리 찾는다. 다른 질문에는 넣지 않는다 */
const INDUSTRY_EMOJI: Record<string, string> = {
  '카페·베이커리': '☕️', '음식점·주점': '🍲', '뷰티·미용': '💇', '패션·잡화': '👕', '리빙·소품': '🪴', '식품·농산물': '🍎',
  '숙박·여행': '🏡', '병원·운동': '💪', '교육·학원': '✏️', '웨딩·사진·행사': '📷', '앱·IT 서비스': '📱', '전문 서비스': '💼',
};

/** 가운데로 갈수록 작아지는 동그라미. 양쪽 끝일수록 그 느낌이 세다 */
const DOT = ['h-9 w-9', 'h-7 w-7', 'h-5 w-5', 'h-7 w-7', 'h-9 w-9'];

export function NamingSurveyForm({ token }: { token: string }) {
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [studio, setStudio] = useState<Studio | null>(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  /** 확인 화면에서 한 문항만 고치러 온 경우 */
  const [editing, setEditing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/surveys/share/${encodeURIComponent(token)}`, { cache: 'no-store' });
        const data = await res.json();
        if (!alive) return;
        if (!res.ok) {
          setError(res.status === 404 ? '없거나 지워진 설문지예요. 링크를 보낸 디자이너에게 확인해 주세요.' : '설문지를 불러오지 못했어요. 잠시 후 새로고침해 주세요.');
          return;
        }
        const draft = readDraft(token);
        const initial: SurveyAnswers = draft || data.survey.answers || {};
        setSurvey(data.survey);
        setStudio(data.studio);
        setAnswers(initial);
        // 답을 건너뛴 채 주소로 뒤쪽 질문에 들어오면 처음 빈 필수 질문까지만 보낸다
        const missing = firstMissing(initial);
        setStep(missing >= 0 ? Math.min(stepFromUrl(), missing + 1) : stepFromUrl());
        setDone(!!data.survey.submittedAt && !draft);
      } catch {
        if (alive) setError('설문지를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  // 휴대폰의 뒤로 가기를 누르면 앞 질문으로 돌아간다
  useEffect(() => {
    const onPop = () => {
      setEditing(false);
      setStep(stepFromUrl());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((next: number) => {
    window.history.pushState(null, '', next === 0 ? window.location.pathname : `?q=${next}`);
    setStep(next);
  }, []);

  // 화면이 바뀌면 맨 위부터, 화면 읽기 프로그램은 새 질문부터 읽는다
  useEffect(() => {
    if (!survey) return;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [step, done, survey]);

  const setAnswer = (id: string, a: SurveyAnswer) => {
    let next: SurveyAnswers = { ...answers, [id]: a };
    // 업종을 바꾸면 새 질문지에 없는 답은 지운다
    if (id === 'industry' && a.choices?.[0] !== answers.industry?.choices?.[0]) {
      next = { ...cleanAnswers(next), industry: a };
    }
    setAnswers(next);
    try {
      localStorage.setItem(draftKey(token), JSON.stringify(next));
    } catch {}
  };

  const submit = async () => {
    setSending(true);
    try {
      const res = await fetch(`/api/surveys/share/${encodeURIComponent(token)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || '답변을 보내지 못했어요. 다시 눌러 주세요.');
        if (typeof data.missing === 'number') go(data.missing + 1);
        return;
      }
      try {
        localStorage.removeItem(draftKey(token));
      } catch {}
      window.history.replaceState(null, '', window.location.pathname);
      setStep(0);
      setDone(true);
    } catch {
      toast.error('답변을 보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    } finally {
      setSending(false);
    }
  };

  if (error || !survey) {
    return (
      <main className="flex-1 flex items-center justify-center p-8 bg-white">
        <p role={error ? 'alert' : 'status'} className="text-sm text-zinc-600 text-center leading-relaxed [word-break:keep-all]">
          {error || '설문지를 불러오고 있어요'}
        </p>
      </main>
    );
  }

  const questions = questionsFor(answers);
  const q = step >= 1 && step <= TOTAL ? questions[step - 1] : null;
  const answer = q ? answers[q.id] || {} : {};
  const logoHeight = studio?.logoHeight || 36;
  const heading = 'text-[26px] sm:text-[30px] font-bold leading-[1.35] tracking-[-0.03em] text-zinc-900 outline-none [word-break:keep-all]';

  return (
    <div className="flex-1 flex flex-col bg-white">
      <header className={`max-w-xl w-full mx-auto px-5 pt-3 pb-2 flex items-center gap-3 min-h-[64px] bg-white ${step > 0 && !done ? 'sticky top-0 z-10' : ''}`}>
        {step > 0 && !done ? (
          <button
            type="button"
            aria-label="이전"
            onClick={() => {
              setEditing(false);
              go(editing ? REVIEW : step - 1);
            }}
            className="-ml-2 h-11 w-11 shrink-0 rounded-full flex items-center justify-center text-zinc-700 hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2F6BFF]"
          >
            <ArrowLeft aria-hidden className="w-6 h-6" />
          </button>
        ) : studio?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={studio.logoUrl} alt={studio.studioName} className="w-auto max-w-[220px] object-contain" style={{ height: logoHeight }} />
        ) : (
          <span className="text-sm font-bold text-zinc-900">{studio?.studioName}</span>
        )}
        {q && !done && (
          <>
            <div role="progressbar" aria-label="진행" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={step} className="flex-1 h-2.5 rounded-full bg-zinc-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#2F6BFF] transition-[width] duration-500" style={{ width: `${(step / TOTAL) * 100}%` }} />
            </div>
            <span className="text-sm text-zinc-500 tabular-nums">{step}/{TOTAL}</span>
          </>
        )}
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-5 pt-6 sm:pt-10 pb-8 [word-break:keep-all] [text-wrap:pretty]">
        {done ? (
          <div className="survey-rise">
            <NameTagBuddy mood="happy" className="w-28 h-28 -ml-2 mb-3" />
            <h1 ref={headingRef} tabIndex={-1} className={heading}>답변을 잘 받았어요</h1>
            <p className="mt-3 mb-10 text-base text-zinc-600 leading-relaxed">
              {survey.clientName}님이 고른 답변을 모아 예측해 봤어요. 디자이너가 답변을 자세히 읽고 이름을 제안하니, 실제와는 조금 다를 수 있어요.
            </p>
            <NamingGuideView answers={answers} names={<ClientSuggestedNames token={token} />} />
            <div className="mt-10 text-base text-zinc-600 leading-relaxed">
              <p>생각했던 방향과 다르다면 답변을 고쳐서 다시 보내 주세요.</p>
              <button
                type="button"
                onClick={() => {
                  setDone(false);
                  go(REVIEW);
                }}
                className="mt-1 py-2 text-sm text-zinc-500 hover:text-zinc-900 underline underline-offset-4"
              >
                내 답변 보기
              </button>
            </div>
          </div>
        ) : q ? (
          <fieldset key={q.id} className="survey-rise">
            <legend className="w-full">
              <NameTagBuddy mood="ask" className="w-14 h-14 -ml-1 mb-3" />
              <h1 ref={headingRef} tabIndex={-1} className={heading}>
                {q.title}
                {!q.required && <span className="ml-2 text-base font-normal tracking-normal text-zinc-500">(선택)</span>}
              </h1>
            </legend>
            {q.hint && <p id="hint" className="mt-2 text-base text-zinc-500 leading-relaxed">{q.hint}</p>}

            {q.scales && (
              <div className="mt-7 space-y-6">
                {q.scales.map((pair) => {
                  const values = scaleValues(pair);
                  const picked = answer.choices || [];
                  return (
                    <div key={pair[0]} role="radiogroup" aria-label={`${pair[0]}, ${pair[1]}`}>
                      <div className="flex justify-between text-base font-medium">
                        <span>{pair[0]}</span>
                        <span>{pair[1]}</span>
                      </div>
                      <div className="relative mt-1 flex justify-between">
                        <span aria-hidden className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-1 rounded-full bg-zinc-100" />
                        {values.map((v, i) => {
                          const checked = picked.includes(v);
                          return (
                            <label
                              key={v}
                              className={`relative h-11 w-11 flex items-center cursor-pointer ${
                                i === 0 ? 'justify-start' : i === values.length - 1 ? 'justify-end' : 'justify-center'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`${q.id}-${pair[0]}`}
                                aria-label={v}
                                checked={checked}
                                onChange={() =>
                                  setAnswer(q.id, { choices: [...picked.filter((x) => !values.includes(x)), v] })
                                }
                                className="peer sr-only"
                              />
                              <span
                                className={`${DOT[i]} rounded-full border-2 transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#2F6BFF] ${
                                  checked ? 'bg-[#2F6BFF] border-[#2F6BFF]' : 'bg-white border-zinc-300 hover:border-[#2F6BFF]'
                                }`}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {q.options && (
              <div className={`mt-7 grid sm:grid-cols-2 gap-2.5 ${q.options.every((o) => !o.note && o.value.length <= 7) ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {q.options.map((o) => {
                  const multi = (q.max || 1) > 1;
                  const picked = answer.choices || [];
                  const checked = picked.includes(o.value);
                  const full = multi && !checked && picked.length >= q.max!;
                  return (
                    <label
                      key={o.value}
                      className={`flex items-center justify-between gap-3 rounded-2xl px-5 py-4 border-2 transition active:scale-[0.98] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#2F6BFF] ${
                        checked
                          ? 'border-[#2F6BFF] bg-[#EEF3FF] cursor-pointer'
                          : full
                          ? 'border-transparent bg-zinc-50 text-zinc-400'
                          : 'border-transparent bg-[#F5F6F8] hover:bg-[#ECEEF2] cursor-pointer'
                      }`}
                    >
                      <input
                        type={multi ? 'checkbox' : 'radio'}
                        name={q.id}
                        className="sr-only"
                        checked={checked}
                        disabled={full}
                        aria-describedby={q.hint ? 'hint' : undefined}
                        onChange={() =>
                          // 하나만 고르는 질문은 보기와 직접 적기 중 하나만 남는다
                          setAnswer(q.id, !multi ? { choices: [o.value] } : {
                            ...answer,
                            choices: checked ? picked.filter((v) => v !== o.value) : [...picked, o.value],
                          })
                        }
                      />
                      {q.id === 'industry' && INDUSTRY_EMOJI[o.value] && (
                        <span aria-hidden className="text-2xl leading-none">{INDUSTRY_EMOJI[o.value]}</span>
                      )}
                      <span className="flex-1">
                        <span className="block text-base font-semibold">{o.value}</span>
                        {o.note && <span className={`block text-sm mt-0.5 ${full ? '' : 'text-zinc-500'}`}>{o.note}</span>}
                      </span>
                      <Check aria-hidden strokeWidth={3} className={`w-6 h-6 p-1 shrink-0 rounded-full bg-[#2F6BFF] text-white transition ${checked ? '' : 'scale-50 opacity-0'}`} />
                    </label>
                  );
                })}
              </div>
            )}

            {q.examples && (
              <div id="examples" className="mt-8">
                <p className="text-sm text-zinc-500">예시 답변</p>
                <ul className="mt-2 space-y-2">
                  {q.examples.map((ex) => (
                    <li key={ex} className="w-fit max-w-full px-4 py-3 rounded-2xl rounded-tl-md bg-[#EEF3FF] text-[15px] leading-relaxed text-zinc-700">{ex}</li>
                  ))}
                </ul>
              </div>
            )}

            {q.text && (
              <div className={q.examples ? 'mt-4' : 'mt-6'}>
                {q.text.label && (
                  <label htmlFor="text" className="block text-sm text-zinc-600 mb-2">{q.text.label}</label>
                )}
                <textarea
                  id="text"
                  aria-label={q.text.label ? undefined : q.title}
                  aria-describedby={q.examples ? 'examples' : undefined}
                  value={answer.text || ''}
                  maxLength={MAX_TEXT_LENGTH}
                  rows={q.options ? 1 : 4}
                  onChange={(e) => {
                    const text = e.target.value;
                    setAnswer(q.id, q.options && (q.max || 1) === 1 && text.trim() ? { text } : { ...answer, text });
                  }}
                  placeholder={q.text.placeholder || (q.examples ? '여기에 적어 주세요' : undefined)}
                  className="block w-full px-5 py-4 rounded-2xl text-base leading-relaxed bg-[#F5F6F8] border-2 border-transparent placeholder:text-zinc-500 focus:outline-none focus:bg-white focus:border-[#2F6BFF] transition-colors resize-none"
                />
              </div>
            )}
          </fieldset>
        ) : step === REVIEW ? (
          <div className="survey-rise">
            <h1 ref={headingRef} tabIndex={-1} className={heading}>이대로 보낼까요?</h1>
            <p className="mt-3 text-base text-zinc-600 leading-relaxed">고치고 싶은 답변은 눌러서 바꿀 수 있어요</p>
            <ul className="mt-7 space-y-2">
              {questions.map((item, i) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(true);
                      go(i + 1);
                    }}
                    className="w-full text-left px-5 py-4 rounded-2xl bg-[#F5F6F8] hover:bg-[#ECEEF2] grid sm:grid-cols-[8rem_1fr] gap-1 sm:gap-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2F6BFF]"
                  >
                    <span className="text-sm text-zinc-500 leading-6">{item.label}</span>
                    <span className={`text-base leading-6 whitespace-pre-wrap [overflow-wrap:anywhere] ${isAnswered(answers[item.id]) ? 'text-zinc-900' : 'text-zinc-400'}`}>
                      {answerText(answers[item.id]) || '건너뛰었어요'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-zinc-500 leading-relaxed">
              보내면 답변에 어울리는 AI 추천 이름을 바로 보여드려요.
            </p>
          </div>
        ) : (
          <div className="survey-rise">
            <NameTagBuddy className="w-40 h-40 -ml-3 mt-4 sm:mt-0 mb-5" />
            <h1 ref={headingRef} tabIndex={-1} className={heading}>
              {survey.clientName}님,
              <br />
              이름을 짓기 전에
              <br />
              몇 가지 여쭤볼게요
            </h1>
            <p className="mt-5 text-base text-zinc-600 leading-relaxed">
              질문은 {TOTAL}개예요. 업종에 맞는 예시 답변을 보면서 편하게 적어 주세요.
              <br />
              중간에 닫아도 이 기기에서 다시 열면 이어서 쓸 수 있어요.
            </p>
          </div>
        )}
      </main>

      {!done && (
        <div className="sticky bottom-0 bg-gradient-to-t from-white from-80% to-transparent pb-[env(safe-area-inset-bottom)]">
          <div className="max-w-xl mx-auto px-5 pt-6 pb-5">
            {step === REVIEW ? (
              <button type="button" onClick={submit} disabled={sending} className={primaryBtn}>
                {sending ? '보내고 있어요' : '답변 보내기'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!!q?.required && !isAnswered(answer)}
                onClick={() => {
                  // 업종을 바꿔 새로 생긴 필수 질문이 있으면 그것부터 답하고 확인 화면으로 간다
                  const missing = editing ? firstMissing(answers) : -1;
                  setEditing(missing >= 0);
                  go(missing >= 0 ? missing + 1 : editing ? REVIEW : step + 1);
                }}
                className={primaryBtn}
              >
                {step === 0 ? '시작하기' : editing ? '고치기 완료' : q && !isAnswered(answer) && !q.required ? '건너뛰기' : '다음'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
