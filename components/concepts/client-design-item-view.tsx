'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { DesignItem, Concept, PinComment, Selection } from '@/types';
import { InlineItemFeedback } from './inline-item-feedback';
import { OrderLinksView } from '@/components/order-links/order-links';
import { groupOf, itemGroups } from '@/lib/utils/choice-groups';
import { conceptLabel } from '@/lib/utils/concept-label';
import {
  awaitingClient,
  DraftRound,
  draftRounds,
  originalImage,
  optionLabel,
  roundLabel,
} from '@/lib/utils/rounds';
import { Trophy, Check, RotateCcw, Palette, Compass, ExternalLink, Hourglass, Image as ImageIcon } from 'lucide-react';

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
  /** 여러 개 고른 항목에서 하나만 빼기 */
  onUnselectConcept: (conceptId: string) => Promise<void> | void;
  /** 레퍼런스와 비교 창 열기 (레퍼런스가 있을 때만 버튼이 보인다) */
  onOpenReferences?: () => void;
  onAddComment: (data: {
    conceptId: string;
    content: string;
    positionX?: number;
    positionY?: number;
    authorName: string;
    authorType: 'designer' | 'client';
  }) => Promise<void>;
  onUpdateComment?: (commentId: string, updates: { content?: string; deleted?: boolean }) => Promise<void>;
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


const meaningfulNote = (note?: string) =>
  note && !/^(제?\d+차 (수정 )?(시안|수정안)|최종 (확정 )?시안( 납품본)?|v\d+ 수정본)$/.test(note.trim()) ? note : undefined;

/** 고객이 고른 1차 시안 하나의 진행 흐름: 1차 → 2차 → … → 최종 */
/** 디자이너가 '준비 중'을 눌러 둔 자리: 시안 대신 보이는 그림 */
function PreparingTile({ wide = false, label = '시안 준비 중' }: { wide?: boolean; label?: string }) {
  return (
    <div
      className={`bg-white shadow-[0_12px_45px_rgba(0,0,0,0.035)] border border-zinc-100 overflow-hidden ${wide ? '' : 'flex flex-col'}`}
      aria-label={label}
    >
      <div
        className={`relative w-full ${wide ? 'aspect-[4/3] sm:aspect-[21/9] sm:max-h-72' : 'aspect-[4/3]'} bg-[repeating-linear-gradient(135deg,#f8fafc_0_14px,#f1f5f9_14px_28px)] flex flex-col items-center justify-center gap-3`}
      >
        <div className="w-14 h-14 rounded-full bg-white shadow-sm border border-zinc-200 flex items-center justify-center">
          <Hourglass className="w-6 h-6 text-zinc-500 animate-[spin_3s_ease-in-out_infinite]" />
        </div>
        <div className="text-center space-y-0.5">
          <p className="text-base font-extrabold text-zinc-800 tracking-tight">{label}</p>
          <p className="text-xs text-zinc-500">디자이너가 만들고 있어요. 올라오면 여기서 바로 보실 수 있어요.</p>
        </div>
      </div>
    </div>
  );
}

