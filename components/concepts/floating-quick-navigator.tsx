'use client';

import React, { useState, useEffect } from 'react';
import { DesignItem, Concept, Selection } from '@/types';
import { Check, ArrowUp, ChevronRight, ChevronUp, X, List } from 'lucide-react';

interface FloatingQuickNavigatorProps {
  designItems: DesignItem[];
  concepts: Concept[];
  selections: Selection[];
  shareToken: string;
  selectedItemsCount: number;
  /** 항목이 끝났는지 (체크 표시). 없으면 고른 시안이 있는지로 본다 */
  isItemDone?: (item: DesignItem) => boolean;
  isApproved?: boolean;
  canApprove?: boolean;
  onApprove?: () => void;
}

export function FloatingQuickNavigator({
  designItems,
  concepts,
  selections,
  shareToken,
  selectedItemsCount,
  isItemDone,
  isApproved = false,
  canApprove = false,
  onApprove,
}: FloatingQuickNavigatorProps) {
  const [activeItemId, setActiveItemId] = useState<string>(designItems[0]?.id || '');
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showTopButton, setShowTopButton] = useState(false);

  // Real-time active item scroll tracking
  useEffect(() => {
    const handleScroll = () => {
      setShowTopButton(window.scrollY > 300);

      const scrollPos = window.scrollY + 220;
      for (const item of designItems) {
        const el = document.getElementById(`design-item-${item.id}`);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveItemId(item.id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [designItems]);

  if (designItems.length === 0) {
    return null;
  }

  const scrollToItem = (itemId: string) => {
    const el = document.getElementById(`design-item-${itemId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setIsMobileOpen(false);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIsMobileOpen(false);
  };

  const activeIndex = Math.max(0, designItems.findIndex((it) => it.id === activeItemId));
  const activeItem = designItems[activeIndex] || designItems[0];

  return (
    <>
      {/* 1. Desktop Floating Real-time Quick Navigator (Fixed Right Side) */}
      {designItems.length > 1 && (
        <aside
          aria-label="시안 바로가기"
          className="hidden lg:flex fixed right-6 top-1/2 -translate-y-1/2 z-40 flex-col bg-white/95 backdrop-blur-md border border-zinc-200/90 shadow-[0_12px_40px_rgba(0,0,0,0.08)] p-2.5 rounded-2xl w-56 transition-all"
        >
          {/* Header */}
          <div className="px-2.5 py-2 border-b border-zinc-100 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
              <span className="text-[11px] font-bold text-zinc-900 tracking-wider">
                시안 목록
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400">
              0{activeIndex + 1} / 0{designItems.length}
            </span>
          </div>

          {/* Real-time Quick Navigation Items */}
          <div className="py-1.5 space-y-1 max-h-[50vh] overflow-y-auto">
            {designItems.map((item, idx) => {
              const isActive = item.id === activeItemId;
              const hasCandidate = isItemDone ? isItemDone(item) : selections.some((s) => s.itemId === item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToItem(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 text-left rounded-xl transition-all text-xs group ${
                    isActive
                      ? 'bg-zinc-900 text-white font-bold shadow-sm'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono text-[11px] shrink-0 ${
                        isActive ? 'text-zinc-300' : 'text-zinc-400 group-hover:text-zinc-700'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span className="truncate">{item.name}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 ml-1.5">
                    {!hasCandidate && item.preparing && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                          isActive ? 'bg-sky-500 text-white' : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                        title="디자이너가 시안을 준비하고 있어요"
                      >
                        준비 중
                      </span>
                    )}
                    {hasCandidate && (
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center ${
                          isActive ? 'bg-emerald-500 text-white' : 'bg-emerald-100 text-emerald-700'
                        }`}
                        title="시안 선택 완료"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    {!hasCandidate && !item.preparing && isActive && (
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Scroll To Top Action */}
          <div className="pt-1.5 border-t border-zinc-100">
            <button
              type="button"
              onClick={scrollToTop}
              className="w-full flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
            >
              <ArrowUp className="w-3 h-3" />
              <span>맨 위로 이동</span>
            </button>
          </div>
        </aside>
      )}

      {/* 2. Unified Mobile Sticky Bottom Bar (통합 하단바) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200/90 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[0_-4px_25px_rgba(0,0,0,0.08)]">
        {/* Real-time Quick Navigation Pill inside the unified bar */}
        {designItems.length > 1 ? (
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-900 text-white rounded-lg text-xs font-semibold shadow-sm active:scale-95 transition-all shrink-0 hover:bg-zinc-800"
            title="시안 목록 열기"
          >
            <List className="w-3.5 h-3.5 text-zinc-300" />
            <span className="font-mono text-xs font-bold text-zinc-100">
              0{activeIndex + 1}/{designItems.length}
            </span>
            <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        ) : (
          <span />
        )}

        {/* Right Side: Selection Status & Candidate Summary Link Button */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="text-right flex flex-col items-end">
            <span className="text-xs font-bold text-zinc-900 truncate max-w-[105px]">
              {isApproved ? '승인 완료' : `${selectedItemsCount} / ${designItems.length} 고름`}
            </span>
            <span className="text-[10px] text-zinc-400">
              {isApproved ? '감사합니다' : canApprove ? '이제 승인할 수 있어요' : '아직 선택하지 않은 항목이 있어요'}
            </span>
          </div>

          {canApprove && onApprove && (
            <button
              type="button"
              onClick={onApprove}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-sm transition-all active:scale-95 shrink-0"
            >
              최종 승인
            </button>
          )}
        </div>
      </div>

      {/* 3. Mobile Quick Navigator Drawer Modal */}
      {isMobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end p-3 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setIsMobileOpen(false)}
        >
          <div
            className="bg-white rounded-2xl p-5 shadow-2xl border border-zinc-200 max-h-[75vh] flex flex-col space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                <h4 className="text-sm font-bold text-zinc-900">시안 항목 바로가기</h4>
                <span className="text-xs text-zinc-400 font-mono">
                  (전체 {designItems.length}개)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-1.5 py-1">
              {designItems.map((item, idx) => {
                const isActive = item.id === activeItemId;
                const hasCandidate = isItemDone ? isItemDone(item) : selections.some((s) => s.itemId === item.id);
                const count = concepts.filter((c) => c.itemId === item.id).length;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToItem(item.id)}
                    className={`w-full p-3 rounded-xl flex items-center justify-between text-left transition-all ${
                      isActive
                        ? 'bg-zinc-900 text-white font-bold shadow-sm'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-800 border border-zinc-200/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono text-xs font-bold ${
                          isActive ? 'text-zinc-300' : 'text-zinc-400'
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <span className="text-xs truncate">{item.name}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {hasCandidate ? (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                            isActive
                              ? 'bg-emerald-500 text-white'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                          선택됨
                        </span>
                      ) : item.preparing ? (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            isActive ? 'bg-sky-500 text-white' : 'bg-sky-50 text-sky-700 border border-sky-200'
                          }`}
                        >
                          시안 준비 중
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            isActive ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-100 text-zinc-500'
                          }`}
                        >
                          시안 {count}개
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
