'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Copy, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Company, NamingSurvey } from '@/types';
import { ConfirmationModal } from '@/components/shared/confirmation-modal';
import { buildSurveyMessage } from '@/lib/survey/naming-questions';
import { formatDateKR } from '@/lib/utils/format';

interface Props {
  surveys: NamingSurvey[];
  companies: Company[];
  /** 추천 이름이 얼마 남지 않은 업종 */
  lowNames: { label: string; left: number }[];
  onChange: () => Promise<void>;
}

async function copyLink(s: NamingSurvey, done: string) {
  try {
    await navigator.clipboard.writeText(buildSurveyMessage(s.clientName, `${window.location.origin}/survey/${s.token}`));
    toast.success(done);
  } catch {
    toast.error('자동으로 복사하지 못했습니다. 목록의 복사 버튼을 눌러 주세요.');
  }
}

export function SurveyList({ surveys, companies, lowNames, onChange }: Props) {
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<NamingSurvey | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientName: name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setName('');
      await copyLink(data.survey, '설문지를 만들고 안내 문구와 링크를 복사했습니다. 고객에게 붙여 넣어 보내세요.');
      await onChange();
    } catch (err: any) {
      toast.error(err?.message || '설문지를 만들지 못했습니다.');
    } finally {
      setCreating(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    const res = await fetch(`/api/surveys/${deleting.token}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) toast.success('설문지를 지웠습니다.');
    else toast.error('설문지를 지우지 못했습니다.');
    await onChange();
  };

  return (
    <div className="bg-white shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
      <form onSubmit={create} className="p-4 flex items-center gap-2 border-b border-zinc-100">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          list="survey-companies"
          maxLength={60}
          aria-label="고객 또는 업체 이름"
          placeholder="고객 또는 업체 이름"
          className="flex-1 min-w-0 sm:max-w-xs px-3.5 py-2 text-sm bg-zinc-50 focus:bg-white border border-transparent focus:border-zinc-300 focus:outline-none"
        />
        <datalist id="survey-companies">
          {companies.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
        </datalist>
        <button
          type="submit"
          disabled={creating || !name.trim()}
          className="px-3.5 py-2 text-sm font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 whitespace-nowrap transition-colors disabled:text-zinc-400 disabled:hover:bg-zinc-100"
        >
          설문지 만들기
        </button>
      </form>

      {lowNames.length > 0 && (
        <p className="px-4 py-3 border-b border-zinc-100 text-xs text-zinc-600 leading-relaxed [word-break:keep-all]">
          추천 이름을 채울 때가 됐습니다. 남은 이름: {lowNames.map((x) => `${x.label} ${x.left}개`).join(', ')}
        </p>
      )}

      {surveys.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm text-zinc-500 [word-break:keep-all]">
          고객 이름을 적고 만들면 보낼 링크가 바로 복사됩니다.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {surveys.map((s) => (
            <li key={s.token} className="flex items-center gap-1 pr-3 hover:bg-zinc-50 transition-colors">
              <Link href={`/dashboard/surveys/${s.token}`} className="flex-1 min-w-0 px-4 py-4 flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-zinc-900 truncate">{s.clientName}</span>
                <span className={`text-xs whitespace-nowrap ${s.submittedAt ? 'text-blue-700 font-semibold' : 'text-zinc-500'}`}>
                  {s.submittedAt ? `${formatDateKR(s.submittedAt)} 답변 도착` : '답변 기다리는 중'}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => copyLink(s, '안내 문구와 링크를 복사했습니다.')}
                title="고객에게 보낼 링크 복사"
                aria-label={`${s.clientName} 링크 복사`}
                className="p-2 text-zinc-400 hover:text-zinc-800"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleting(s)}
                title="설문지 삭제"
                aria-label={`${s.clientName} 설문지 삭제`}
                className="p-2 text-zinc-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmationModal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        isDestructive
        title="설문지 삭제"
        description={`${deleting?.clientName || ''} 설문지와 받은 답변이 함께 지워지고, 보낸 링크도 열리지 않습니다.`}
        confirmText="삭제"
      />
    </div>
  );
}
