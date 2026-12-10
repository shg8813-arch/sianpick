'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Check } from 'lucide-react';
import type { ViewerRequest } from '@/components/concepts/client-design-item-view';

/** 고객 화면용 크게 보기. 그림을 넘겨 보고, 고를 수 있는 목록이면 그 자리에서 고른다 */
export function SlideViewerModal({
  request,
  onClose,
}: {
  request: ViewerRequest | null;
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (request) setIdx(request.index);
  }, [request]);

  const count = request?.slides.length || 0;
  const prev = () => setIdx((i) => (i > 0 ? i - 1 : count - 1));
  const next = () => setIdx((i) => (i < count - 1 ? i + 1 : 0));

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, count]);

  if (!request || count === 0) return null;
  const slide = request.slides[Math.min(idx, count - 1)];
  const isPicked = request.pickedId === slide.id;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-black/90 flex flex-col"
      onClick={onClose}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <p className="text-sm font-bold truncate">{slide.label}</p>
          {count > 1 && (
            <p className="text-[11px] text-zinc-400">
              {idx + 1} / {count}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} className="p-2 text-zinc-300 hover:text-white" aria-label="닫기">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative flex-1 flex items-center justify-center px-4 select-none"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) (dx > 0 ? prev : next)();
          touchX.current = null;
        }}
      >
        <img
          src={slide.imageUrl}
          alt={slide.label}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[72vh] max-w-full object-contain pointer-events-auto"
        />
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prev();
              }}
              className="absolute left-2 sm:left-6 p-2 text-white/70 hover:text-white"
              aria-label="이전"
            >
              <ChevronLeft className="w-8 h-8" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                next();
              }}
              className="absolute right-2 sm:right-6 p-2 text-white/70 hover:text-white"
              aria-label="다음"
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          </>
        )}
      </div>

      <div
        className="px-4 py-4 flex flex-col sm:flex-row items-center justify-center gap-3 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {slide.description && <p className="text-xs text-zinc-300 max-w-xl">{slide.description}</p>}
        {request.onPick &&
          (isPicked ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-300 border border-emerald-700">
              <Check className="w-3.5 h-3.5" />
              지금 선택한 안
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                request.onPick?.(slide.id);
                onClose();
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white border border-white/40 hover:bg-white hover:text-zinc-900 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              이걸로 할게요
            </button>
          ))}
      </div>
    </div>
  );
}
