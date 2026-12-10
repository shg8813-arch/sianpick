'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { DesignItem, Concept, ConceptVersion, PinComment, Selection } from '@/types';
import { InlineItemFeedback } from './inline-item-feedback';
import { conceptLabel } from '@/lib/utils/concept-label';
import {
  DraftRound,
  draftRounds,
  originalImage,
  optionLabel,
  roundLabel,
} from '@/lib/utils/rounds';
import { Trophy, Check, RotateCcw, Palette, Compass, ExternalLink, ChevronRight } from 'lucide-react';

/** 큰 화면 보기에 넘길 그림 한 장 */
export interface ViewerSlide {
  id: string;
  imageUrl: string;
  label: string;
  description?: string;
}

export interface ViewerRequest {
  slides: ViewerSlide[];
  index: number;
  /** 고를 수 있는 목록이면 고르는 함수 (없으면 보기만) */
  onPick?: (id: string) => void;
  pickedId?: string | null;
}

interface ClientDesignItemViewProps {
  item: DesignItem;
  itemIndex: number;
  concepts: Concept[];
  selections: Selection[];
  comments: PinComment[];
  remainingTokens: number;
  tokensTotal: number;
  canRunWorldcup: boolean;
  shareToken: string;
  isApproved?: boolean;
  onSelectConcept: (conceptId: string) => Promise<void> | void;
  onSelectVersion: (itemId: string, versionId: string) => Promise<void> | void;
  onOpenViewer: (req: ViewerRequest) => void;
  onRequestCancelSelection: (item: DesignItem, candidateConcept: Concept) => void;
  onAddComment: (data: {
    conceptId: string;
    content: string;
    positionX?: number;
    positionY?: number;
    authorName: string;
    authorType: 'designer' | 'client';
  }) => Promise<void>;
}

/** 시안 카드 한 장 (1차 시안·수정안 공통). 이미지를 누르면 크게 보인다 */
function OptionTile({
  imageUrl,
  label,
  description,
  link,
  picking,
  disabled,
  onOpen,
  onPick,
}: {
  imageUrl: string;
  label: string;
  description?: string;
  link?: { url: string; title?: string };
  picking: boolean;
  disabled: boolean;
  onOpen: () => void;
  onPick?: () => void;
}) {
  return (
    <div className="group bg-white shadow-[0_4px_20px_rgba(0,0,0,0.04)] border border-zinc-100 flex flex-col overflow-hidden">
      <button
        type="button"
        onClick={onOpen}
        className="relative block w-full aspect-[4/3] bg-zinc-50/70 overflow-hidden cursor-zoom-in"
        aria-label={`${label} 크게 보기`}
      >
        <img
          src={imageUrl}
          alt={label}
          className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
        />
      </button>

      <div className="p-3.5 flex flex-col gap-2 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-base font-extrabold text-zinc-900 tracking-tight">{label}</h4>
          {link && (
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold px-2 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 flex items-center gap-1 transition-colors shrink-0"
            >
              <ExternalLink className="w-3 h-3 text-blue-600" />
              <span>{link.title || '링크'}</span>
            </a>
          )}
        </div>
        {description && <p className="text-xs text-zinc-500 leading-relaxed">{description}</p>}
        {onPick && (
          <button
            type="button"
            onClick={onPick}
            disabled={disabled}
            className="mt-auto self-start inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-zinc-700 border border-zinc-300 hover:border-zinc-900 hover:bg-zinc-900 hover:text-white disabled:opacity-50 transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            {picking ? '저장하는 중…' : '이걸로 할게요'}
          </button>
        )}
      </div>
    </div>
  );
}

