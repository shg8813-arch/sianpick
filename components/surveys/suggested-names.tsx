'use client';

import React, { useEffect, useState } from 'react';
import type { SuggestedName } from '@/types';

type ShownName = Omit<SuggestedName, 'core'>;

/** AI가 미리 지어 둔 이름 중 답변에 맞는 목록. 고객 화면과 대시보드가 같은 모양을 쓴다 */
export function SuggestedNamesView({ names, children }: { names?: ShownName[]; children?: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-bold tracking-[-0.02em] text-zinc-900">AI 추천 제안 이름</h2>
      <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
        어떤 이름이 나올지 짐작해 보는 용도예요. 마음에 들면 그대로 쓸 수도 있고, 디자이너와 만나 다시 정할 수도 있어요.
      </p>
      {names && (
        <>
          <ol className="mt-5 space-y-2.5">
            {names.map((n) => (
              <li key={n.name} className="px-5 py-5 rounded-2xl bg-[#EEF3FF]">
                <p className="text-[26px] font-bold tracking-[-0.03em] text-[#1F5AEB] [overflow-wrap:anywhere]">{n.name}</p>
                <p className="mt-2 text-base leading-relaxed text-zinc-800">{n.meaning}</p>
                <p className="mt-1 text-sm leading-relaxed text-zinc-600">{n.reason}</p>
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

/** 고객 화면: 답변에 맞는 이름을 받아 보여준다. 보여줄 이름이 없으면 아무것도 보이지 않는다 */
export function ClientSuggestedNames({ token }: { token: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [names, setNames] = useState<ShownName[]>([]);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    setState('loading');
    fetch(`/api/surveys/share/${encodeURIComponent(token)}/names`, { method: 'POST' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (!alive) return;
        setNames(data.names);
        setState('ready');
      })
      .catch(() => alive && setState('failed'));
    return () => {
      alive = false;
    };
  }, [token, round]);

  if (state === 'ready' && !names.length) return null;
  return (
    <SuggestedNamesView names={state === 'ready' ? names : undefined}>
      <div role="status" className="text-base text-zinc-600 leading-relaxed">
        {state === 'loading' && <p className="mt-5 px-5 py-6 rounded-2xl bg-[#F5F6F8]">답변에 어울리는 이름을 고르고 있어요.</p>}
        {state === 'failed' && <p className="mt-5 px-5 py-6 rounded-2xl bg-[#F5F6F8]">이름을 불러오지 못했어요. 답변은 잘 전달됐어요.</p>}
      </div>
      {state === 'failed' && (
        <button type="button" onClick={() => setRound((r) => r + 1)} className="mt-1 py-2 text-sm text-zinc-500 hover:text-zinc-900 underline underline-offset-4">
          이름 다시 불러오기
        </button>
      )}
    </SuggestedNamesView>
  );
}