function DraftTrack({
  item,
  chosen,
  selection,
  concepts,
  comments,
  remainingTokens,
  tokensTotal,
  isApproved,
  removeLabel,
  onRemove,
  hideFeedback = false,
  onSelectVersion,
  onOpenViewer,
  onAddComment,
  onUpdateComment,
}: {
  item: DesignItem;
  chosen: Concept;
  selection: Selection;
  concepts: Concept[];
  comments: PinComment[];
  remainingTokens: number;
  tokensTotal: number;
  isApproved: boolean;
  removeLabel: string;
  onRemove?: () => void;
  hideFeedback?: boolean;
  onSelectVersion: (itemId: string, versionId: string) => Promise<void> | void;
  onOpenViewer: (req: ViewerRequest) => void;
  onAddComment: ClientDesignItemViewProps['onAddComment'];
  onUpdateComment?: ClientDesignItemViewProps['onUpdateComment'];
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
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

  const rounds = draftRounds(chosen, selection);
  const lastRound: DraftRound | undefined = rounds[rounds.length - 1];

  // 지금 고객이 골라야 하는 차수 (안이 여럿인데 아직 안 골랐거나, 다시 고르는 중)
  const choosingRound =
    lastRound && lastRound.options.length > 1 && (!lastRound.picked || reopenRound === lastRound.number)
      ? lastRound
      : null;

  // 차수별 블록: 1차(고른 시안) → 2차 → 3차 … 차곡차곡 쌓인다. 이전 단계는 지워지지 않는다.
  type Opt = { id: string; imageUrl: string; label: string; note?: string };
  type Block = { key: string; title: string; options: Opt[]; pickedId: string | null; round?: DraftRound };
  const blocks: Block[] = [
    {
      key: 'r1',
      title: '1차 시안',
      options: [{ id: chosen.id, imageUrl: originalImage(chosen), label: conceptLabel(chosen, concepts) }],
      pickedId: chosen.id,
    },
  ];
  for (const r of rounds) {
    blocks.push({
      key: `r${r.number}`,
      title: roundLabel(r),
      options: r.options.map((o) => ({ id: o.id, imageUrl: o.imageUrl, label: optionLabel(r, o), note: o.changeSummary })),
      pickedId: r.picked?.id || null,
      round: r,
    });
  }
  const lastBlock = blocks[blocks.length - 1];
  const earlierBlocks = blocks.slice(0, -1);
  const current = !choosingRound ? lastBlock.options.find((o) => o.id === lastBlock.pickedId) : undefined;
  const isFinalNow = Boolean(lastBlock.round?.isFinal);
  // 새 수정안이 하나만 왔고 고객이 아직 확인하지 않았으면 "이걸로 할게요"로 확인받는다
  const needsConfirm = !isApproved && !choosingRound && Boolean(current) && awaitingClient(chosen, selection);

  const openBlock = (b: Block, id: string) =>
    onOpenViewer({
      slides: b.options.map((o) => ({
        id: o.id,
        imageUrl: o.imageUrl,
        label: [b.title, o.label].filter(Boolean).join(' · '),
        description: meaningfulNote(o.note),
      })),
      index: Math.max(0, b.options.findIndex((o) => o.id === id)),
    });

  return (
    <div className="-space-y-px">
      {/* 지난 단계: 작게 남겨 둔다 (누르면 크게) */}
      {earlierBlocks.map((b) => (
        <div key={b.key} className="flex items-center gap-3 p-2.5 bg-white border border-zinc-100">
          <span className="w-16 shrink-0 text-[11px] font-bold text-zinc-500">{b.title}</span>
          <div className="flex items-center gap-1.5">
            {b.options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => openBlock(b, o.id)}
                className={`relative w-14 h-14 bg-zinc-50 overflow-hidden cursor-zoom-in ${
                  o.id === b.pickedId ? 'ring-2 ring-zinc-900' : 'opacity-40 hover:opacity-80'
                }`}
                aria-label={[b.title, o.label].filter(Boolean).join(' ')}
              >
                <img src={o.imageUrl} alt="" className="w-full h-full object-contain" />
              </button>
            ))}
          </div>
          <span className="text-xs text-zinc-600 truncate">{b.options.find((o) => o.id === b.pickedId)?.label || ''}</span>
        </div>
      ))}

      {choosingRound ? (
        /* 이번 차수 안이 여러 개: 하나 고르기 */
        <div className="space-y-2.5 pt-4 pb-1">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <p className="text-sm font-bold text-zinc-900">
              {lastBlock.title} {lastBlock.options.length}개 중 하나를 골라 주세요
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
            {lastBlock.options.map((o) => {
              const isPicked = lastBlock.pickedId === o.id;
              const pickVersion = (id: string) =>
                run(id, async () => {
                  await onSelectVersion(item.id, id);
                  setReopenRound(null);
                });
              return (
                <div key={o.id} className={isPicked ? 'ring-2 ring-zinc-900' : ''}>
                  <OptionTile
                    imageUrl={o.imageUrl}
                    label={o.label}
                    description={meaningfulNote(o.note)}
                    picking={busyId === o.id}
                    disabled={busyId !== null}
                    onOpen={() =>
                      onOpenViewer({
                        slides: lastBlock.options.map((x) => ({
                          id: x.id,
                          imageUrl: x.imageUrl,
                          label: `${lastBlock.title} · ${x.label}`,
                          description: meaningfulNote(x.note),
                        })),
                        index: lastBlock.options.indexOf(o),
                        pickedId: lastBlock.pickedId,
                        onPick: isApproved ? undefined : pickVersion,
                      })
                    }
                    onPick={isApproved || isPicked ? undefined : () => pickVersion(o.id)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        current && (
          /* 지금 단계: 크게 */
          <div className="bg-white shadow-[0_12px_45px_rgba(0,0,0,0.035)] border border-zinc-100 overflow-hidden">
            <div className="px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100">
              <h3 className="text-lg sm:text-xl font-extrabold text-zinc-900 tracking-tight">
                {lastBlock.title}
                {current.label && <span className="text-zinc-400"> · {current.label}</span>}
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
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
                {needsConfirm && current && (
                  <button
                    type="button"
                    onClick={() => run(current.id, () => onSelectVersion(item.id, current.id))}
                    disabled={Boolean(busyId)}
                    className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{busyId === current.id ? '저장하는 중…' : '이걸로 할게요'}</span>
                  </button>
                )}
                {!isApproved &&
                  (lastBlock.options.length > 1 && lastBlock.round ? (
                    <button
                      type="button"
                      onClick={() => setReopenRound(lastBlock.round!.number)}
                      className="px-3 py-1.5 bg-white text-zinc-600 text-xs font-semibold border border-zinc-200 hover:border-zinc-900 hover:text-zinc-900 flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>다른 안으로 바꾸기</span>
                    </button>
                  ) : rounds.length === 0 && onRemove ? (
                    <button
                      type="button"
                      onClick={onRemove}
                      className="px-3 py-1.5 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-zinc-600 text-xs font-semibold border border-zinc-200 flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{removeLabel}</span>
                    </button>
                  ) : null)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => openBlock(lastBlock, current.id)}
              className="relative block w-full aspect-[4/3] sm:aspect-[21/9] sm:max-h-96 bg-zinc-50/60 p-2 sm:p-6 cursor-zoom-in group overflow-hidden"
              aria-label="크게 보기"
            >
              <img
                src={current.imageUrl}
                alt={lastBlock.title}
                className="w-full h-full object-contain group-hover:scale-[1.01] transition-transform duration-300"
              />
            </button>

            <div className="p-4 sm:p-6 pt-3 space-y-2">
              {meaningfulNote(current.note) && (
                <div className="p-3 bg-blue-50/60 border border-blue-100 text-xs text-blue-900">
                  <strong>이번에 바뀐 점:</strong> {current.note}
                </div>
              )}
              {isFinalNow && !isApproved && (
                <p className="text-xs text-zinc-600">마음에 드시면 아래에서 최종 승인을 눌러 주세요.</p>
              )}
              {rounds.length === 0 && chosen.description && (
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed font-light">{chosen.description}</p>
              )}
              {rounds.length === 0 && (chosen.colorFontDescription || chosen.usageRecommendation) && (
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

      {!isApproved && !choosingRound && !hideFeedback && (
        <InlineItemFeedback
          item={item}
          selectedConcept={chosen}
          comments={comments}
          tokensRemaining={remainingTokens}
          tokensTotal={tokensTotal}
          onAddComment={onAddComment}
          onUpdateComment={onUpdateComment}
        />
      )}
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
  onUnselectConcept,
  onOpenReferences,
  onAddComment,
  onUpdateComment,
}: ClientDesignItemViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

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
  const maxPicks = Math.max(1, item.maxPicks || 1);
  const picks = selections
    .filter((s) => s.itemId === item.id)
    .map((s) => ({ selection: s, concept: concepts.find((c) => c.id === s.conceptId) }))
    .filter((p): p is { selection: Selection; concept: Concept } => Boolean(p.concept));
  const pickedIds = new Set(picks.map((p) => p.concept.id));
  const unpicked = itemConcepts.filter((c) => !pickedIds.has(c.id));
  const canPickMore = !isApproved && picks.length > 0 && picks.length < maxPicks && unpicked.length > 0;

  const pickConcept = (id: string) => run(id, () => onSelectConcept(id));
  // 나눠 고르기 (예: 로고 → 잉크·도장 스타일). 묶음마다 하나씩 고른다
  const groups = itemGroups(item);
  const viewerFor = (list: Concept[], idx: number, pick?: (id: string) => void): ViewerRequest => ({
    slides: list.map((c) => ({
      id: c.id,
      imageUrl: originalImage(c),
      label: conceptLabel(c, concepts),
      description: c.description,
    })),
    index: idx,
    onPick: pick,
  });

  const gridHeading =
    itemConcepts.length <= 1
      ? '1차 시안'
      : maxPicks === 1
      ? `1차 시안 ${itemConcepts.length}개 중 하나를 골라 주세요`
      : `1차 시안 ${itemConcepts.length}개 중 마음에 드는 걸 골라 주세요 (최대 ${Math.min(maxPicks, itemConcepts.length)}개)`;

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
          {item.orderLinksPublic && item.orderLinks && item.orderLinks.length > 0 && (
            <div className="pt-1">
              <OrderLinksView links={item.orderLinks} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
        {onOpenReferences && (item.referenceImages || []).length > 0 && (
          <button
            type="button"
            onClick={onOpenReferences}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold border border-zinc-200 transition-colors"
          >
            <ImageIcon className="w-3.5 h-3.5 text-zinc-500" />
            <span>레퍼런스와 비교</span>
          </button>
        )}
        {canRunWorldcup && picks.length === 0 && groups.length === 0 && (
          <Link
            href={`/share/${shareToken}/worldcup?itemId=${item.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold border border-zinc-200 transition-colors"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>시안 월드컵</span>
          </Link>
        )}
        </div>
      </div>

      {groups.length > 0 ? (
        /* 나눠 고르기: 묶음마다 차례로 하나씩 */
        <div className="-space-y-px">
        <div className="space-y-10">
          {groups.map((g, gi) => {
            const gConcepts = itemConcepts.filter((c) => groupOf(c, item) === g);
            const gPick = picks.find((p) => groupOf(p.concept, item) === g);
            return (
              <div key={g} className="space-y-3">
                <div className="flex items-center gap-2 px-0.5">
                  <span className="w-5 h-5 shrink-0 inline-flex items-center justify-center bg-zinc-900 text-white text-[11px] font-bold">
                    {gi + 1}
                  </span>
                  <p className="text-sm font-bold text-zinc-900">
                    {g}
                    {!gPick && gConcepts.length > 1 && (
                      <span className="font-normal text-zinc-500"> · {gConcepts.length}개 중 하나를 골라 주세요</span>
                    )}
                  </p>
                  {gPick && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <Check className="w-3.5 h-3.5" />
                      골랐어요
                    </span>
                  )}
                </div>
                {gConcepts.length === 0 ? (
                  <div className="p-6 bg-white text-center text-xs text-zinc-400">아직 올라온 시안이 없습니다.</div>
                ) : gPick ? (
                  <DraftTrack
                    item={item}
                    chosen={gPick.concept}
                    selection={gPick.selection}
                    concepts={concepts}
                    comments={comments}
                    remainingTokens={remainingTokens}
                    tokensTotal={tokensTotal}
                    isApproved={isApproved}
                    removeLabel="다른 걸로 바꾸기"
                    onRemove={() => onUnselectConcept(gPick.concept.id)}
                    hideFeedback
                    onSelectVersion={onSelectVersion}
                    onOpenViewer={onOpenViewer}
                    onAddComment={onAddComment}
                    onUpdateComment={onUpdateComment}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
                    {gConcepts.map((concept, idx) => (
                      <OptionTile
                        key={concept.id}
                        imageUrl={originalImage(concept)}
                        label={conceptLabel(concept, concepts)}
                        description={concept.description}
                        link={concept.linkEnabled && concept.linkUrl ? { url: concept.linkUrl, title: concept.linkTitle } : undefined}
                        picking={busyId === concept.id}
                        disabled={busyId !== null}
                        onOpen={() => onOpenViewer(viewerFor(gConcepts, idx, isApproved ? undefined : pickConcept))}
                        onPick={isApproved ? undefined : () => pickConcept(concept.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
          {item.preparing && (
            <div className="pt-4">
              <PreparingTile wide />
            </div>
          )}
          {/* 수정 요청은 항목에 한 번만 */}
          {!isApproved && picks.length > 0 && (
            <InlineItemFeedback
              item={item}
              selectedConcept={picks[0].concept}
              comments={comments}
              tokensRemaining={remainingTokens}
              tokensTotal={tokensTotal}
              onAddComment={onAddComment}
              onUpdateComment={onUpdateComment}
            />
          )}
        </div>
      ) : picks.length === 0 ? (
        /* 1차: 아직 아무것도 안 골랐을 때 */
        itemConcepts.length === 0 ? (
          item.preparing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
              <PreparingTile />
            </div>
          ) : (
            <div className="p-6 bg-white text-center text-xs text-zinc-400">
              아직 올라온 시안이 없습니다. 디자이너가 시안을 올리면 여기에 보입니다.
            </div>
          )
        ) : (
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-zinc-900 px-0.5">{gridHeading}</p>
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
                  onOpen={() => onOpenViewer(viewerFor(itemConcepts, idx, isApproved ? undefined : pickConcept))}
                  onPick={isApproved ? undefined : () => pickConcept(concept.id)}
                />
              ))}
              {item.preparing && <PreparingTile />}
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* 고른 시안들과 수정 요청을 여백 없이 한 덩어리로 붙인다 */}
          <div className="-space-y-px">
          {picks.map(({ selection, concept }) => (
            <DraftTrack
              key={concept.id}
              item={item}
              chosen={concept}
              selection={selection}
              concepts={concepts}
              comments={comments}
              remainingTokens={remainingTokens}
              tokensTotal={tokensTotal}
              isApproved={isApproved}
              removeLabel={maxPicks > 1 ? '이 시안 빼기' : '다른 시안으로 바꾸기'}
              onRemove={
                picks.length > 1
                  ? () => onUnselectConcept(concept.id)
                  : () => onRequestCancelSelection(item, concept)
              }
              hideFeedback={picks.length > 1}
              onSelectVersion={onSelectVersion}
              onOpenViewer={onOpenViewer}
              onAddComment={onAddComment}
              onUpdateComment={onUpdateComment}
            />
          ))}
          {/* 여러 개 골랐으면 수정 요청은 항목에 한 번만 */}
          {!isApproved && picks.length > 1 && (
            <InlineItemFeedback
              item={item}
              selectedConcept={picks[0].concept}
              comments={comments}
              tokensRemaining={remainingTokens}
              tokensTotal={tokensTotal}
              onAddComment={onAddComment}
              onUpdateComment={onUpdateComment}
            />
          )}
          </div>

          {item.preparing && <PreparingTile wide label="수정안 준비 중" />}

          {/* 더 고를 수 있으면: 남은 1차 시안을 작게 */}
          {canPickMore && (
            <div className="p-3 bg-white border border-dashed border-zinc-300 space-y-2.5">
              <p className="text-xs font-semibold text-zinc-600">
                1차 시안을 {maxPicks - picks.length}개 더 고를 수 있어요
              </p>
              <div className="flex flex-wrap gap-3">
                {unpicked.map((c, idx) => (
                  <div key={c.id} className="w-32 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenViewer(viewerFor(unpicked, idx, pickConcept))}
                      className="block w-32 h-24 bg-zinc-50 overflow-hidden cursor-zoom-in"
                      aria-label={conceptLabel(c, concepts)}
                    >
                      <img src={originalImage(c)} alt="" className="w-full h-full object-contain" />
                    </button>
                    <p className="text-xs font-bold text-zinc-800 truncate">{conceptLabel(c, concepts)}</p>
                    <button
                      type="button"
                      onClick={() => pickConcept(c.id)}
                      disabled={busyId !== null}
                      className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold text-zinc-700 border border-zinc-300 hover:bg-zinc-900 hover:text-white hover:border-zinc-900 disabled:opacity-50"
                    >
                      <Check className="w-3 h-3" />
                      {busyId === c.id ? '저장하는 중…' : '이것도 고를게요'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
