'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { SuggestedName } from '@/types';

type ShownName = Omit<SuggestedName, 'core'>;

/** AI가 지은 이름 목록. 고객 화면과 대시보드가 같은 모양을 쓴다 */
export function SuggestedNamesView({ names, children }: { names?: ShownName[]; children?: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold tracking-[-0.02em] text-zinc-900">AI 추천 제안 이름</h2>
      <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
        어떤 이름이 나올지 짐작해 보는 용도예요. 마음에 들면 그대로 쓸 수도 있고, 디자이너와 만나 다시 정할 수도 있어요.
      </p>
      {names && (
        <>
          <ol className="mt-5 border-t border-zinc-900">
            {names.map((n) => (
              <li key={n.name} className="py-5 border-b border-zinc-200">
                <p className="text-2xl font-bold tracking-[-0.03em] text-zinc-900 [overflow-wrap:anywhere]">{n.name}</p>
                <p className="mt-2 text-base leading-relaxed text-zinc-800">{n.meaning}</p>
                <p className="mt-1 text-sm leading-relaxed text-zinc-500">{n.reason}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-zinc-600 leading-relaxed">
            같은 상호나 상표, 인터넷 주소가 있는지는 아직 확인하지 않았어요. 쓰기 전에 꼭 확인해 주세요.
          </p>
        </>
      )}
      {children}
    </section>
  );
}

const POLL_MS = 4000;

/** 고객 화면: 이름을 부탁하고, 다 지을 때까지 기다린다. AI를 쓸 수 없으면 아무것도 보이지 않는다 */
export function ClientSuggestedNames({ token }: { token: string }) {
  const [state, setState] = useState<'making' | 'ready' | 'failed' | 'off'>('making');
  const [names, setNames] = useState<ShownName[]>([]);
  const [older, setOlder] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      try {
        const res = await fetch(`/api/surveys/share/${encodeURIComponent(token)}/names`, { method: 'POST' });
        const data = await res.json();
        if (!alive) return;
        if (!res.ok) return setState('failed');
        if (data.status === 'making') {
          timer = setTimeout(ask, POLL_MS);
          return;
        }
        setNames(data.names);
        setOlder(!!data.older);
        setState(data.status);
      } catch {
        if (alive) setState('failed');
      }
    };
    ask();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [token, round]);

  const retry = useCallback(() => {
    setState('making');
    setRound((r) => r + 1);
  }, []);

  if (state === 'off') return null;
  return (
    <SuggestedNamesView names={state === 'ready' ? names : undefined}>
      <div role="status" className="text-base text-zinc-600 leading-relaxed">
        {state === 'making' && <p className="mt-5 px-4 py-6 bg-zinc-50">답변을 읽고 이름을 짓고 있어요. 1분쯤 걸려요.</p>}
        {state === 'failed' && <p className="mt-5 px-4 py-6 bg-zinc-50">이름을 짓지 못했어요. 답변은 잘 전달됐어요.</p>}
        {state === 'ready' && older && <p className="mt-2 text-sm">고치기 전의 답변으로 지은 이름이에요.</p>}
      </div>
      {state === 'failed' && (
        <button type="button" onClick={retry} className="mt-1 py-2 text-sm text-zinc-500 hover:text-zinc-900 underline underline-offset-4">
          이름 다시 짓기
        </button>
      )}
    </SuggestedNamesView>
  );
}