export function ClientDesignItemView({
  item,
  itemIndex,
  concepts,
  selections,
  comments,
  remainingTokens,
  tokensTotal,
  canRunWorldcup,
  shareToken,
  isApproved = false,
  onSelectConcept,
  onSelectVersion,
  onOpenViewer,
  onRequestCancelSelection,
  onAddComment,
}: ClientDesignItemViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  // 이미 고른 차수를 다시 열어 다른 안으로 바꾸는 중
  const [reopenRound, setReopenRound] = useState<number | null>(null);

  const run = async (id: string, fn: () => Promise<void> | void) => {
    if (busyId) return;
    try {
      setBusyId(id);
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const itemConcepts = concepts.filter((c) => c.itemId === item.id);
  const selection = selections.find((s) => s.itemId === item.id) || null;
  const chosen = selection ? concepts.find((c) => c.id === selection.conceptId) || null : null;

  const rounds = draftRounds(chosen, selection);
  const lastRound: DraftRound | undefined = rounds[rounds.length - 1];

  // 지금 고객이 골라야 하는 차수 (안이 여럿인데 아직 안 골랐거나, 다시 고르는 중)
  const choosingRound =
    lastRound && lastRound.options.length > 1 && (!lastRound.picked || reopenRound === lastRound.number)
      ? lastRound
      : null;

  // 결정된 단계들 (1차 + 결정된 수정 차수). 맨 마지막이 "지금 시안"
  type Step = { key: string; stage: string; name: string; imageUrl: string; note?: string; isFinal?: boolean };
  const steps: Step[] = [];
  if (chosen) {
    steps.push({
      key: 'r1',
      stage: '1차',
      name: conceptLabel(chosen, concepts),
      imageUrl: originalImage(chosen),
    });
    for (const r of rounds) {
      if (!r.picked) continue;
      if (choosingRound && r.number === choosingRound.number) continue;
      steps.push({
        key: r.picked.id,
        stage: r.isFinal ? '최종' : `${r.number}차`,
        name: optionLabel(r, r.picked) || (r.isFinal ? '' : '수정안'),
        imageUrl: r.picked.imageUrl,
        note: r.picked.changeSummary,
        isFinal: r.isFinal,
      });
    }
  }
  const current = steps[steps.length - 1];
  const previous = steps.length > 1 ? steps[steps.length - 2] : null;

  const openSteps = (idx: number) =>
    onOpenViewer({
      slides: steps.map((s) => ({ id: s.key, imageUrl: s.imageUrl, label: `${s.stage} · ${s.name}`, description: s.note })),
      index: idx,
    });

  const meaningfulNote = (note?: string) =>
    note && !/^(제?\d+차 (수정 )?(시안|수정안)|최종 (확정 )?시안( 납품본)?|v\d+ 수정본)$/.test(note.trim()) ? note : undefined;

  return (
    <section
      id={`design-item-${item.id}`}
      className="scroll-mt-24 space-y-4 pb-16 sm:pb-12 border-b-2 sm:border-b border-zinc-200/90 last:border-b-0"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-zinc-200/70">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold tracking-widest text-zinc-400">
              {String(itemIndex + 1).padStart(2, '0')}
            </span>
            <span className="text-zinc-300">/</span>
            <span className="text-[11px] font-semibold text-zinc-400">디자인 항목</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">{item.name}</h2>
          {item.description && (
            <p className="text-xs sm:text-sm text-zinc-500 max-w-2xl leading-relaxed">{item.description}</p>
          )}
        </div>

        {canRunWorldcup && !chosen && (
          <Link
            href={`/share/${shareToken}/worldcup?itemId=${item.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold border border-zinc-200 transition-colors"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>시안 월드컵</span>
          </Link>
        )}
      </div>

      {/* 1차: 아직 아무것도 안 골랐을 때 */}
      {!chosen ? (
        itemConcepts.length === 0 ? (
          <div className="p-6 bg-white text-center text-xs text-zinc-400">
            아직 올라온 시안이 없습니다. 디자이너가 시안을 올리면 여기에 보입니다.
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-zinc-900 px-0.5">
              {itemConcepts.length > 1 ? `1차 시안 ${itemConcepts.length}개 중 하나를 골라 주세요` : '1차 시안'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
              {itemConcepts.map((concept, idx) => (
                <OptionTile
                  key={concept.id}
                  imageUrl={originalImage(concept)}
                  label={conceptLabel(concept, concepts)}
                  description={concept.description}
                  link={concept.linkEnabled && concept.linkUrl ? { url: concept.linkUrl, title: concept.linkTitle } : undefined}
                  picking={busyId === concept.id}
                  disabled={busyId !== null}
                  onOpen={() =>
                    onOpenViewer({
                      slides: itemConcepts.map((c) => ({
                        id: c.id,
                        imageUrl: originalImage(c),
                        label: conceptLabel(c, concepts),
                        description: c.description,
                      })),
                      index: idx,
                      onPick: isApproved ? undefined : (id) => run(id, () => onSelectConcept(id)),
                    })
                  }
                  onPick={isApproved ? undefined : () => run(concept.id, () => onSelectConcept(concept.id))}
                />
              ))}
            </div>
          </div>
        )
      ) : (
        <div className="space-y-3.5">
          {/* 지나온 과정: 1차 → 2차 → … (한 단계 이상 진행됐을 때만) */}
          {(steps.length > 1 || choosingRound) && (
            <ol className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px]">
              {steps.map((s, i) => (
                <li key={s.key} className="flex items-center gap-1.5 shrink-0">
                  {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />}
                  <button
                    type="button"
                    onClick={() => openSteps(i)}
                    className={`flex items-center gap-1.5 pl-1 pr-2 py-1 border transition-colors ${
                      i === steps.length - 1 && !choosingRound
                        ? 'border-zinc-900 bg-white text-zinc-900 font-bold'
                        : 'border-zinc-200 bg-white/60 text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    <img src={s.imageUrl} alt="" className="w-7 h-7 object-contain bg-zinc-50" />
                    <span>
                      {s.stage} <span className="font-semibold">{s.name}</span>
                    </span>
                  </button>
                </li>
              ))}
              {choosingRound && (
                <li className="flex items-center gap-1.5 shrink-0">
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="px-2 py-2 border border-dashed border-blue-400 text-blue-700 font-bold">
                    {roundLabel(choosingRound)} 고르는 중
                  </span>
                </li>
              )}
            </ol>
          )}

          {choosingRound ? (
            /* N차 수정안이 여러 개 도착: 하나 고르기 */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="text-sm font-bold text-zinc-900">
                  {roundLabel(choosingRound)} {choosingRound.options.length}개 중 하나를 골라 주세요
                </p>
                {reopenRound !== null && (
                  <button
                    type="button"
                    onClick={() => setReopenRound(null)}
                    className="text-xs text-zinc-500 hover:text-zinc-900 underline underline-offset-2"
                  >
                    그대로 둘게요
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
                {choosingRound.options.map((v: ConceptVersion, idx) => {
                  const isPicked = choosingRound.picked?.id === v.id;
                  return (
                    <div key={v.id} className={isPicked ? 'ring-2 ring-zinc-900' : ''}>
                      <OptionTile
                        imageUrl={v.imageUrl}
                        label={`${optionLabel(choosingRound, v)}${isPicked ? ' · 지금 선택' : ''}`}
                        description={meaningfulNote(v.changeSummary)}
                        picking={busyId === v.id}
                        disabled={busyId !== null || isPicked}
                        onOpen={() =>
                          onOpenViewer({
                            slides: choosingRound.options.map((o) => ({
                              id: o.id,
                              imageUrl: o.imageUrl,
                              label: `${roundLabel(choosingRound)} · ${optionLabel(choosingRound, o)}`,
                              description: meaningfulNote(o.changeSummary),
                            })),
                            index: idx,
                            pickedId: choosingRound.picked?.id,
                            onPick: isApproved
                              ? undefined
                              : (id) =>
                                  run(id, async () => {
                                    await onSelectVersion(item.id, id);
                                    setReopenRound(null);
                                  }),
                          })
                        }
                        onPick={
                          isApproved || isPicked
                            ? undefined
                            : () =>
                                run(v.id, async () => {
                                  await onSelectVersion(item.id, v.id);
                                  setReopenRound(null);
                                })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            current && (
              /* 지금 시안 (가장 최근에 결정된 안) */
              <div className="bg-white shadow-[0_12px_45px_rgba(0,0,0,0.035)] border border-zinc-100 overflow-hidden">
                <div className="p-4 sm:p-6 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    {(current.isFinal || current.key === 'r1') && (
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold ${
                          current.isFinal ? 'bg-zinc-900 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                        }`}
                      >
                        {current.isFinal ? '최종 시안' : '1차 선택'}
                      </span>
                    )}
                    <h3 className="text-xl sm:text-2xl font-extrabold text-zinc-900 tracking-tight">
                      {conceptLabel(chosen, concepts)}
                      {current.key !== 'r1' && !current.isFinal && (
                        <span className="text-zinc-400 font-bold"> · {current.stage} {current.name}</span>
                      )}
                      {current.isFinal && current.name && <span className="text-zinc-400 font-bold"> · {current.name}</span>}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {previous && (
                      <button
                        type="button"
                        onClick={() => setShowCompare((v) => !v)}
                        className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                          showCompare
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-900'
                        }`}
                      >
                        {showCompare ? '지금 시안만 보기' : '이전 단계와 비교'}
                      </button>
                    )}
                    {chosen.linkEnabled && chosen.linkUrl && (
                      <a
                        href={chosen.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold flex items-center gap-1.5 border border-zinc-200"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                        <span>{chosen.linkTitle || '시안 링크'}</span>
                      </a>
                    )}
                    {!isApproved &&
                      (lastRound && lastRound.options.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setReopenRound(lastRound.number)}
                          className="px-3 py-1.5 bg-white text-zinc-600 text-xs font-semibold border border-zinc-200 hover:border-zinc-900 hover:text-zinc-900 flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{roundLabel(lastRound)} 다른 안으로</span>
                        </button>
                      ) : rounds.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => onRequestCancelSelection(item, chosen)}
                          className="px-3 py-1.5 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-zinc-600 text-xs font-semibold border border-zinc-200 flex items-center gap-1.5"
                          title="선택을 취소하고 1차 시안 목록으로 돌아갑니다"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>다른 시안으로 바꾸기</span>
                        </button>
                      ) : null)}
                  </div>
                </div>

                {showCompare && previous ? (
                  <div className="p-4 sm:p-6 bg-zinc-50/70 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[previous, current].map((s, i) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => openSteps(steps.length - 2 + i)}
                        className={`bg-white border text-left overflow-hidden cursor-zoom-in ${
                          i === 1 ? 'border-zinc-900' : 'border-zinc-200'
                        }`}
                      >
                        <div className="px-3 py-2 border-b border-zinc-100 text-xs font-bold text-zinc-800">
                          {i === 1 ? '지금' : '이전'} · {s.stage} {s.name}
                        </div>
                        <div className="p-4 flex items-center justify-center min-h-[240px]">
                          <img src={s.imageUrl} alt="" className="max-h-60 max-w-full object-contain" />
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSteps(steps.length - 1)}
                    className="relative block w-full aspect-[4/3] sm:aspect-[21/9] sm:max-h-96 bg-zinc-50/60 p-2 sm:p-6 cursor-zoom-in group overflow-hidden"
                    aria-label="크게 보기"
                  >
                    <img
                      src={current.imageUrl}
                      alt={conceptLabel(chosen, concepts)}
                      className="w-full h-full object-contain group-hover:scale-[1.01] transition-transform duration-300"
                    />
                  </button>
                )}

                <div className="p-4 sm:p-6 pt-3 space-y-2">
                  {meaningfulNote(current.note) && (
                    <div className="p-3 bg-blue-50/60 border border-blue-100 text-xs text-blue-900">
                      <strong>이번에 바뀐 점:</strong> {current.note}
                    </div>
                  )}
                  {current.isFinal && !isApproved && (
                    <p className="text-xs text-zinc-600">
                      최종 시안입니다. 마음에 드시면 아래에서 최종 승인을 눌러 주세요.
                    </p>
                  )}
                  {!current.isFinal && rounds.length === 0 && !isApproved && (
                    <p className="text-xs text-zinc-500">
                      고칠 점을 아래에 남겨 주시면 디자이너가 다듬은 수정안을 이 자리에 올려 드려요.
                    </p>
                  )}
                  {chosen.description && (
                    <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed font-light">{chosen.description}</p>
                  )}
                  {(chosen.colorFontDescription || chosen.usageRecommendation) && (
                    <div className="pt-2.5 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-500">
                      {chosen.colorFontDescription && (
                        <div className="flex items-start gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
                          <span>{chosen.colorFontDescription}</span>
                        </div>
                      )}
                      {chosen.usageRecommendation && (
                        <div className="flex items-start gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
                          <span>{chosen.usageRecommendation}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {!isApproved && !choosingRound && (
            <InlineItemFeedback
              item={item}
              selectedConcept={chosen}
              comments={comments}
              tokensRemaining={remainingTokens}
              tokensTotal={tokensTotal}
              onAddComment={onAddComment}
            />
          )}
        </div>
      )}
    </section>
  );
}
