'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Upload, Trash2, ImageIcon } from 'lucide-react';
import type { Concept, ReferenceImage, Selection } from '@/types';
import { conceptLabel } from '@/lib/utils/concept-label';
import { currentDraft, draftRounds, optionLabel, originalImage, roundLabel } from '@/lib/utils/rounds';
import { imageFilesFrom, isFileDrag, leftElement } from '@/lib/utils/file-drop';

export interface CompareDraft {
  id: string;
  label: string;
  imageUrl: string;
}

/**
 * 레퍼런스와 시안을 나란히 놓고 보는 창.
 * 왼쪽은 고객이 보내 준 참고 이미지, 오른쪽은 우리 시안. 아래 작은 그림으로 각각 바꿔 본다.
 * onAdd·onRemove가 있으면(디자이너) 여기서 레퍼런스를 넣고 뺀다.
 */
export function ReferenceCompareModal({
  open,
  title,
  references,
  drafts,
  onClose,
  onAdd,
  onRemove,
}: {
  open: boolean;
  title: string;
  references: ReferenceImage[];
  drafts: CompareDraft[];
  onClose: () => void;
  onAdd?: (files: File[]) => Promise<void>;
  onRemove?: (id: string) => Promise<void>;
}) {
  const [refId, setRefId] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const ref = references.find((r) => r.id === refId) || references[references.length - 1];
  const draft = drafts.find((d) => d.id === draftId) || drafts[0];

  const add = async (files: File[]) => {
    if (!onAdd || files.length === 0 || busy) return;
    try {
      setBusy(true);
      await onAdd(files);
      setRefId(null); // 새로 넣은 것(맨 뒤)을 보여 준다
    } finally {
      setBusy(false);
    }
  };

  const Thumb = ({ url, active, onClick, label }: { url: string; active: boolean; onClick: () => void; label: string }) => (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={`w-14 h-14 shrink-0 bg-white/5 overflow-hidden ${active ? 'ring-2 ring-white' : 'opacity-50 hover:opacity-90'}`}
    >
      <img src={url} alt="" className="w-full h-full object-contain" />
    </button>
  );

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] bg-zinc-950 flex flex-col text-white">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <p className="text-sm font-bold truncate">{title} · 레퍼런스와 비교</p>
        <button type="button" onClick={onClose} className="p-2 text-zinc-400 hover:text-white" aria-label="닫기">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-px bg-white/10">
        {/* 왼쪽: 레퍼런스 */}
        <div
          className={`relative bg-zinc-950 flex flex-col min-h-0 ${dragOver ? 'outline outline-2 -outline-offset-4 outline-blue-400' : ''}`}
          onDragOver={(e) => {
            if (!onAdd || !isFileDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            setDragOver(true);
          }}
          onDragLeave={(e) => leftElement(e) && setDragOver(false)}
          onDrop={(e) => {
            if (!onAdd || !isFileDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            setDragOver(false);
            add(imageFilesFrom(e.dataTransfer));
          }}
        >
          <p className="px-4 pt-3 text-[11px] font-semibold text-zinc-400">레퍼런스</p>
          <div className="flex-1 min-h-0 p-4 flex items-center justify-center">
            {ref ? (
              <img src={ref.imageUrl} alt="레퍼런스" className="max-w-full max-h-full object-contain" />
            ) : (
              <div className="text-center text-xs text-zinc-500 space-y-2">
                <ImageIcon className="w-8 h-8 mx-auto text-zinc-600" />
                <p>{onAdd ? '고객이 보내 준 참고 이미지를 여기에 끌어다 놓으세요' : '아직 레퍼런스가 없어요'}</p>
              </div>
            )}
          </div>
          <div className="px-4 pb-3 flex items-center gap-2 overflow-x-auto">
            {references.map((r, i) => (
              <div key={r.id} className="relative group">
                <Thumb url={r.imageUrl} active={r.id === ref?.id} onClick={() => setRefId(r.id)} label={`레퍼런스 ${i + 1}`} />
                {onRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove(r.id)}
                    className="absolute -top-1.5 -right-1.5 hidden group-hover:flex w-5 h-5 items-center justify-center bg-zinc-800 text-zinc-300 hover:text-rose-400 rounded-full"
                    aria-label="레퍼런스 빼기"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
            {onAdd && (
              <>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={busy}
                  className="w-14 h-14 shrink-0 border border-dashed border-white/30 text-zinc-400 hover:text-white hover:border-white flex flex-col items-center justify-center gap-0.5 text-[10px] disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {busy ? '올리는 중' : '추가'}
                </button>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    add(Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/')));
                    e.target.value = '';
                  }}
                />
              </>
            )}
          </div>
        </div>

        {/* 오른쪽: 시안 */}
        <div className="bg-zinc-950 flex flex-col min-h-0">
          <p className="px-4 pt-3 text-[11px] font-semibold text-zinc-400">{draft ? draft.label : '시안'}</p>
          <div className="flex-1 min-h-0 p-4 flex items-center justify-center">
            {draft ? (
              <img src={draft.imageUrl} alt={draft.label} className="max-w-full max-h-full object-contain" />
            ) : (
              <p className="text-xs text-zinc-500">아직 올라온 시안이 없어요</p>
            )}
          </div>
          {drafts.length > 1 && (
            <div className="px-4 pb-3 flex items-center gap-2 overflow-x-auto">
              {drafts.map((d) => (
                <Thumb key={d.id} url={d.imageUrl} active={d.id === draft?.id} onClick={() => setDraftId(d.id)} label={d.label} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 비교할 시안 목록: 고객이 고른 시안의 지금 단계 → 1차 시안들 순서 */
export function buildCompareDrafts(
  itemConcepts: Concept[],
  selections: Selection[],
  allConcepts: Concept[]
): CompareDraft[] {
  const out: CompareDraft[] = [];
  const seen = new Set<string>();
  const push = (d: CompareDraft) => {
    if (!d.imageUrl || seen.has(d.imageUrl)) return;
    seen.add(d.imageUrl);
    out.push(d);
  };
  for (const c of itemConcepts) {
    const sel = selections.find((s) => s.conceptId === c.id);
    if (!sel) continue;
    const cur = currentDraft(c, sel);
    if (!cur.version) continue;
    const round = draftRounds(c, sel).find((r) => r.number === cur.roundNumber);
    const stage = round ? `${roundLabel(round)} ${optionLabel(round, cur.version)}`.trim() : '';
    push({ id: cur.version.id, imageUrl: cur.imageUrl, label: `${conceptLabel(c, allConcepts)} · ${stage}` });
  }
  for (const c of itemConcepts) {
    push({ id: c.id, imageUrl: originalImage(c), label: `1차 · ${conceptLabel(c, allConcepts)}` });
  }
  return out;
}
