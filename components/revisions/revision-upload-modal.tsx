'use client';

import React, { useEffect, useRef, useState } from 'react';
import { UploadCloud, X, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { compressAndUpload } from '@/lib/utils/image-upload';
import { isFileDrag, imageFilesFrom, leftElement } from '@/lib/utils/file-drop';

export interface RevisionUploadRequest {
  conceptLabel: string;
  /** 지금까지 올라간 마지막 차수 (1이면 아직 수정안 없음) */
  latestRound: number;
  /** 처음에 골라 둘 차수 */
  round: number;
  isFinal: boolean;
  /** 패널에 끌어다 놓아서 열린 경우 바로 올릴 파일들 */
  files?: File[];
}

interface Pending {
  key: string;
  name: string;
  url: string | null;
  failed?: boolean;
}

/** 수정안 올리기 창: 큰 드롭존, 여러 장을 놓으면 같은 차수의 A안·B안…으로 한 번에 보낸다 */
export function RevisionUploadModal({
  request,
  onClose,
  onSubmit,
}: {
  request: RevisionUploadRequest | null;
  onClose: () => void;
  onSubmit: (data: { images: string[]; round: number; isFinal: boolean; summary: string }) => Promise<void>;
}) {
  const [items, setItems] = useState<Pending[]>([]);
  const [round, setRound] = useState(2);
  const [isFinal, setIsFinal] = useState(false);
  const [summary, setSummary] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (images.length === 0) {
      toast.error('이미지 파일만 올릴 수 있습니다.');
      return;
    }
    const batch = images.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, name: f.name, url: null as string | null }));
    setItems((prev) => [...prev, ...batch]);
    batch.forEach((b, i) => {
      compressAndUpload(images[i], 1600, 1600, 0.82)
        .then((url) => setItems((prev) => prev.map((p) => (p.key === b.key ? { ...p, url } : p))))
        .catch((err) => {
          toast.error(err?.message || `${b.name}을(를) 올리지 못했습니다.`);
          setItems((prev) => prev.map((p) => (p.key === b.key ? { ...p, failed: true } : p)));
        });
    });
  };

  useEffect(() => {
    if (!request) return;
    setItems([]);
    setRound(request.round);
    setIsFinal(request.isFinal);
    setSummary('');
    setSending(false);
    if (request.files?.length) addFiles(request.files);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  if (!request) return null;

  const ready = items.filter((i) => i.url).map((i) => i.url!) as string[];
  const loading = items.some((i) => !i.url && !i.failed);
  const roundName = isFinal ? '최종 시안' : `${round}차 수정안`;

  const submit = async () => {
    if (ready.length === 0) {
      toast.error('수정안 이미지를 먼저 올려 주세요.');
      return;
    }
    try {
      setSending(true);
      await onSubmit({ images: ready, round, isFinal, summary: summary.trim() });
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div>
            <span className="text-[11px] font-semibold text-zinc-400">{request.conceptLabel}</span>
            <h3 className="font-bold text-base text-zinc-900 mt-0.5">{roundName} 보내기</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-zinc-400 hover:text-zinc-900" aria-label="닫기">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 차수 · 최종 여부 */}
        <div className="flex flex-wrap items-center gap-2">
          {request.latestRound >= 2 &&
            [request.latestRound, request.latestRound + 1].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRound(r)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  round === r ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-zinc-200 text-zinc-600 hover:border-zinc-400'
                }`}
              >
                {r === request.latestRound ? `${r}차에 안 더하기` : `${r}차로 새로 보내기`}
              </button>
            ))}
          <label className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 cursor-pointer">
            <input type="checkbox" checked={isFinal} onChange={(e) => setIsFinal(e.target.checked)} />
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            최종 시안으로 보내기
          </label>
        </div>

        {/* 드롭존 */}
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            if (!isFileDrag(e)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            if (!dragOver) setDragOver(true);
          }}
          onDragLeave={(e) => {
            if (leftElement(e)) setDragOver(false);
          }}
          onDrop={(e) => {
            if (!isFileDrag(e)) return;
            e.preventDefault();
            setDragOver(false);
            addFiles(imageFilesFrom(e.dataTransfer));
          }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
            dragOver ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-zinc-300 bg-zinc-50 text-zinc-500 hover:border-zinc-400'
          }`}
        >
          <UploadCloud className="w-8 h-8 mx-auto mb-2" />
          <p className="text-sm font-bold">수정안 이미지를 여기에 끌어다 놓으세요</p>
          <p className="text-[11px] mt-1">여러 장을 놓으면 A안, B안…으로 고객이 고를 수 있어요 · 눌러서 파일 선택</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files ? Array.from(e.target.files) : []);
              e.target.value = '';
            }}
          />
        </div>

        {items.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {items.map((it, i) => (
              <div key={it.key} className="relative aspect-square rounded-xl border border-zinc-200 bg-zinc-50 overflow-hidden">
                {it.url ? (
                  <img src={it.url} alt="" className="w-full h-full object-contain" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[11px] text-zinc-400">
                    {it.failed ? '실패' : <Loader2 className="w-5 h-5 animate-spin text-blue-500" />}
                  </div>
                )}
                {items.length > 1 && (
                  <span className="absolute top-1 left-1 px-1.5 text-[10px] font-bold bg-white/90 text-zinc-700 rounded">
                    {String.fromCharCode(65 + i)}안
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((p) => p.key !== it.key))}
                  className="absolute top-1 right-1 p-0.5 rounded bg-white/90 text-zinc-500 hover:text-rose-600"
                  aria-label="빼기"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">이번에 바뀐 점 (고객에게 보여요, 선택)</label>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="예) 로고 크기를 줄이고 글씨를 더 굵게 바꿨어요"
            className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
            취소
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={sending || loading || ready.length === 0}
            className={`px-5 py-2 text-white rounded-xl text-xs font-bold shadow-sm transition-colors disabled:opacity-50 ${
              isFinal ? 'bg-zinc-900 hover:bg-zinc-800' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {sending
              ? '보내는 중…'
              : loading
                ? '이미지 올리는 중…'
                : `${roundName}${ready.length > 1 ? ` ${ready.length}개` : ''} 보내기`}
          </button>
        </div>
      </div>
    </div>
  );
}
