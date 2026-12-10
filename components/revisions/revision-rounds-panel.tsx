'use client';

import React, { useState } from 'react';
import { Concept, Selection } from '@/types';
import { draftRounds, optionLabel, roundLabel } from '@/lib/utils/rounds';
import { isFileDrag, imageFilesFrom, leftElement } from '@/lib/utils/file-drop';
import { UploadCloud, Check, Sparkles } from 'lucide-react';

/** 디자이너 화면 오른쪽 "수정안" 칸: 차수별 기록 + 다음 수정안을 끌어다 놓는 칸 */
export function RevisionRoundsPanel({
  concept,
  selection,
  onUpload,
  onOpenImage,
}: {
  concept: Concept;
  selection: Selection | null;
  onUpload: (opts: { final: boolean; files?: File[] }) => void;
  onOpenImage: (url: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const rounds = draftRounds(concept, selection);

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
        dragOver ? 'border-blue-500 bg-blue-50/50' : 'border-zinc-200 bg-zinc-50/40'
      }`}
      onDragOver={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        e.stopPropagation(); // 항목 전체(1차 시안 일괄 등록)로 넘어가지 않게
        e.dataTransfer.dropEffect = 'copy';
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (leftElement(e)) setDragOver(false);
      }}
      onDrop={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        const files = imageFilesFrom(e.dataTransfer);
        if (files.length) onUpload({ final: false, files });
      }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-sm font-extrabold text-zinc-900">수정안</h4>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onUpload({ final: true })}
            className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-bold flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            최종 시안 올리기
          </button>
        </div>
      </div>

      {rounds.map((r) => (
        <div key={r.number} className="space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span className={`font-bold ${r.isFinal ? 'text-zinc-900' : 'text-blue-800'}`}>{roundLabel(r)}</span>
            <span className="text-zinc-500">
              {r.options.length > 1
                ? r.picked
                  ? `고객이 ${optionLabel(r, r.picked)}을 골랐어요`
                  : `${r.options.length}개 보냄 · 고객이 고르는 중`
                : '1개 보냄'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {r.options.map((o) => {
              const picked = r.options.length > 1 && r.picked?.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onOpenImage(o.imageUrl)}
                  title={o.changeSummary || ''}
                  className={`relative w-28 h-28 rounded-xl bg-white border overflow-hidden ${
                    picked ? 'border-emerald-500 ring-2 ring-emerald-500/30' : 'border-zinc-200'
                  }`}
                >
                  <img src={o.imageUrl} alt="" className="w-full h-full object-contain p-1" />
                  {r.options.length > 1 && (
                    <span className="absolute top-1 left-1 px-1.5 text-[10px] font-bold bg-white/90 text-zinc-700 rounded">
                      {optionLabel(r, o)}
                    </span>
                  )}
                  {picked && (
                    <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={() => onUpload({ final: false })}
        className={`w-full rounded-xl border-2 border-dashed py-8 text-center transition-colors ${
          dragOver ? 'border-blue-500 text-blue-700' : 'border-zinc-300 text-zinc-400 hover:border-zinc-400 hover:text-zinc-600'
        }`}
      >
        <UploadCloud className="w-7 h-7 mx-auto mb-1.5" />
        <span className="block text-sm font-bold">
          {rounds.length === 0 ? '2차 수정안 이미지를 여기에 끌어다 놓으세요' : '다음 수정안 이미지를 여기에 끌어다 놓으세요'}
        </span>
        <span className="block text-[11px] mt-0.5">눌러서 파일 선택도 돼요 · 여러 장이면 A안·B안으로 고객이 골라요</span>
      </button>
    </div>
  );
}
