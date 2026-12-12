'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Project, Concept, PinComment, Selection, DesignItem } from '@/types';
import { getProjectRepository } from '@/lib/repositories';
import { ClientDesignItemView, ViewerRequest } from '@/components/concepts/client-design-item-view';
import { FloatingQuickNavigator } from '@/components/concepts/floating-quick-navigator';
import { SlideViewerModal } from '@/components/shared/slide-viewer-modal';
import { groupOf, itemGroups } from '@/lib/utils/choice-groups';
import { ReferenceCompareModal, buildCompareDrafts } from '@/components/references/reference-compare-modal';
import { ConfirmationModal } from '@/components/shared/confirmation-modal';
import { FinalApprovalModal } from '@/components/revisions/final-approval-modal';
import { getProjectStatusLabel, formatDateTimeKR } from '@/lib/utils/format';
import { conceptLabel } from '@/lib/utils/concept-label';
import { itemFeedbackLimit, itemFeedbackRemaining } from '@/lib/utils/feedback-limit';
import { awaitingClient, currentDraft, draftRounds, optionLabel, roundLabel } from '@/lib/utils/rounds';
import {
  Layers,
  Trophy,
  Lock,
  FileText,
  MessageSquare,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ClientSharePage() {
  const params = useParams();
  const shareToken = params.shareToken as string;

  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Viewer Modal State (scoped to the clicked design item concepts)
  const [viewerRequest, setViewerRequest] = useState<ViewerRequest | null>(null);
  const [refItemId, setRefItemId] = useState<string | null>(null);

  // Modals state
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);

  // Cancel Selection Confirmation State
  const [cancelTarget, setCancelTarget] = useState<{
    item: DesignItem;
    concept: Concept;
    hasAdminChecked: boolean;
    uncheckedCount: number;
  } | null>(null);

  const [studioLogo, setStudioLogo] = useState<string | null>(null);
  const [studioLogoHeight, setStudioLogoHeight] = useState<number>(36);
  const [studioName, setStudioName] = useState<string>('');

  // Load project
  const loadProject = async () => {
    try {
      // 처음 열 때만 전체 로딩 화면을 보여 준다 (누를 때마다 화면이 깜빡이며 맨 위로 가지 않게)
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
      setStudioName(profile?.studioName || '');
    } catch {
      setError('시안을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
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
            시안을 불러오는 중입니다…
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
          <p className="text-xs text-zinc-500 leading-relaxed">
            {error || '프로젝트를 찾을 수 없습니다.'}
            <br />
            링크 주소가 맞는지 확인하거나, 디자이너에게 링크를 다시 받아 주세요.
          </p>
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
  const concepts = (project.concepts || []).filter((c) => c.isPublic);
  const comments = project.comments || [];
  const selections = project.selections || [];
  const statusInfo = getProjectStatusLabel(project.status);
  const isApproved = project.status === 'approved';
  const isProjectWorldcupEnabled = project.worldcupEnabled === true;

  // Selection for a concept (invoked from detail view)
  const handleToggleSelect = async (conceptId: string) => {
    try {
      const repo = getProjectRepository();
      const c = concepts.find((x) => x.id === conceptId);
      await repo.updateSelection(project.id, conceptId, 'candidate', undefined, c?.itemId);
      await loadProject();
      toast.success(`${c ? conceptLabel(c, concepts) : '시안'} 선택 완료. 고칠 점이 있으면 아래에 적어 주세요.`);
    } catch (err: any) {
      toast.error(err?.message || '선택을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  // 여러 개 고른 항목에서 하나만 빼기
  const handleUnselectConcept = async (conceptId: string) => {
    try {
      const repo = getProjectRepository();
      const c = concepts.find((x) => x.id === conceptId);
      await repo.unselectConcept(project.id, conceptId);
      await loadProject();
      toast.success(`${c ? conceptLabel(c, concepts) : '시안'}을 고른 목록에서 뺐습니다.`);
    } catch {
      toast.error('저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  // Open detail viewer scoped to an item's concepts
  const handleOpenViewer = (req: ViewerRequest) => setViewerRequest(req);

  // 수정안 차수에서 안 하나 고르기
  const handleSelectVersion = async (itemId: string, versionId: string) => {
    try {
      const repo = getProjectRepository();
      await repo.selectVersion(project.id, itemId, versionId);
      await loadProject();
      toast.success('수정안을 골랐습니다. 고칠 점이 있으면 아래에 적어 주세요.');
    } catch (err: any) {
      toast.error(err?.message || '선택을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  // Trigger Cancel Selection confirmation
  const handleRequestCancelSelection = (item: DesignItem, candidateConcept: Concept) => {
    const itemConceptIds = concepts.filter((c) => c.itemId === item.id).map((c) => c.id);
    const itemFeedbacks = comments.filter(
      (c) =>
        (c.itemId === item.id || itemConceptIds.includes(c.conceptId)) &&
        c.authorType === 'client' &&
        !c.deleted &&
        !c.replyToId
    );
    const hasAdminChecked = itemFeedbacks.some((c) => c.status === 'resolved');
    const uncheckedCount = itemFeedbacks.filter((c) => c.status !== 'resolved').length;

    setCancelTarget({
      item,
      concept: candidateConcept,
      hasAdminChecked,
      uncheckedCount,
    });
  };

  // Confirm Cancel Selection
  const handleConfirmCancelSelection = async () => {
    if (!cancelTarget || !project) return;
    try {
      const repo = getProjectRepository();
      await repo.cancelItemSelection(project.id, cancelTarget.item.id);
      await loadProject();
      toast.success('선택을 취소했습니다. 다시 골라 주세요.');
    } catch {
      toast.error('선택 취소를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setCancelTarget(null);
    }
  };

  // Add Comment (Inline Feedback)
  const handleAddComment = async (data: {
    conceptId: string;
    content: string;
    positionX?: number;
    positionY?: number;
    authorName: string;
    authorType: 'designer' | 'client';
  }) => {
    const repo = getProjectRepository();
    const c = concepts.find((x) => x.id === data.conceptId);
    await repo.addComment({
      projectId: project.id,
      conceptId: data.conceptId,
      itemId: c?.itemId,
      authorName: data.authorName,
      authorType: data.authorType,
      content: data.content,
      positionX: data.positionX,
      positionY: data.positionY,
      status: 'open',
    });
    await loadProject();
  };

  // 확인 전 수정 요청 고치기·지우기
  const handleUpdateComment = async (commentId: string, updates: { content?: string; deleted?: boolean }) => {
    const repo = getProjectRepository();
    await repo.updateComment(project.id, commentId, updates);
    await loadProject();
  };

  // Final Project Sign-off Approval
  const handleConfirmFinalApprove = async () => {
    const repo = getProjectRepository();
    await repo.approveFinalProject(project.id);
    await loadProject();
  };

  // 항목마다 고른 시안 (여러 개일 수 있음)
  const picksOf = (itemId: string) =>
    selections
      .filter((x) => x.itemId === itemId)
      .map((sel) => ({ sel, c: concepts.find((x) => x.id === sel.conceptId) }))
      .filter((p): p is { sel: Selection; c: Concept } => Boolean(p.c));
  const approvalItems = designItems.flatMap((item) =>
    picksOf(item.id).map(({ sel, c }) => {
      const cur = currentDraft(c, sel);
      const round = cur.version ? draftRounds(c, sel).find((r) => r.number === cur.roundNumber) : null;
      const stage = round && cur.version ? ` · ${roundLabel(round)} ${optionLabel(round, cur.version)}`.trimEnd() : '';
      const g = groupOf(c, item);
      return {
        itemName: item.name,
        label: `${g ? `${g}: ` : ''}${conceptLabel(c, concepts)}${stage}`,
        imageUrl: cur.imageUrl,
      };
    })
  );
  // 나눠 고르기 항목은 시안이 있는 묶음을 모두 골라야 '고른 항목'
  const isItemPicked = (item: DesignItem) => {
    const picks = picksOf(item.id);
    if (picks.length === 0) return false;
    const groups = itemGroups(item).filter((g) => concepts.some((c) => c.itemId === item.id && groupOf(c, item) === g));
    if (picks.some(({ sel, c }) => awaitingClient(c, sel))) return false; // 새 수정안을 아직 확인 안 함
    return groups.every((g) => picks.some((p) => groupOf(p.c, item) === g));
  };
  const selectedItemsCount = designItems.filter(isItemPicked).length;
  // 디자이너가 시안을 준비 중인 항목: 고객이 할 일로 세지 않는다
  const preparingCount = designItems.filter((item) => item.preparing && !isItemPicked(item)).length;
  // 수정안이 여러 개 와서 아직 고르는 중인 항목
  const awaitingChoiceCount = designItems.filter((item) =>
    picksOf(item.id).some(({ sel, c }) => awaitingClient(c, sel))
  ).length;
  const isAllSelected =
    designItems.length > 0 && selectedItemsCount === designItems.length && awaitingChoiceCount === 0;
  // 고객이 아직 고르지 않은 항목 (준비 중인 항목은 빼고)
  const unpickedCount = designItems.length - selectedItemsCount - preparingCount;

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
          {/* Design Studio Company Logo Slot (시안 제공 디자인 업체 로고) */}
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
            ) : studioName ? (
              <span className="text-sm font-bold text-zinc-900">{studioName}</span>
            ) : null}
          </div>

          {/* Right Status Badge only (견적서확인, 최종후보요약 버튼 삭제됨) */}
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold px-2.5 py-1 ${isApproved ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-zinc-100 text-zinc-800'}`}>
              {isApproved ? '승인 완료' : project.status === 'revising' ? '수정 진행 중' : '시안 확인 중'}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 w-full space-y-8">
        {/* Project Client Greeting & Revision Meter Banner */}
        <div className="bg-white shadow-[0_12px_45px_rgba(0,0,0,0.035)] p-6 sm:p-9 border border-zinc-100">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                {project.companyName && (
                  <span className="text-[11.3px] font-semibold text-white bg-black px-2.5 py-0.5 rounded-md shadow-sm">
                    {project.companyName}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
                {project.title}
              </h1>
              {project.description && (
                <p className="text-xs sm:text-sm text-zinc-600 max-w-3xl leading-relaxed">
                  {project.description}
                </p>
              )}
            </div>

            {/* Action Buttons: Estimate & Final Candidates */}
            <div className="flex-shrink-0 flex items-center gap-2 w-full sm:w-auto">
              <Link
                href={`/share/${shareToken}/estimate`}
                className="w-1/2 sm:w-auto px-4 py-3 bg-white hover:bg-zinc-100 text-zinc-800 font-semibold text-xs tracking-wide shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-zinc-200/80 transition-all flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-600" />
                <span>견적서 확인</span>
              </Link>

              <Link
                href={`/share/${shareToken}/summary`}
                className="w-1/2 sm:w-auto px-5 py-3 bg-zinc-200 hover:bg-zinc-300 text-zinc-900 font-bold text-xs tracking-wide shadow-sm border border-zinc-300/80 transition-all flex items-center justify-center gap-2"
              >
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>고른 시안 모아 보기</span>
              </Link>
            </div>
          </div>
        </div>

        {isApproved ? (
          <div className="bg-emerald-50 border border-emerald-200 p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="w-5 h-5" />
              <h2 className="text-base font-bold">승인 완료</h2>
              {project.approvedAt && (
                <span className="text-xs font-medium text-emerald-700">· {formatDateTimeKR(project.approvedAt)}</span>
              )}
            </div>
            <ul className="space-y-1.5">
              {approvalItems.map((it, i) => (
                <li key={i} className="flex items-center gap-3 text-sm text-zinc-800">
                  <img src={it.imageUrl} alt={it.label} className="w-10 h-10 object-contain bg-white border border-emerald-100" />
                  <span className="text-zinc-500">{it.itemName}</span>
                  <strong>{it.label}</strong>
                </li>
              ))}
            </ul>
            <p className="text-xs text-emerald-900/80">추가로 고칠 점이 생기면 디자이너와 상의해 주세요.</p>
          </div>
        ) : (
          <ol className="grid grid-cols-3 gap-2 text-center text-[11px] sm:text-xs font-semibold text-zinc-600">
            <li className="bg-white border border-zinc-100 py-2.5 px-1">① 1차 시안 고르기</li>
            <li className="bg-white border border-zinc-100 py-2.5 px-1">② 수정안 받고 다시 고르기</li>
            <li className="bg-white border border-zinc-100 py-2.5 px-1">③ 최종 승인</li>
            <li className="col-span-3 text-[11px] font-normal text-zinc-400">이미지를 누르면 크게 볼 수 있어요.</li>
          </ol>
        )}

        {/* Real-time Floating Quick Navigator & Unified Mobile Bottom Bar */}
        <FloatingQuickNavigator
          designItems={designItems}
          concepts={concepts}
          selections={selections}
          shareToken={shareToken}
          selectedItemsCount={selectedItemsCount}
          isItemDone={isItemPicked}
          isApproved={isApproved}
          canApprove={isAllSelected && !isApproved}
          onApprove={() => setIsApprovalModalOpen(true)}
        />

        {/* Section: Design Items Presentation */}
        <div className="space-y-20 sm:space-y-12">
          {designItems.map((item, itemIdx) => (
            <ClientDesignItemView
              key={item.id}
              item={item}
              itemIndex={itemIdx}
              concepts={concepts}
              selections={selections}
              comments={comments}
              remainingTokens={itemFeedbackRemaining(item, comments, project.concepts || [], project)}
              tokensTotal={itemFeedbackLimit(item, project)}
              canRunWorldcup={isProjectWorldcupEnabled && item.worldcupEnabled === true}
              shareToken={shareToken}
              isApproved={isApproved}
              onSelectConcept={handleToggleSelect}
              onSelectVersion={handleSelectVersion}
              onOpenViewer={handleOpenViewer}
              onRequestCancelSelection={handleRequestCancelSelection}
              onUnselectConcept={handleUnselectConcept}
              onOpenReferences={() => setRefItemId(item.id)}
              onAddComment={handleAddComment}
              onUpdateComment={handleUpdateComment}
            />
          ))}
        </div>

        {/* Section: Action Banner */}
        {!isApproved && designItems.length > 0 && (
          <div className="bg-white shadow-[0_12px_45px_rgba(0,0,0,0.035)] p-6 sm:p-9 flex flex-col md:flex-row items-center justify-between gap-5 border border-zinc-100">
            <div className="space-y-1 text-center md:text-left">
              <h3 className="text-lg font-bold text-zinc-900">
                {isAllSelected
                  ? '모두 골랐습니다. 이대로 확정할까요?'
                  : unpickedCount > 0
                    ? `아직 선택하지 않은 항목이 ${unpickedCount}개 남았습니다`
                    : awaitingChoiceCount > 0
                      ? `수정안을 골라야 하는 항목이 ${awaitingChoiceCount}개 있습니다`
                      : `디자이너가 시안을 준비 중인 항목이 ${preparingCount}개 있습니다`}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-500">
                {isAllSelected
                  ? '고칠 점이 있으면 각 시안 아래에서 수정 요청을 보내고, 없으면 최종 승인을 눌러 주세요.'
                  : unpickedCount > 0 || awaitingChoiceCount > 0
                    ? '항목마다 마음에 드는 시안을 골라 주세요.'
                    : '시안이 올라오면 바로 확인하실 수 있어요.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsApprovalModalOpen(true)}
              disabled={!isAllSelected}
              className="hidden lg:flex w-full md:w-auto px-8 py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-zinc-200 disabled:text-zinc-400 text-white font-bold text-sm transition-all items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>최종 승인</span>
            </button>
          </div>
        )}

        {designItems.length === 0 && (
          <div className="bg-white border border-zinc-100 p-10 text-center text-sm text-zinc-500">
            아직 올라온 시안이 없습니다. 디자이너가 시안을 올리면 이 화면에서 바로 볼 수 있습니다.
          </div>
        )}
      </main>

      {/* Concept Detail Viewer Modal (Detail view with mobile slide and selection) */}
      <SlideViewerModal request={viewerRequest} onClose={() => setViewerRequest(null)} />
      {(() => {
        const refItem = designItems.find((i) => i.id === refItemId);
        return (
          <ReferenceCompareModal
            open={Boolean(refItem)}
            title={refItem?.name || ''}
            references={refItem?.referenceImages || []}
            drafts={refItem ? buildCompareDrafts(concepts.filter((c) => c.itemId === refItem.id), selections, concepts) : []}
            onClose={() => setRefItemId(null)}
          />
        );
      })()}

      {/* Confirmation Modal for Selection Cancellation */}
      {cancelTarget && (
        <ConfirmationModal
          isOpen={Boolean(cancelTarget)}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleConfirmCancelSelection}
          title="다른 시안으로 바꿀까요?"
          description={`[${cancelTarget.item.name}] 선택을 취소하고 시안 목록으로 돌아갑니다.\n이 항목에 보낸 수정 요청은 지워지고, 이미 쓴 수정 요청 횟수는 돌아오지 않습니다.`}
          confirmText="선택 취소하기"
          cancelText="돌아가기"
          isDestructive={true}
        />
      )}

      {/* Final Project Sign-off Approval Modal */}
      <FinalApprovalModal
        isOpen={isApprovalModalOpen}
        onClose={() => setIsApprovalModalOpen(false)}
        items={approvalItems}
        unselectedCount={designItems.length - selectedItemsCount}
        onConfirmApprove={handleConfirmFinalApprove}
      />

    </div>
  );
}
