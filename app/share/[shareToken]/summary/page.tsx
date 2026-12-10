'use client';

import { groupOf, itemGroups } from '@/lib/utils/choice-groups';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FinalApprovalModal } from '@/components/revisions/final-approval-modal';
import { ImageViewerModal } from '@/components/shared/image-viewer-modal';
import { Project, Concept, DesignItem, Selection } from '@/types';
import { getProjectRepository } from '@/lib/repositories';
import { formatDateKR, formatDateTimeKR, getProjectStatusLabel } from '@/lib/utils/format';
import { conceptLabel } from '@/lib/utils/concept-label';
import { currentDraft, draftRounds, optionLabel, roundLabel } from '@/lib/utils/rounds';
import {
  Trophy,
  ArrowLeft,
  CheckCircle2,
  Send,
  Sparkles,
  Layers,
  Check,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ClientSummaryPage() {
  const params = useParams();
  const shareToken = params.shareToken as string;

  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [studioLogo, setStudioLogo] = useState<string | null>(null);
  const [studioLogoHeight, setStudioLogoHeight] = useState<number>(36);

  // Modals state
  const [isFinalApprovalModalOpen, setIsFinalApprovalModalOpen] = useState(false);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerConceptIdx, setViewerConceptIdx] = useState(0);

  const loadProject = async () => {
    try {
      if (!project) setIsLoading(true);
      const repo = getProjectRepository();
      const [proj, profile] = await Promise.all([
        repo.getProjectByShareToken(shareToken),
        repo.getStudioProfile(shareToken),
      ]);
      if (!proj) {
        setError('주소가 잘못되었거나 더 이상 쓰지 않는 링크입니다.');
        return;
      }
      setProject(proj);
      setStudioLogo(profile?.logoUrl || proj.companyLogoUrl || null);
      setStudioLogoHeight(profile?.logoHeight || proj.companyLogoHeight || 36);
    } catch {
      setError('불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [shareToken]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FBFBFA]">
        <div className="text-center space-y-3 p-8 bg-white shadow-[0_12px_45px_rgba(0,0,0,0.035)]">
          <div className="w-8 h-8 border-2 border-zinc-900 border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">
            불러오는 중입니다…
          </p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FBFBFA] px-4">
        <div className="max-w-md w-full bg-white p-8 shadow-[0_12px_45px_rgba(0,0,0,0.04)] text-center space-y-4">
          <div className="w-12 h-12 bg-zinc-100 text-zinc-800 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-zinc-900">링크를 열 수 없습니다</h2>
          <p className="text-xs text-zinc-500">{error || '프로젝트를 찾을 수 없습니다.'}</p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-block px-5 py-2.5 bg-zinc-900 text-white text-xs font-medium shadow-sm hover:bg-zinc-800 transition-colors"
            >
              다시 시도하기
            </button>
          </div>
        </div>
      </div>
    );
  }

  const designItems = project.designItems || [];
  const concepts = project.concepts || [];
  const selections = project.selections || [];
  const comments = project.comments || [];
  const tokensTotal = project.feedbackTokensTotal ?? 5;
  const tokensUsed = project.feedbackTokensUsed ?? comments.filter((c) => c.authorType === 'client').length;
  const remainingRequests = Math.max(0, tokensTotal - tokensUsed);
  const isApproved = project.status === 'approved';
  const statusInfo = getProjectStatusLabel(project.status);

  // Group candidate concept per design item
  // 한 항목에서 시안을 여러 개 고를 수 있어서, 고른 시안마다 카드 한 장
  const itemCandidatePairs = designItems.flatMap((item) => {
    const sels = selections.filter((s) => s.itemId === item.id && concepts.some((c) => c.id === s.conceptId));
    return (sels.length > 0 ? sels : [undefined]).map((sel) => pairFor(item, sel));
  });
  function pairFor(item: (typeof designItems)[number], sel: (typeof selections)[number] | undefined) {
    const chosenConcept = sel ? concepts.find((c) => c.id === sel.conceptId) : null;
    const cur = chosenConcept ? currentDraft(chosenConcept, sel) : null;
    const rounds = draftRounds(chosenConcept, sel);
    const round = cur?.version ? rounds.find((r) => r.number === cur.roundNumber) || null : null;
    const last = rounds[rounds.length - 1];
    return {
      item,
      selection: sel,
      concept: chosenConcept,
      imageUrl: cur?.imageUrl || chosenConcept?.thumbnailUrl || '',
      stage: round && cur?.version ? `${roundLabel(round)} ${optionLabel(round, cur.version)}`.trim() : '',
      isFinal: Boolean(round?.isFinal),
      awaitingChoice: Boolean(last && !last.picked),
    };
  }

  // 나눠 고르기 항목은 시안이 있는 묶음을 모두 골라야 '고른 항목'
  const selectedCount = designItems.filter((item) => {
    const picked = itemCandidatePairs.filter((p) => p.item.id === item.id && p.concept).map((p) => p.concept!);
    if (picked.length === 0) return false;
    const groups = itemGroups(item).filter((g) => concepts.some((c) => c.itemId === item.id && groupOf(c, item) === g));
    return groups.every((g) => picked.some((c) => groupOf(c, item) === g));
  }).length;
  const isAllSelected =
    designItems.length > 0 &&
    selectedCount === designItems.length &&
    !itemCandidatePairs.some((p) => p.awaitingChoice);

  // Final approval
  const handleConfirmFinalApprove = async () => {
    const repo = getProjectRepository();
    await repo.approveFinalProject(project.id);
    await loadProject();
  };

  return (
    <div onContextMenu={(e) => e.preventDefault()} className="min-h-screen flex flex-col bg-[#FBFBFA] pb-24 select-none">
      {/* Client Header */}
      <header
        className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md shadow-[0_2px_16px_rgba(0,0,0,0.03)] border-b border-zinc-100 transition-all"
        style={{ minHeight: `${Math.max(64, studioLogoHeight + 20)}px` }}
      >
        <div
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between py-2 sm:py-2.5 transition-all"
          style={{ minHeight: `${Math.max(64, studioLogoHeight + 20)}px` }}
        >
          {/* Design Studio Company Logo Slot */}
          <div className="flex items-center transition-all" style={{ height: `${studioLogoHeight}px` }}>
            {(studioLogo || project.companyLogoUrl) ? (
              <div className="max-w-[280px] flex items-center transition-all" style={{ height: `${studioLogoHeight}px` }}>
                <img
                  src={studioLogo || project.companyLogoUrl}
                  alt="디자인 업체 로고"
                  className="w-auto object-contain transition-all"
                  style={{ height: `${studioLogoHeight}px`, maxHeight: `${studioLogoHeight}px` }}
                />
              </div>
            ) : null}
          </div>

          {/* Right Status Badge */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 bg-zinc-100 text-zinc-800 shadow-sm">
              {statusInfo.label}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        {/* Navigation back */}
        <div className="flex items-center justify-between">
          <Link
            href={`/share/${shareToken}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 px-3 py-1.5 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>시안 검토 목록으로 돌아가기</span>
          </Link>

          <Link
            href={`/share/${shareToken}/estimate`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-800 hover:text-zinc-950 px-3 py-1.5 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-all"
          >
            <span>견적서 확인</span>
          </Link>
        </div>

        {/* Banner */}
        <div className="bg-white shadow-[0_4px_24px_rgba(0,0,0,0.035)] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[11.3px] font-semibold text-white bg-black px-2.5 py-0.5 rounded-md shadow-sm">
                  {project.companyName || '고객사'}
                </span>
                <span className="text-xs text-zinc-500 font-normal">
                  {project.clientName}님이 고른 시안입니다.
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
                고른 시안 모아 보기
              </h1>
              <p className="text-xs sm:text-sm text-zinc-600 max-w-3xl leading-relaxed">
                {isApproved
                  ? `승인 완료${project.approvedAt ? ` · ${formatDateTimeKR(project.approvedAt)}` : ''}`
                  : '항목마다 고른 시안을 확인하고, 이대로 좋으면 최종 승인을 눌러 주세요.'}
              </p>
            </div>

            {/* Selection Status meter */}
            <div className="flex-shrink-0 bg-zinc-50/80 p-5 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div>
                <span className="text-[11px] font-semibold text-zinc-400 block">
                  고른 항목
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-bold text-zinc-900">
                    {selectedCount} / {designItems.length}개 항목
                  </span>
                  <span className={`text-xs font-semibold ${isAllSelected ? 'text-emerald-700' : 'text-blue-700'}`}>
                    ({isAllSelected ? '모두 골랐어요' : '아직 남았어요'})
                  </span>
                </div>
                <span className="text-[11px] text-zinc-400 block mt-1">
                  남은 수정 요청: <strong>{remainingRequests}회</strong>
                </span>
              </div>

              {!isApproved && (
                <button
                  type="button"
                  onClick={() => setIsFinalApprovalModalOpen(true)}
                  disabled={selectedCount === 0}
                  className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs tracking-wide shadow-[0_4px_14px_rgba(16,185,129,0.25)] transition-all flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>최종 승인</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Selected Candidates Grid by Design Item */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-zinc-900">
              항목별로 고른 시안 ({selectedCount}/{designItems.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {itemCandidatePairs.map(({ item, selection, concept, imageUrl, stage, isFinal, awaitingChoice }) => {
              const isSelected = Boolean(concept);

              return (
                <div
                  key={`${item.id}-${concept?.id || 'none'}`}
                  className={`bg-white flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'shadow-[0_12px_45px_rgba(0,0,0,0.045)]'
                      : 'shadow-[0_4px_24px_rgba(0,0,0,0.02)] bg-zinc-50/50'
                  }`}
                >
                  {/* Item Header */}
                  <div className="p-5 border-b border-zinc-100 flex items-center justify-between bg-white">
                    <div>
                      <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider block">
                        디자인 항목
                      </span>
                      <h3 className="text-lg font-bold text-zinc-900 mt-0.5">{item.name}</h3>
                    </div>

                    {isSelected ? (
                      <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-800 flex items-center gap-1 shadow-sm">
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        골랐어요
                      </span>
                    ) : (
                      <span className="text-xs font-medium px-2.5 py-1 bg-zinc-100 text-zinc-500">
                        아직 안 골랐어요
                      </span>
                    )}
                  </div>

                  {/* Body Image & Details */}
                  {concept ? (
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        {/* Concept Image */}
                        <div
                          onClick={() => {
                            const idx = concepts.findIndex((c) => c.id === concept.id);
                            setViewerConceptIdx(idx >= 0 ? idx : 0);
                            setIsViewerOpen(true);
                          }}
                          className="relative aspect-[16/10] bg-zinc-50 overflow-hidden cursor-pointer group mb-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
                        >
                          <img
                            src={imageUrl}
                            alt={conceptLabel(concept, concepts)}
                            className="w-full h-full object-contain p-3 group-hover:scale-102 transition-transform duration-300"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                          {selection?.selectionType === 'worldcup_winner' && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 flex items-center gap-1">
                              <Trophy className="w-3 h-3 text-amber-600" />
                              월드컵 우승
                            </span>
                          )}
                          {isFinal ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-zinc-900 text-white">최종 시안</span>
                          ) : stage ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200">
                              {stage}
                            </span>
                          ) : null}
                          {awaitingChoice && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200">
                              새 수정안 고르는 중
                            </span>
                          )}
                        </div>

                        {/* 시안 제목 삭제, 01 보조문구를 더 진한 블랙색상폰트로 변경하고 사이즈 확대 */}
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-lg sm:text-xl font-extrabold text-zinc-900 tracking-tight">
                            {conceptLabel(concept, concepts)}
                          </h4>
                          {concept.linkEnabled && concept.linkUrl && (
                            <a
                              href={concept.linkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold px-2.5 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-900 rounded-lg flex items-center gap-1 transition-colors shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                              <span>{concept.linkTitle || '외부 링크'}</span>
                            </a>
                          )}
                        </div>

                        {/* 후보요약 페이지에서는 시안 설명 삭제 */}

                        {selection?.reason && (
                          <div className="mt-3 p-2.5 bg-zinc-50 text-xs text-zinc-600">
                            <strong>선택 사유:</strong> {selection.reason}
                          </div>
                        )}
                      </div>

                      {/* Footer button */}
                      <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-zinc-400">{concept.colorFontDescription || ''}</span>
                        {!isApproved && (
                          <Link
                            href={`/share/${shareToken}#design-item-${item.id}`}
                            className="text-xs font-semibold text-zinc-700 hover:text-zinc-950 shrink-0"
                          >
                            다른 시안으로 바꾸기 →
                          </Link>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center flex-1 flex flex-col items-center justify-center space-y-3">
                      <div className="w-10 h-10 bg-zinc-100 flex items-center justify-center text-zinc-400">
                        <Layers className="w-5 h-5" />
                      </div>
                      <p className="text-xs text-zinc-500">
                        <strong>{item.name}</strong> 시안을 아직 고르지 않았습니다.
                      </p>
                      <Link
                        href={`/share/${shareToken}`}
                        className="px-4 py-2 bg-zinc-900 text-white text-xs font-medium shadow-sm hover:bg-zinc-800 transition-colors"
                      >
                        시안 고르러 가기
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Revision & Final Approval Actions */}
        <div className="bg-white shadow-[0_4px_24px_rgba(0,0,0,0.035)] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center md:text-left">
            <h3 className="text-lg font-bold text-zinc-900">
              {isApproved ? `승인 완료${project.approvedAt ? ` · ${formatDateTimeKR(project.approvedAt)}` : ''}` : '이대로 확정할까요?'}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500">
              {isApproved
                ? '디자이너에게 승인 내용이 전달되었습니다. 추가로 고칠 점이 생기면 디자이너와 상의해 주세요.'
                : '고칠 점이 있으면 시안 화면으로 돌아가 수정 요청을 보내고, 없으면 최종 승인을 눌러 주세요.'}
            </p>
          </div>

          {!isApproved && (
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <Link
                href={`/share/${shareToken}/estimate`}
                className="w-full sm:w-auto px-5 py-3 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-semibold text-xs tracking-wide transition-colors flex items-center justify-center gap-2"
              >
                <span>견적서 확인</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsFinalApprovalModalOpen(true)}
                disabled={selectedCount === 0}
                className="w-full sm:w-auto px-6 py-3 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs tracking-wide shadow-[0_4px_14px_rgba(0,0,0,0.1)] transition-all flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>최종 승인</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      <FinalApprovalModal
        isOpen={isFinalApprovalModalOpen}
        onClose={() => setIsFinalApprovalModalOpen(false)}
        items={itemCandidatePairs
          .filter((p) => p.concept)
          .map((p) => ({
            itemName: p.item.name,
            label: `${groupOf(p.concept!, p.item) ? `${groupOf(p.concept!, p.item)}: ` : ''}${conceptLabel(p.concept!, concepts)}${p.stage ? ` · ${p.stage}` : ''}`,
            imageUrl: p.imageUrl,
          }))}
        unselectedCount={designItems.length - selectedCount}
        onConfirmApprove={handleConfirmFinalApprove}
      />

      <ImageViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        concepts={concepts}
        initialConceptIndex={viewerConceptIdx}
        comments={comments}
        selections={selections}
        onToggleSelect={() => {}}
        onAddComment={async () => {}}
        allConcepts={concepts}
        readOnly
      />
    </div>
  );
}
