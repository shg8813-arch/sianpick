'use client';

import React, { useState, useEffect, useRef } from 'react';
import { itemFeedbackLimit, itemFeedbackUsed, projectFeedbackSummary } from '@/lib/utils/feedback-limit';
import { buildShareMessage } from '@/lib/utils/share-message';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '@/components/shared/navbar';
import { ConceptCard } from '@/components/concepts/concept-card';
import { ConceptFormModal } from '@/components/concepts/concept-form-modal';
import { ImageViewerModal } from '@/components/shared/image-viewer-modal';
import { VersionComparisonModal } from '@/components/shared/version-comparison-modal';
import { ConfirmationModal } from '@/components/shared/confirmation-modal';
import { InlineEditText } from '@/components/shared/inline-edit-text';
import { SlideViewerModal } from '@/components/shared/slide-viewer-modal';
import type { ViewerRequest } from '@/components/concepts/client-design-item-view';
import { RevisionUploadModal, RevisionUploadRequest } from '@/components/revisions/revision-upload-modal';
import { RevisionRoundsPanel } from '@/components/revisions/revision-rounds-panel';
import { ReferenceCompareModal, buildCompareDrafts } from '@/components/references/reference-compare-modal';
import { OrderLinksEditor } from '@/components/order-links/order-links';
import { groupOf, itemGroups } from '@/lib/utils/choice-groups';
import { Project, Concept, PinComment, RevisionStatus, ProjectStatus, DesignItem, Selection as ClientSelection } from '@/types';
import { getProjectRepository } from '@/lib/repositories';
import { compressAndUpload } from '@/lib/utils/image-upload';
import { isFileDrag, imageFilesFrom, leftElement } from '@/lib/utils/file-drop';
import {
  formatDateKR,
  formatDateTimeKR,
  getProjectStatusLabel,
  getRevisionStatusLabel,
} from '@/lib/utils/format';
import { getProjectProgress } from '@/lib/utils/project-progress';
import { conceptLabel, versionLabel } from '@/lib/utils/concept-label';
import { currentDraft, draftRounds, optionLabel, originalImage, roundLabel, suggestedUploadRound } from '@/lib/utils/rounds';
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Plus,
  Layers,
  MessageSquare,
  RefreshCw,
  GitBranch,
  Activity,
  Settings as SettingsIcon,
  CheckCircle2,
  Calendar,
  User,
  Sparkles,
  Trophy,
  Check,
  Clock,
  Trash2,
  X,
  Tag,
  Building2,
  ToggleLeft,
  ToggleRight,
  GripVertical,
  FileText,
  UploadCloud,
  Loader2,
  Images,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { ProjectEstimateEditor } from '@/components/projects/project-estimate-editor';

function formatExactDateTime(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${year}.${month}.${day} ${hours}:${minutes}:${seconds}`;
  } catch {
    return dateString;
  }
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const [project, setProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'concepts' | 'estimate' | 'comments' | 'revisions' | 'versions' | 'activity' | 'settings'
  >('overview');
  const [isLoading, setIsLoading] = useState(true);

  // Design Item Reorder Drag-and-Drop state
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);

  // Concept Reorder Drag-and-Drop state
  const [draggedConceptId, setDraggedConceptId] = useState<string | null>(null);
  const [dragOverConceptId, setDragOverConceptId] = useState<string | null>(null);

  // Batch concept upload state
  const batchFileInputRef = useRef<HTMLInputElement>(null);
  const [batchTargetItemId, setBatchTargetItemId] = useState<string | null>(null);
  const [isBatchUploading, setIsBatchUploading] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  // 컴퓨터에서 파일을 끌어와 올려둔 항목 (놓으면 그 항목에 일괄 등록)
  const [fileDragItemId, setFileDragItemId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<ViewerRequest | null>(null);
  // 레퍼런스 비교 창을 연 항목
  const [refItemId, setRefItemId] = useState<string | null>(null);
  // 항목 이름·설명을 고치는 중인 항목 (그동안은 카드 끌기를 끈다)
  const [textEditingItemId, setTextEditingItemId] = useState<string | null>(null);

  // 파일을 등록 영역 밖에 떨어뜨려도 브라우저가 그 파일을 열어버리지 않게 막는다
  useEffect(() => {
    const guard = (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault();
    };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => {
      window.removeEventListener('dragover', guard);
      window.removeEventListener('drop', guard);
    };
  }, []);

  // Design Item Creation state (직접 작성, 자동화 버튼 금지)
  const [newItemName, setNewItemName] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemWorldcup, setNewItemWorldcup] = useState(false);
  const [isAddingItem, setIsAddingItem] = useState(false);

  // Modals
  const [isConceptModalOpen, setIsConceptModalOpen] = useState(false);
  const [editingConcept, setEditingConcept] = useState<Concept | null>(null);
  const [targetItemIdForConcept, setTargetItemIdForConcept] = useState<string | undefined>(undefined);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerConceptIdx, setViewerConceptIdx] = useState(0);
  const [comparisonConcept, setComparisonConcept] = useState<Concept | null>(null);
  const [deletingConceptId, setDeletingConceptId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  // New version modal for concept (수정 및 최종 시안 업로드)
  const [revisionUpload, setRevisionUpload] = useState<{ conceptId: string; request: RevisionUploadRequest } | null>(null);
  const [isConfirmingSelections, setIsConfirmingSelections] = useState(false);

  const loadProject = async () => {
    try {
      // 처음 열 때만 로딩 화면 (저장할 때마다 화면이 깜빡이며 맨 위로 가지 않게)
      if (!project) setIsLoading(true);
      const repo = getProjectRepository();
      const data = await repo.getProjectById(projectId);
      if (!data) {
        toast.error('프로젝트를 찾을 수 없습니다.');
        router.push('/dashboard');
        return;
      }
      setProject(data);
    } catch {
      toast.error('프로젝트를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [projectId]);

  // 디자이너 답변 입력 상태
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  if (isLoading || !project) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
        <Navbar />
        <div className="flex-1 flex items-center justify-center text-zinc-400 text-sm">
          프로젝트 정보를 불러오는 중입니다...
        </div>
      </div>
    );
  }

  const designItems = project.designItems || [];
  const concepts = project.concepts || [];
  const comments = project.comments || [];
  const revisions = project.revisionRequests || [];
  const selections = project.selections || [];
  const logs = project.activityLogs || [];

  const isAllItemsSelected =
    designItems.length > 0 &&
    designItems.every((item) => selections.some((s) => s.itemId === item.id));
  const isSelectionConfirmed = Boolean(
    project.selectionConfirmedByAdmin || project.revisionPhaseActive
  );

  const statusInfo = getProjectStatusLabel(project.status);
  const progress = getProjectProgress(project);
  const remainingRevisions = Math.max(0, project.maxRevisionCount - project.usedRevisionCount);

  // Copy client share link
  const handleCopyLink = () => {
    const shareUrl = `${window.location.origin}/share/${project.shareToken}`;
    navigator.clipboard.writeText(buildShareMessage(project, shareUrl));
    toast.success('프로젝트 이름이 들어간 안내 문구와 링크를 복사했습니다. 카톡이나 문자에 붙여 넣어 주세요.');
  };

  // Add Design Item (직접 입력 생성)
  const handleAddDesignItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) {
      toast.error('디자인 항목명을 직접 입력해주세요.');
      return;
    }

    try {
      setIsAddingItem(true);
      const repo = getProjectRepository();
      await repo.addDesignItem(project.id, {
        name: newItemName.trim(),
        description: newItemDesc.trim() || undefined,
        worldcupEnabled: newItemWorldcup,
      });
      toast.success(`디자인 항목 "${newItemName.trim()}"이 생성되었습니다.`);
      setNewItemName('');
      setNewItemDesc('');
      setNewItemWorldcup(false);
      await loadProject();
    } catch {
      toast.error('디자인 항목 생성 중 오류가 발생했습니다.');
    } finally {
      setIsAddingItem(false);
    }
  };

  // Toggle Worldcup for a Design Item
  const handleToggleItemWorldcup = async (item: DesignItem) => {
    try {
      const repo = getProjectRepository();
      const updatedStatus = item.worldcupEnabled === false ? true : false;
      await repo.updateDesignItem(project.id, item.id, {
        worldcupEnabled: updatedStatus,
      });
      toast.success(`[${item.name}] 월드컵 기능이 ${updatedStatus ? '활성화' : '비활성화'}되었습니다.`);
      await loadProject();
    } catch {
      toast.error('항목 설정 변경 중 오류가 발생했습니다.');
    }
  };

  // 레퍼런스 이미지 넣기·빼기
  const handleAddReferences = async (item: DesignItem, files: File[]) => {
    if (!project) return;
    try {
      const added = [];
      for (const f of files) {
        const url = await compressAndUpload(f, 1600, 1600, 0.82);
        added.push({ id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, imageUrl: url, addedAt: new Date().toISOString() });
      }
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, { referenceImages: [...(item.referenceImages || []), ...added] });
      toast.success(`레퍼런스 ${added.length}개를 넣었습니다.`);
      await loadProject();
    } catch (err: any) {
      toast.error(err?.message || '레퍼런스를 올리지 못했습니다. 다시 시도해 주세요.');
    }
  };

  const handleRemoveReference = async (item: DesignItem, refId: string) => {
    if (!project) return;
    try {
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, {
        referenceImages: (item.referenceImages || []).filter((r) => r.id !== refId),
      });
      await loadProject();
    } catch {
      toast.error('레퍼런스를 빼지 못했습니다. 다시 시도해 주세요.');
    }
  };

  // 나눠 고르기 묶음 (예: 로고, 잉크·도장 스타일)
  const handleSetGroups = async (item: DesignItem, text: string) => {
    if (!project) return;
    const list = Array.from(new Set(text.split(/[,，\n]/).map((g) => g.trim()).filter(Boolean)));
    try {
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, { choiceGroups: list });
      toast.success(
        list.length >= 2
          ? `[${item.name}] 고객이 ${list.join(' → ')} 순서로 하나씩 고릅니다. 시안 아래에서 묶음을 정해 주세요.`
          : `[${item.name}] 나눠 고르기를 껐습니다.`
      );
      await loadProject();
    } catch (err) {
      toast.error('저장하지 못했습니다. 다시 시도해 주세요.');
      throw err;
    }
  };

  const handleConceptGroup = async (concept: Concept, group: string) => {
    if (!project) return;
    try {
      const repo = getProjectRepository();
      await repo.updateConcept(project.id, concept.id, { choiceGroup: group });
      await loadProject();
    } catch {
      toast.error('저장하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  // 발주 사이트 링크·고객 공개 여부
  // 시안 준비 중 표시 켜기/끄기 (시안이나 수정안을 올리면 자동으로 꺼진다)
  const handleTogglePreparing = async (item: DesignItem) => {
    if (!project) return;
    try {
      const repo = getProjectRepository();
      const on = !item.preparing;
      await repo.updateDesignItem(project.id, item.id, { preparing: on });
      toast.success(on ? `[${item.name}] 고객 화면에 '시안 준비 중'으로 보입니다.` : `[${item.name}] '시안 준비 중' 표시를 껐습니다.`);
      await loadProject();
    } catch {
      toast.error('저장하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  const handleOrderLinks = async (item: DesignItem, updates: Partial<DesignItem>) => {
    if (!project) return;
    try {
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, updates);
      if (updates.orderLinksPublic !== undefined) {
        toast.success(updates.orderLinksPublic ? '발주 링크를 고객에게도 보여 줍니다.' : '발주 링크를 고객에게 숨겼습니다.');
      }
      await loadProject();
    } catch {
      toast.error('발주 링크를 저장하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  // 고객이 이 항목에서 고를 수 있는 1차 시안 수
  const handleChangeMaxPicks = async (item: DesignItem, maxPicks: number) => {
    try {
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, { maxPicks });
      toast.success(`[${item.name}] 고객이 시안을 ${maxPicks}개까지 고를 수 있어요.`);
      await loadProject();
    } catch {
      toast.error('항목 설정 변경 중 오류가 발생했습니다.');
    }
  };

  // 이 항목에서 고객이 보낼 수 있는 수정 요청 횟수
  const handleChangeFeedbackLimit = async (item: DesignItem, feedbackLimit: number) => {
    try {
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, { feedbackLimit });
      toast.success(`[${item.name}] 수정 요청을 ${feedbackLimit}회까지 받을 수 있어요.`);
      await loadProject();
    } catch {
      toast.error('항목 설정 변경 중 오류가 발생했습니다.');
    }
  };

  // 항목 이름·설명 바로 수정
  const handleRenameItem = async (
    item: DesignItem,
    updates: { name?: string; description?: string }
  ) => {
    if (!project) return;
    try {
      const repo = getProjectRepository();
      await repo.updateDesignItem(project.id, item.id, updates);
      toast.success(updates.name !== undefined ? '항목 이름을 바꿨습니다.' : '항목 설명을 바꿨습니다.');
      await loadProject();
    } catch (err) {
      toast.error('항목을 수정하지 못했습니다. 다시 시도해 주세요.');
      throw err;
    }
  };

  // Delete Design Item
  const handleDeleteItemConfirm = async () => {
    if (!deletingItemId) return;
    try {
      const repo = getProjectRepository();
      await repo.deleteDesignItem(project.id, deletingItemId);
      toast.success('디자인 항목이 삭제되었습니다.');
      await loadProject();
    } catch {
      toast.error('디자인 항목 삭제 중 오류가 발생했습니다.');
    } finally {
      setDeletingItemId(null);
    }
  };

  // Add / Edit Concept handler
  const handleSaveConcept = async (conceptData: any) => {
    const repo = getProjectRepository();
    if (editingConcept) {
      await repo.updateConcept(project.id, editingConcept.id, conceptData);
    } else {
      await repo.addConcept(project.id, conceptData);
    }
    await loadProject();
    setEditingConcept(null);
    setTargetItemIdForConcept(undefined);
  };

  // Batch Concept Upload handler (사진 여러 장 한 번에 일괄 등록)
  const handleBatchFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    try {
      await uploadBatchFiles(files, batchTargetItemId);
    } finally {
      setBatchTargetItemId(null);
      if (e.target) e.target.value = '';
    }
  };

  // 사진 여러 장을 한 항목에 시안으로 등록 (파일 선택·끌어다 놓기 공용)
  const uploadBatchFiles = async (files: File[], targetItemId: string | null) => {
    if (files.length === 0 || !project) return;
    if (isBatchUploading) {
      toast.error('앞서 올리던 시안이 끝난 뒤에 다시 놓아 주세요.');
      return;
    }

    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast.error('이미지 파일(JPG, PNG, WebP 등)만 선택해주세요.');
      return;
    }

    try {
      setIsBatchUploading(true);
      setBatchProgress({ current: 0, total: imageFiles.length });

      const batchConcepts: Array<{
        itemId: string;
        thumbnailUrl: string;
        title: string;
      }> = [];

      for (let i = 0; i < imageFiles.length; i++) {
        setBatchProgress({ current: i + 1, total: imageFiles.length });
        const file = imageFiles[i];
        const compressed = await compressAndUpload(file, 1600, 1600, 0.82);
        batchConcepts.push({
          itemId: targetItemId || (project.designItems?.[0]?.id ?? ''),
          thumbnailUrl: compressed,
          title: '',
        });
      }

      const repo = getProjectRepository();
      await repo.addConceptsBatch(project.id, batchConcepts);
      toast.success(`시안 ${imageFiles.length}개를 올렸습니다.`);
      await loadProject();
    } catch (err: any) {
      toast.error(err?.message || '시안을 올리지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setIsBatchUploading(false);
      setBatchProgress(null);
    }
  };

  // Reorder Design Items via Drag and Drop
  const handleDropItem = async (targetItemId: string) => {
    if (!draggedItemId || draggedItemId === targetItemId || !project?.designItems) return;
    const currentItems = [...project.designItems];
    const fromIndex = currentItems.findIndex((it) => it.id === draggedItemId);
    const toIndex = currentItems.findIndex((it) => it.id === targetItemId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = currentItems.splice(fromIndex, 1);
    currentItems.splice(toIndex, 0, moved);

    const newIds = currentItems.map((it) => it.id);
    setProject({
      ...project,
      designItems: currentItems.map((it, idx) => ({ ...it, displayOrder: idx + 1 })),
    });
    setDraggedItemId(null);
    setDragOverItemId(null);

    try {
      const repo = getProjectRepository();
      await repo.reorderDesignItems(project.id, newIds);
      toast.success('디자인 항목 순서가 성공적으로 변경되었습니다.');
      await loadProject();
    } catch {
      toast.error('디자인 항목 순서 변경 중 오류가 발생했습니다.');
    }
  };

  // Concept Drag and Drop handlers
  const handleConceptDragStart = (e: React.DragEvent, conceptId: string) => {
    e.stopPropagation();
    e.dataTransfer.setData('text/plain', conceptId);
    setDraggedConceptId(conceptId);
  };

  const handleConceptDragOver = (e: React.DragEvent, conceptId: string) => {
    if (isFileDrag(e)) return; // 파일은 항목 전체가 받는다
    e.preventDefault();
    e.stopPropagation();
    if (dragOverConceptId !== conceptId) {
      setDragOverConceptId(conceptId);
    }
  };

  const handleConceptDragLeave = (e: React.DragEvent, conceptId: string) => {
    if (isFileDrag(e)) return;
    e.stopPropagation();
    if (dragOverConceptId === conceptId) {
      setDragOverConceptId(null);
    }
  };

  const handleDropConcept = async (targetConceptId: string, itemId?: string) => {
    if (!draggedConceptId || draggedConceptId === targetConceptId || !project?.concepts) return;

    const scopedConcepts = itemId
      ? project.concepts.filter((c) => c.itemId === itemId)
      : project.concepts.filter((c) => !c.itemId || !project.designItems?.some((it) => it.id === c.itemId));

    const fromIndex = scopedConcepts.findIndex((c) => c.id === draggedConceptId);
    const toIndex = scopedConcepts.findIndex((c) => c.id === targetConceptId);
    if (fromIndex === -1 || toIndex === -1) {
      setDraggedConceptId(null);
      setDragOverConceptId(null);
      return;
    }

    const reorderedScoped = [...scopedConcepts];
    const [moved] = reorderedScoped.splice(fromIndex, 1);
    reorderedScoped.splice(toIndex, 0, moved);

    const newScopedIds = reorderedScoped.map((c) => c.id);

    // Optimistic local state update
    const conceptMap = new Map(project.concepts.map((c) => [c.id, { ...c }]));
    reorderedScoped.forEach((c, idx) => {
      const item = conceptMap.get(c.id);
      if (item) item.displayOrder = idx + 1;
    });

    const reorderedSet = new Set(newScopedIds);
    const updatedAllConcepts = project.concepts.map((c) => {
      if (reorderedSet.has(c.id)) {
        return conceptMap.get(c.id)!;
      }
      return c;
    });

    setProject({
      ...project,
      concepts: updatedAllConcepts,
    });

    setDraggedConceptId(null);
    setDragOverConceptId(null);

    try {
      const repo = getProjectRepository();
      await repo.reorderConcepts(project.id, newScopedIds);
      toast.success('시안 순서가 성공적으로 변경되었습니다.');
      await loadProject();
    } catch {
      toast.error('시안 순서 변경 중 오류가 발생했습니다.');
    }
  };

  // Delete Concept
  const handleDeleteConcept = async () => {
    if (!deletingConceptId) return;
    const repo = getProjectRepository();
    await repo.deleteConcept(project.id, deletingConceptId);
    toast.success('시안이 삭제되었습니다.');
    await loadProject();
    setDeletingConceptId(null);
  };

  // Change Project Status
  const handleChangeProjectStatus = async (newStatus: ProjectStatus) => {
    const repo = getProjectRepository();
    await repo.updateProject(project.id, { status: newStatus });
    toast.success('프로젝트 상태가 변경되었습니다.');
    await loadProject();
  };

  // Add Feedback Allowed Count

  // Add Revision Count
  const handleAddRevisions = async (amount = 3) => {
    try {
      const repo = getProjectRepository();
      const newMax = await repo.addRevisionCount(project.id, amount);
      setProject({ ...project, maxRevisionCount: newMax });
      toast.success(`수정 횟수가 ${amount}회 추가되었습니다. (총 ${newMax}회)`);
      await loadProject();
    } catch {
      toast.error('수정 횟수 추가 중 오류가 발생했습니다.');
    }
  };

  // 디자이너 답변 달기
  const handleReply = async (parent: PinComment) => {
    if (!replyText.trim()) return;
    try {
      setIsReplying(true);
      const repo = getProjectRepository();
      await repo.addComment({
        projectId: project.id,
        conceptId: parent.conceptId,
        itemId: parent.itemId,
        authorType: 'designer',
        authorName: '디자이너',
        content: replyText.trim(),
        replyToId: parent.id,
        status: 'open',
      });
      setReplyText('');
      setReplyOpenId(null);
      toast.success('답변을 달았습니다. 고객 화면에 바로 보여요.');
      await loadProject();
    } catch {
      toast.error('답변을 저장하지 못했습니다.');
    } finally {
      setIsReplying(false);
    }
  };
  const renderReplies = (parent: PinComment) => {
    const replies = comments
      .filter((r) => r.replyToId === parent.id && !r.deleted)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    return (
      <div className="mt-3 space-y-2">
        {replies.map((r) => (
          <div key={r.id} className="ml-3 pl-3 border-l-2 border-blue-200 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-[11px] mb-0.5">
              <span className="font-bold text-blue-700">내 답변</span>
              <span className="text-zinc-400 font-mono">{formatDateTimeKR(r.createdAt)}</span>
            </div>
            <p className="text-zinc-700 whitespace-pre-wrap leading-relaxed">{r.content}</p>
          </div>
        ))}
        {replyOpenId === parent.id ? (
          <div className="ml-3 space-y-2">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={2}
              autoFocus
              placeholder="고객에게 보일 답변을 적어 주세요"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-zinc-900 resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setReplyOpenId(null); setReplyText(''); }}
                className="px-3 py-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => handleReply(parent)}
                disabled={isReplying || !replyText.trim()}
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-zinc-900 text-white disabled:opacity-40"
              >
                {isReplying ? '보내는 중…' : '답변 보내기'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { setReplyOpenId(parent.id); setReplyText(''); }}
            className="ml-3 text-[11px] font-semibold text-blue-600 hover:underline"
          >
            답변 달기
          </button>
        )}
      </div>
    );
  };

  // Toggle feedback comment status (Admin check button)
  const handleToggleFeedbackStatus = async (commentId: string, currentStatus: 'open' | 'resolved') => {
    try {
      const nextStatus = currentStatus === 'resolved' ? 'open' : 'resolved';
      const repo = getProjectRepository();
      await repo.updateCommentStatus(project.id, commentId, nextStatus);
      toast.success(nextStatus === 'resolved' ? '피드백을 확인 완료 처리했습니다.' : '피드백을 미확인 상태로 변경했습니다.');
      await loadProject();
    } catch {
      toast.error('상태 변경 중 오류가 발생했습니다.');
    }
  };

  // 고객 시안 선택 확인 및 수정/최종 시안 업로드 활성화 처리
  const handleConfirmSelections = async () => {
    if (!project) return;
    try {
      setIsConfirmingSelections(true);
      const repo = getProjectRepository();
      await repo.updateProject(project.id, {
        selectionConfirmedByAdmin: true,
        revisionPhaseActive: true,
        status: 'revising',
      });
      await repo.logActivity(
        project.id,
        'revision_status_change',
        '관리자가 고객의 전체 시안 선택을 확인하고 수정 및 최종 시안 업로드를 활성화했습니다.'
      );
      toast.success('고객 시안 선택이 확인되었습니다. 각 항목별 수정 및 최종 시안 업로드가 활성화되었습니다.');
      await loadProject();
    } catch {
      toast.error('시안 선택 확인 처리 중 오류가 발생했습니다.');
    } finally {
      setIsConfirmingSelections(false);
    }
  };

  // 수정안/최종 시안 올리기 창 열기: 고객이 마지막 차수를 이미 골랐으면 다음 차수, 고르는 중이면 같은 차수에 안 추가
  const openVersionUpload = (concept: Concept, final: boolean, files?: File[]) => {
    const sel = selections.find((s) => s.conceptId === concept.id) || null;
    const { latest, latestDecided } = suggestedUploadRound(concept, sel);
    setRevisionUpload({
      conceptId: concept.id,
      request: {
        conceptLabel: conceptLabel(concept, concepts),
        latestRound: latest,
        round: latestDecided ? latest + 1 : latest,
        isFinal: final,
        files,
      },
    });
  };

  // 수정안 보내기: 여러 장이면 같은 차수의 여러 안으로 저장
  const handleSubmitRevision = async (data: { images: string[]; round: number; isFinal: boolean; summary: string }) => {
    if (!revisionUpload || !project) return;
    try {
      const repo = getProjectRepository();
      for (const imageUrl of data.images) {
        await repo.addConceptVersion(project.id, revisionUpload.conceptId, {
          imageUrl,
          changeSummary: data.summary || (data.isFinal ? '최종 시안' : `${data.round}차 수정안`),
          isFinal: data.isFinal,
          round: data.round,
        });
      }
      const what = data.isFinal ? '최종 시안' : `${data.round}차 수정안`;
      toast.success(`${what}${data.images.length > 1 ? ` ${data.images.length}개를` : '을'} 보냈습니다. 고객 화면에 바로 보입니다.`);
      await loadProject();
    } catch (err) {
      toast.error('수정안을 보내지 못했습니다. 다시 시도해 주세요.');
      throw err;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5]">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        {/* Breadcrumb back */}
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-4 h-4" />
          대시보드로 돌아가기
        </Link>

        {/* Project Header Banner */}
        <div className="bg-white shadow-[0_4px_24px_rgba(0,0,0,0.035)] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className={`text-xs font-semibold px-2.5 py-1 ${statusInfo.bg} ${statusInfo.color} shadow-sm`}
                >
                  {statusInfo.label}
                </span>

                {project.companyName && (
                  <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 bg-zinc-100 text-zinc-800 shadow-sm">
                    <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                    {project.companyName}
                  </span>
                )}

                <select
                  value={project.status}
                  onChange={(e) => handleChangeProjectStatus(e.target.value as ProjectStatus)}
                  className="text-xs bg-zinc-50 border border-zinc-200 px-2 py-1 font-semibold text-zinc-700"
                >
                  <option value="draft">초안 작성</option>
                  <option value="in_review">고객 검토 중</option>
                  <option value="revising">수정 진행 중</option>
                  <option value="approved">최종 승인 완료</option>
                </select>

                <div className="flex items-center gap-1 text-xs text-zinc-500 ml-2">
                  <User className="w-3.5 h-3.5 text-zinc-400" />
                  <span>담당: <strong>{project.clientName}</strong></span>
                </div>

                <div className="flex items-center gap-1 text-xs text-zinc-500 ml-2">
                  <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                  <span>마감: <strong>{formatDateKR(project.dueDate)}</strong></span>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
                {project.title}
              </h1>

              {project.description && (
                <p className="text-xs sm:text-sm text-zinc-500 mt-2 max-w-3xl leading-relaxed">
                  {project.description}
                </p>
              )}
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('estimate')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-700" />
                견적서 관리
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-blue-600" />
                공유 링크 복사
              </button>

              <Link
                href={`/share/${project.shareToken}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white shadow-[0_2px_10px_rgba(249,115,22,0.25)] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                고객 화면 미리보기
              </Link>
            </div>
          </div>

          {/* Quick Stats Pill */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-zinc-100 text-xs">
            <div className="p-3 bg-zinc-50/80">
              <span className="text-zinc-500">디자인 항목 &amp; 시안</span>
              <p className="text-lg font-bold text-zinc-900 mt-0.5">
                {designItems.length}항목 / {concepts.length}시안
              </p>
            </div>

            <div className="p-3 bg-zinc-50/80">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">고객 수정 요청 (항목별)</span>
              </div>
              <p className="text-lg font-bold text-zinc-900 mt-0.5 font-mono">
                남음 {projectFeedbackSummary(project).remaining} / {projectFeedbackSummary(project).total}회
              </p>
            </div>

            <div className="p-3 bg-zinc-50/80">
              <span className="text-zinc-500">지금 상태</span>
              <p className="mt-1">
                <span className={`inline-block text-xs font-bold px-2 py-1 ${progress.className}`}>{progress.label}</span>
              </p>
              {project.status === 'approved' && project.approvedAt && (
                <p className="text-[11px] text-zinc-500 mt-1">승인 날짜 {formatDateTimeKR(project.approvedAt)}</p>
              )}
            </div>

            <div className="p-3 bg-zinc-50/80">
              <span className="text-zinc-500">고객이 고른 항목</span>
              <p className="text-lg font-bold text-zinc-900 mt-0.5">{selections.length} / {designItems.length}</p>
            </div>
          </div>
        </div>

        {/* Banner: Client Selections Ready for Confirmation */}
        {isAllItemsSelected && !isSelectionConfirmed && project.status !== 'approved' && (
          <div className="bg-zinc-900 text-white p-6 sm:p-7 rounded-2xl shadow-lg border border-zinc-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                  모든 시안 선택 완료됨
                </span>
                <span className="text-xs text-zinc-400 font-mono">
                  전체 {designItems.length}개 디자인 항목 매칭 완료
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                고객의 시안 선택이 모두 완료되었습니다. 확인 후 수정 및 최종 시안 업로드를 시작하세요.
              </h3>
              <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl leading-relaxed">
                확인 버튼을 누르면 프로젝트 상태가 수정 단계로 전환되며 각 항목별 수정 및 최종 시안 업로드 기능이 활성화됩니다.
              </p>
            </div>

            <button
              type="button"
              onClick={handleConfirmSelections}
              disabled={isConfirmingSelections}
              className="px-6 py-3.5 bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all shrink-0 flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-600" />
              <span>고객 시안 선택 확인 (수정 및 최종 시안 단계로 전환)</span>
            </button>
          </div>
        )}

        {/* Banner: Revision / Final Phase Active */}
        {isSelectionConfirmed && (
          <div className="bg-blue-900/90 text-white p-4 sm:p-5 rounded-2xl border border-blue-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-800 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-blue-300" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  수정 및 최종 시안 업로드 단계 활성화됨
                </h4>
                <p className="text-xs text-blue-200">
                  각 디자인 항목의 선택된 대표 시안에 대해 차수별 수정 시안 및 최종 시안을 업로드할 수 있습니다.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('concepts')}
              className="px-4 py-2 bg-white text-blue-950 font-bold text-xs rounded-xl hover:bg-blue-50 transition-colors shrink-0"
            >
              항목별 시안 업로드 바로가기
            </button>
          </div>
        )}

        {/* Navigation Tabs (수정요청 탭은 피드백으로 대체되어 삭제됨) */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-zinc-100 pb-2">
          {[
            { id: 'overview', label: '개요', icon: Sparkles },
            { id: 'concepts', label: `디자인 항목 & 시안 (${designItems.length}항목 / ${concepts.length}시안)`, icon: Layers },
            { id: 'estimate', label: '견적서 관리', icon: FileText },
            { id: 'comments', label: `고객 수정 요청 (${comments.length})`, icon: MessageSquare },
            { id: 'versions', label: '버전 기록', icon: GitBranch },
            { id: 'activity', label: `고객 활동 (${logs.length})`, icon: Activity },
            { id: 'settings', label: '설정', icon: SettingsIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-zinc-200 text-zinc-900 shadow-sm font-bold border border-zinc-300'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Design Items summary */}
              <div className="bg-white rounded-2xl p-6 border border-zinc-200/90 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-zinc-900">디자인 항목별 시안 구성</h3>
                  <button
                    onClick={() => setActiveTab('concepts')}
                    className="text-xs text-blue-600 hover:underline font-semibold"
                  >
                    항목 및 시안 관리 바로가기
                  </button>
                </div>

                <div className="space-y-4">
                  {designItems.map((item) => {
                    const itemConcepts = concepts.filter((c) => c.itemId === item.id);
                    return (
                      <div key={item.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-zinc-900">{item.name}</span>
                            <span className="text-xs text-zinc-400">({itemConcepts.length}개 시안)</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                item.worldcupEnabled !== false
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-zinc-200 text-zinc-600'
                              }`}
                            >
                              {item.worldcupEnabled !== false ? '월드컵 활성' : '월드컵 미사용'}
                            </span>
                          </div>
                          {item.description && (
                            <span className="text-xs text-zinc-500">{item.description}</span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {itemConcepts.map((c) => (
                            <div
                              key={c.id}
                              onClick={() => {
                                const idx = concepts.findIndex((x) => x.id === c.id);
                                setViewerConceptIdx(idx >= 0 ? idx : 0);
                                setIsViewerOpen(true);
                              }}
                              className="group cursor-pointer bg-white rounded-xl p-2 border border-zinc-200 hover:border-blue-500 transition-colors shadow-sm"
                            >
                              <div className="aspect-square rounded-lg overflow-hidden flex items-center justify-center mb-1 bg-zinc-100">
                                <img
                                  src={originalImage(c)}
                                  alt={c.title}
                                  className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform"
                                />
                              </div>
                              <h5 className="text-[11px] font-bold text-zinc-900 line-clamp-1">{c.title}</h5>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 고객 수정 요청 (아직 확인하지 않은 것) */}
              <div className="bg-white rounded-2xl p-6 border border-zinc-200/90 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-zinc-900">
                    고객 수정 요청 {progress.openRequests > 0 ? `(확인 전 ${progress.openRequests}건)` : ''}
                  </h3>
                  <button
                    onClick={() => setActiveTab('comments')}
                    className="text-xs text-blue-600 hover:underline font-semibold"
                  >
                    전체 보기
                  </button>
                </div>

                {comments.filter((c) => c.authorType === 'client' && !c.deleted && !c.replyToId).length === 0 ? (
                  <p className="text-xs text-zinc-400 py-6 text-center">
                    아직 받은 수정 요청이 없습니다. 고객이 시안을 고르고 요청을 보내면 여기에 보입니다.
                  </p>
                ) : (
                  comments
                    .filter((c) => c.authorType === 'client' && !c.deleted && !c.replyToId)
                    .slice()
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                    .slice(0, 5)
                    .map((c) => {
                      const cConcept = concepts.find((x) => x.id === c.conceptId);
                      const cItem = designItems.find((d) => d.id === (c.itemId || cConcept?.itemId));
                      return (
                        <div key={c.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-zinc-900">
                              {cItem?.name || '항목'}
                              {cConcept ? ` · ${conceptLabel(cConcept, concepts)}` : ''}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                c.status === 'resolved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {c.status === 'resolved' ? '확인함' : '확인 전'}
                            </span>
                          </div>
                          <p className="text-zinc-700 whitespace-pre-line leading-relaxed">{c.content}</p>
                          <span className="text-[11px] text-zinc-400 block">{formatDateTimeKR(c.createdAt)}</span>
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            {/* Right sidebar: Client selections & Actions */}
            <div className="space-y-6">
              {/* Selections box */}
              <div className="bg-white rounded-2xl p-6 border border-zinc-200/90 shadow-sm space-y-4">
                <h3 className="font-bold text-base text-zinc-900 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  고객의 항목별 최종 선택 시안
                </h3>

                {selections.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-4 text-center">
                    고객이 아직 시안을 선택하지 않았습니다.
                  </p>
                ) : (
                  selections.map((sel) => {
                    const selConcept = concepts.find((c) => c.id === sel.conceptId);
                    const selItem = designItems.find((d) => d.id === sel.itemId);

                    return (
                      <div
                        key={sel.id}
                        className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs flex items-center gap-3"
                      >
                        {selConcept && (
                          <img
                            src={currentDraft(selConcept, sel).imageUrl}
                            alt=""
                            className="w-12 h-12 rounded-lg object-contain bg-white border border-blue-200"
                          />
                        )}
                        <div>
                          <div className="flex items-center gap-1">
                            {selItem && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-200 text-blue-900">
                                {selItem.name}
                              </span>
                            )}
                            <span className="text-[10px] font-bold text-blue-700 uppercase">
                              {sel.selectionType === 'worldcup_winner'
                                ? '월드컵 우승'
                                : sel.selectionType === 'final'
                                ? '최종 확정'
                                : '선호 후보'}
                            </span>
                          </div>
                          <h4 className="font-bold text-zinc-900 mt-0.5">
                            {selConcept?.title || '선택 시안'}
                          </h4>
                          {sel.reason && <p className="text-zinc-600 text-[11px] mt-0.5">{sel.reason}</p>}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* 고객 수정 요청 횟수 늘리기 */}
              <div className="bg-white rounded-2xl p-6 border border-zinc-200/90 shadow-sm space-y-3">
                <h3 className="font-bold text-sm text-zinc-900">고객 수정 요청 횟수</h3>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  수정 요청 횟수는 항목마다 따로예요 (기본 5회). 디자인 항목 탭에서 각 항목의 &lsquo;수정 요청&rsquo; 칸 숫자를 바꿔 늘리거나 줄일 수 있어요.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DESIGN ITEMS & CONCEPTS */}
        {activeTab === 'concepts' && (
          <div className="space-y-8">
            {/* Create Design Item Form (직접 작성, 별도 자동화버튼 생성 금지, 월드컵 선택 옵션 포함) */}
            <div className="bg-white rounded-2xl p-6 border border-zinc-200/90 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-blue-600" />
                  새 디자인 항목 직접 생성
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  프로젝트에서 진행할 구체적인 디자인 품목(예: 메뉴판, 컵홀더, 로고, 간판 등)을 직접
                  입력하여 생성하세요. 시안 월드컵 진행 여부도 항목별로 선택할 수 있습니다.
                </p>
              </div>

              <form onSubmit={handleAddDesignItem} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <input
                      type="text"
                      required
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="디자인 항목명 직접 입력 (예: 로고, 컵홀더, 메뉴판, 패키지 등)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs sm:text-sm focus:outline-none focus:border-blue-500 font-medium"
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={newItemDesc}
                      onChange={(e) => setNewItemDesc(e.target.value)}
                      placeholder="항목 설명 (선택: 규격, 인쇄 방식 등)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-zinc-700">
                    <input
                      type="checkbox"
                      checked={newItemWorldcup}
                      onChange={(e) => setNewItemWorldcup(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-zinc-300"
                    />
                    <span>이 디자인 항목에 시안 월드컵 비교 기능 활성화</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isAddingItem || !newItemName.trim()}
                    className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-bold transition-all shadow-sm active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    항목 생성
                  </button>
                </div>
              </form>
            </div>

            {/* Design Items and their Concepts */}
            <div className="space-y-8">
              {designItems.length > 0 && (
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs text-zinc-500 font-medium flex items-center gap-1.5">
                    <GripVertical className="w-4 h-4 text-zinc-400" />
                    <span>디자인 항목 카드를 드래그앤드롭하여 순서를 자유롭게 변경할 수 있습니다.</span>
                  </span>
                  <span className="text-[11px] text-zinc-400 font-mono">
                    총 {designItems.length}개 항목
                  </span>
                </div>
              )}

              {designItems.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-3xl border border-zinc-200 p-8 space-y-3">
                  <Tag className="w-10 h-10 text-zinc-300 mx-auto" />
                  <h4 className="font-bold text-zinc-800 text-base">등록된 디자인 항목이 없습니다</h4>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    위 입력창에 디자인 항목명을 직접 입력하여 생성해주세요.
                  </p>
                </div>
              ) : (
                designItems.map((item, index) => {
                  const itemConcepts = concepts.filter((c) => c.itemId === item.id);
                  // 고객이 고른 1차 시안들 (항목 설정에 따라 여러 개일 수 있음)
                  const itemPicks = selections
                    .filter((x) => x.itemId === item.id)
                    .map((sel) => ({ sel, concept: itemConcepts.find((c) => c.id === sel.conceptId) }))
                    .filter((p): p is { sel: ClientSelection; concept: Concept } => Boolean(p.concept));
                  const itemMaxPicks = Math.max(1, item.maxPicks || 1);
                  const itemGroupList = itemGroups(item);
                  const itemFeedbacks = comments
                    .filter(
                      (c) =>
                        !c.deleted &&
                        !c.replyToId &&
                        (c.itemId === item.id ||
                          (!c.itemId && itemConcepts.some((ic) => ic.id === c.conceptId)))
                    )
                    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
                  const isWorldcupOn = item.worldcupEnabled !== false;
                  const isBeingDragged = draggedItemId === item.id;
                  const isOver = dragOverItemId === item.id;
                  const isFileOver = fileDragItemId === item.id;

                  return (
                    <div
                      key={item.id}
                      draggable={textEditingItemId !== item.id}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', item.id);
                        setDraggedItemId(item.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (isFileDrag(e)) {
                          e.dataTransfer.dropEffect = 'copy';
                          if (fileDragItemId !== item.id) setFileDragItemId(item.id);
                          return;
                        }
                        if (dragOverItemId !== item.id) setDragOverItemId(item.id);
                      }}
                      onDragLeave={(e) => {
                        if (isFileDrag(e)) {
                          if (fileDragItemId === item.id && leftElement(e)) setFileDragItemId(null);
                          return;
                        }
                        if (dragOverItemId === item.id) setDragOverItemId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (isFileDrag(e)) {
                          setFileDragItemId(null);
                          uploadBatchFiles(Array.from(e.dataTransfer.files), item.id);
                          return;
                        }
                        handleDropItem(item.id);
                      }}
                      onDragEnd={() => {
                        setDraggedItemId(null);
                        setDragOverItemId(null);
                      }}
                      className={`relative bg-white rounded-3xl p-6 sm:p-8 border shadow-sm space-y-6 transition-all duration-200 ${
                        isBeingDragged ? 'opacity-40 scale-[0.98]' : 'opacity-100'
                      } ${
                        isOver || isFileOver
                          ? 'border-blue-500 ring-2 ring-blue-500/30 bg-blue-50/10'
                          : 'border-zinc-200/90'
                      }`}
                    >
                      {isFileOver && (
                        <div className="pointer-events-none absolute inset-0 z-20 !mt-0 rounded-3xl border-2 border-dashed border-blue-500 bg-blue-50/80 text-blue-700">
                          <div className="sticky top-[35vh] py-10 flex flex-col items-center gap-2">
                            <UploadCloud className="w-8 h-8" />
                            <p className="text-sm font-bold">여기에 놓으면 &lsquo;{item.name}&rsquo; 시안으로 등록돼요</p>
                            <p className="text-[11px] text-blue-600/80">여러 장을 한 번에 놓아도 됩니다</p>
                          </div>
                        </div>
                      )}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                        <div className="flex items-start sm:items-center gap-3">
                          {/* Drag handle */}
                          <div
                            className="p-2 -ml-2 text-zinc-400 hover:text-zinc-700 cursor-grab active:cursor-grabbing hover:bg-zinc-100 rounded-lg transition-colors shrink-0"
                            title="클릭 후 드래그하여 순서 변경"
                          >
                            <GripVertical className="w-5 h-5" />
                          </div>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-mono font-bold text-zinc-400">
                                0{index + 1}
                              </span>
                              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                                디자인 항목
                              </span>
                              <h3 className="text-xl font-bold text-zinc-900 tracking-tight">
                                <InlineEditText
                                  value={item.name}
                                  placeholder="항목 이름"
                                  onSave={(name) => handleRenameItem(item, { name })}
                                  onEditingChange={(on) => setTextEditingItemId(on ? item.id : null)}
                                />
                              </h3>
                              <span className="text-[13.8px] text-zinc-400 font-semibold">
                                ({itemConcepts.length}개 시안)
                              </span>

                              {/* World Cup Toggle Pill */}
                              <button
                                type="button"
                                onClick={() => handleToggleItemWorldcup(item)}
                                className={`text-[13.8px] font-semibold px-3 py-[3px] rounded-full border transition-colors flex items-center gap-1.5 ${
                                  isWorldcupOn
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                                }`}
                                title="클릭하여 월드컵 기능 켜기/끄기"
                              >
                                <Trophy className="w-[14px] h-[14px] text-amber-600" />
                                <span>{isWorldcupOn ? '월드컵 활성' : '월드컵 꺼짐'}</span>
                              </button>

                              {/* 레퍼런스: 평소엔 숫자만, 누르면 시안과 나란히 비교 */}
                              <button
                                type="button"
                                onClick={() => setRefItemId(item.id)}
                                className="text-[13.8px] font-semibold px-3 py-[3px] rounded-full border bg-white text-zinc-600 border-zinc-200 hover:border-zinc-900 hover:text-zinc-900 flex items-center gap-1.5"
                                title="고객이 보내 준 참고 이미지를 넣고 시안과 비교합니다"
                              >
                                <ImageIcon className="w-[14px] h-[14px]" />
                                <span>레퍼런스 {(item.referenceImages || []).length}</span>
                              </button>

                              {/* 나눠 고르기: 묶음마다 하나씩 (예: 로고 → 잉크·도장 스타일) */}
                              {itemConcepts.length > 1 && (
                                <span
                                  className={`text-[13.8px] font-semibold px-3 py-[3px] rounded-full border flex items-center gap-1.5 ${
                                    itemGroupList.length > 0
                                      ? 'bg-violet-50 text-violet-800 border-violet-200'
                                      : 'bg-white text-zinc-600 border-zinc-200'
                                  }`}
                                  title="한 항목에서 여러 가지를 따로 고르게 할 때 (쉼표로 구분)"
                                >
                                  <span>나눠 고르기</span>
                                  <InlineEditText
                                    value={(item.choiceGroups || []).join(', ')}
                                    placeholder="예: 로고, 잉크·도장 스타일"
                                    allowEmpty
                                    onSave={(text) => handleSetGroups(item, text)}
                                    onEditingChange={(on) => setTextEditingItemId(on ? item.id : null)}
                                  />
                                </span>
                              )}

                              {/* 고객이 고를 수 있는 시안 수 (나눠 고르기면 묶음마다 하나라서 숨김) */}
                              {itemConcepts.length > 1 && itemGroupList.length === 0 && (
                                <label
                                  className="text-[13.8px] font-semibold px-3 py-[3px] rounded-full border bg-white text-zinc-600 border-zinc-200 flex items-center gap-1.5"
                                  title="고객이 이 항목에서 고를 수 있는 1차 시안 수"
                                >
                                  <span>고객 선택</span>
                                  <input
                                    key={itemMaxPicks}
                                    type="number"
                                    min={1}
                                    max={itemConcepts.length}
                                    defaultValue={itemMaxPicks}
                                    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                                    onBlur={(e) => {
                                      const n = Math.min(itemConcepts.length, Math.max(1, Math.round(Number(e.target.value) || 1)));
                                      e.target.value = String(n);
                                      if (n !== itemMaxPicks) handleChangeMaxPicks(item, n);
                                    }}
                                    className="w-10 bg-transparent font-bold text-zinc-900 text-center outline-none border-b border-zinc-300 focus:border-zinc-900"
                                  />
                                  <span>개</span>
                                </label>
                              )}
                              {(() => {
                                const limit = itemFeedbackLimit(item, project);
                                const used = itemFeedbackUsed(item, comments, concepts);
                                return (
                                  <label
                                    className="text-[13.8px] font-semibold px-3 py-[3px] rounded-full border bg-white text-zinc-600 border-zinc-200 flex items-center gap-1.5"
                                    title="고객이 이 항목에서 보낼 수 있는 수정 요청 횟수"
                                  >
                                    <span>수정 요청</span>
                                    <span className="text-zinc-400 font-mono">{used} /</span>
                                    <input
                                      key={limit}
                                      type="number"
                                      min={0}
                                      max={99}
                                      defaultValue={limit}
                                      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                                      onBlur={(e) => {
                                        const n = Math.min(99, Math.max(0, Math.round(Number(e.target.value) || 0)));
                                        e.target.value = String(n);
                                        if (n !== limit) handleChangeFeedbackLimit(item, n);
                                      }}
                                      className="w-9 bg-transparent font-bold text-zinc-900 text-center outline-none border-b border-zinc-300 focus:border-zinc-900"
                                    />
                                    <span>회</span>
                                  </label>
                                );
                              })()}
                            </div>
                            <div className="text-[13.8px] text-zinc-500 mt-1">
                              <InlineEditText
                                value={item.description || ''}
                                placeholder="+ 항목 설명 추가"
                                allowEmpty
                                onSave={(description) => handleRenameItem(item, { description })}
                                onEditingChange={(on) => setTextEditingItemId(on ? item.id : null)}
                              />
                            </div>
                            <div
                              className="mt-2"
                              onFocus={() => setTextEditingItemId(item.id)}
                              onBlur={() => setTextEditingItemId(null)}
                            >
                              <OrderLinksEditor
                                links={item.orderLinks || []}
                                isPublic={Boolean(item.orderLinksPublic)}
                                onChange={(updates) => handleOrderLinks(item, updates)}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {/* 시안 올리기 | 준비 중 (누르면 고객 화면에 '시안 준비 중' 그림, 올리면 자동으로 꺼짐) */}
                          <div className="inline-flex rounded-xl shadow-sm overflow-hidden">
                            <button
                              type="button"
                              onClick={() => {
                                setBatchTargetItemId(item.id);
                                batchFileInputRef.current?.click();
                              }}
                              disabled={isBatchUploading}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-50"
                              title="이미지를 한 장이든 여러 장이든 골라서 올립니다 (끌어다 놓아도 돼요)"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              시안 올리기
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePreparing(item)}
                              className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-bold whitespace-nowrap border-l transition-colors ${
                                item.preparing
                                  ? 'bg-amber-400 hover:bg-amber-500 text-zinc-900 border-amber-500'
                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-700/30'
                              }`}
                              title="고객 화면에 '시안 준비 중' 그림을 보여 줍니다. 시안이나 수정안을 올리면 자동으로 꺼져요"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              {item.preparing ? '준비 중 ✓' : '준비 중'}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDeletingItemId(item.id)}
                            className="p-2 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                            title="항목 삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Item-level Revision & Final Concept Action Bar */}
                      {(() => {
                        const itemSelection = selections.find((s) => s.itemId === item.id);
                        const selectedConcept = itemSelection
                          ? concepts.find((c) => c.id === itemSelection.conceptId)
                          : null;

                        // 고객이 이 항목의 1차 시안을 고르면 바로 수정안을 올릴 수 있다 (다른 항목을 기다리지 않음)
                        if (isSelectionConfirmed || selectedConcept) {
                          if (selectedConcept) {
                            return null; // 아래 '수정안' 칸에서 다룬다
                          }
                          return (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
                              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>고객이 아직 이 항목의 대표 시안을 선택하지 않았습니다.</span>
                            </div>
                          );
                        }

                        return (
                          <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                              고객이 이 항목의 1차 시안을 고르면 여기서 바로 수정안을 올릴 수 있어요.
                            </span>
                            {isAllItemsSelected && (
                              <button
                                type="button"
                                onClick={handleConfirmSelections}
                                disabled={isConfirmingSelections}
                                className="px-3 py-1 bg-zinc-900 text-white font-bold text-xs rounded-lg hover:bg-zinc-800 shrink-0 transition-colors"
                              >
                                선택 확인 및 활성화
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {/* Concepts Grid for this item */}
                      {itemConcepts.length === 0 ? (
                        <div className="text-center py-10 px-4 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50/50 flex flex-col items-center justify-center gap-3">
                          <Images className="w-8 h-8 text-zinc-300" />
                          <p className="text-xs text-zinc-500 font-medium">이 항목에 등록된 시안이 없습니다.</p>
                          <p className="text-[11px] text-zinc-400">이미지를 여기로 끌어다 놓거나 위의 시안 올리기를 누르세요. 아직이면 준비 중을 눌러 두세요.</p>
                        </div>
                      ) : itemPicks.length > 0 ? (
                        /* 고객이 고른 뒤: 고른 시안마다 왼쪽 고정 + 오른쪽 수정안 칸, 안 고른 1차 시안은 작게 */
                        <div className="space-y-6">
                          {itemPicks.map(({ sel, concept: picked }) => (
                            <div key={picked.id} className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-start">
                              <div className="lg:sticky lg:top-24">
                                <ConceptCard
                                  concept={picked}
                                  commentCount={comments.filter((c) => c.conceptId === picked.id).length}
                                  selection={sel}
                                  isAdmin
                                  onOpenViewer={() => {
                                    const idx = concepts.findIndex((x) => x.id === picked.id);
                                    setViewerConceptIdx(idx >= 0 ? idx : 0);
                                    setIsViewerOpen(true);
                                  }}
                                  onEdit={() => {
                                    setEditingConcept(picked);
                                    setIsConceptModalOpen(true);
                                  }}
                                  onDelete={() => setDeletingConceptId(picked.id)}
                                />
                              </div>
                              <RevisionRoundsPanel
                                concept={picked}
                                selection={sel}
                                onUpload={({ final, files }) => openVersionUpload(picked, final, files)}
                                onOpenImage={(url) =>
                                  setPreviewImage({ slides: [{ id: url, imageUrl: url, label: conceptLabel(picked, concepts) }], index: 0 })
                                }
                              />
                            </div>
                          ))}
                          {itemConcepts.length > itemPicks.length && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11px] text-zinc-400 mr-1">
                                {itemPicks.length < itemMaxPicks
                                  ? `고객이 ${itemMaxPicks - itemPicks.length}개 더 고를 수 있는 1차 시안`
                                  : '고르지 않은 1차 시안'}
                              </span>
                              {itemConcepts
                                .filter((c) => !itemPicks.some((p) => p.concept.id === c.id))
                                .map((c) => (
                                  <div key={c.id} className="relative group/thumb">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const idx = concepts.findIndex((x) => x.id === c.id);
                                        setViewerConceptIdx(idx >= 0 ? idx : 0);
                                        setIsViewerOpen(true);
                                      }}
                                      title={conceptLabel(c, concepts)}
                                      className="block w-10 h-10 rounded-lg bg-white border border-zinc-200 overflow-hidden opacity-70 hover:opacity-100"
                                    >
                                      <img src={originalImage(c)} alt="" className="w-full h-full object-contain" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeletingConceptId(c.id)}
                                      title="이 시안 삭제"
                                      aria-label="이 시안 삭제"
                                      className="absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full bg-white border border-zinc-300 text-zinc-500 hover:text-rose-600 hover:border-rose-400 flex items-center justify-center shadow-sm"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {itemConcepts.map((concept) => {
                            return (
                              <div key={concept.id} className="flex flex-col gap-2">
                                <ConceptCard
                                  concept={concept}
                                  commentCount={comments.filter((c) => c.conceptId === concept.id).length}
                                  selection={selections.find((s) => s.conceptId === concept.id)}
                                  isAdmin
                                  isDraggable
                                  isBeingDragged={draggedConceptId === concept.id}
                                  isDragOver={dragOverConceptId === concept.id}
                                  onDragStart={(e) => handleConceptDragStart(e, concept.id)}
                                  onDragOver={(e) => handleConceptDragOver(e, concept.id)}
                                  onDragLeave={(e) => handleConceptDragLeave(e, concept.id)}
                                  onDrop={(e) => {
                                    if (isFileDrag(e)) return; // 항목으로 넘겨 일괄 등록
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleDropConcept(concept.id, item.id);
                                  }}
                                  onDragEnd={() => {
                                    setDraggedConceptId(null);
                                    setDragOverConceptId(null);
                                  }}
                                  onOpenViewer={() => {
                                    const idx = concepts.findIndex((x) => x.id === concept.id);
                                    setViewerConceptIdx(idx >= 0 ? idx : 0);
                                    setIsViewerOpen(true);
                                  }}
                                  onOpenComparison={() => setComparisonConcept(concept)}
                                  onEdit={() => {
                                    setEditingConcept(concept);
                                    setIsConceptModalOpen(true);
                                  }}
                                  onDelete={() => setDeletingConceptId(concept.id)}
                                />
                                {itemGroupList.length > 0 && (
                                  <div className="flex items-center gap-1 flex-wrap text-xs">
                                    <span className="text-zinc-400 mr-0.5">묶음</span>
                                    {itemGroupList.map((g) => {
                                      const on = groupOf(concept, item) === g;
                                      return (
                                        <button
                                          key={g}
                                          type="button"
                                          onClick={() => !on && handleConceptGroup(concept, g)}
                                          className={`px-2 py-0.5 rounded-full border font-semibold ${
                                            on
                                              ? 'bg-violet-600 text-white border-violet-600'
                                              : 'bg-white text-zinc-500 border-zinc-200 hover:border-violet-400 hover:text-violet-700'
                                          }`}
                                        >
                                          {g}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {/* Customer Feedback Section for this Design Item */}
                      <div className="mt-8 pt-6 border-t border-zinc-100 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-zinc-900 bg-zinc-100 px-2.5 py-1 rounded">
                              고객 수정 요청
                            </span>
                            <span className="text-xs text-zinc-500 font-mono">
                              ({itemFeedbacks.length}건 접수)
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-400">
                            체크 버튼을 눌러 확인 여부를 표시할 수 있습니다.
                          </span>
                        </div>

                        {itemFeedbacks.length === 0 ? (
                          <div className="py-6 px-4 bg-zinc-50/50 rounded-2xl text-center text-xs text-zinc-400 border border-zinc-100">
                            이 항목에는 아직 받은 수정 요청이 없습니다.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {itemFeedbacks.map((fb, fIdx) => {
                              const isResolved = fb.status === 'resolved';
                              const targetConcept = concepts.find((c) => c.id === fb.conceptId);

                              return (
                                <div
                                  key={fb.id}
                                  className={`p-4 rounded-2xl border transition-all ${
                                    isResolved
                                      ? 'bg-zinc-50/60 border-zinc-200/60 opacity-80'
                                      : 'bg-white border-zinc-200 shadow-sm'
                                  }`}
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-mono font-bold text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded">
                                        #{fIdx + 1}
                                      </span>
                                      {targetConcept && (
                                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                                          {targetConcept.title}
                                        </span>
                                      )}
                                      <div className="flex items-center gap-1 text-[11px] text-zinc-400 font-mono">
                                        <Clock className="w-3 h-3 text-zinc-300" />
                                        <span>{formatDateTimeKR(fb.createdAt)}</span>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleToggleFeedbackStatus(fb.id, fb.status)}
                                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                        isResolved
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                          : 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm'
                                      }`}
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>{isResolved ? '디자이너 확인 완료' : '피드백 확인 체크'}</span>
                                    </button>
                                  </div>

                                  <p className="text-xs sm:text-sm text-zinc-800 whitespace-pre-wrap leading-relaxed pl-1">
                                    {fb.content}
                                    {fb.updatedAt && <span className="ml-1.5 text-[11px] text-zinc-400">(고객이 고침)</span>}
                                  </p>
                                  {renderReplies(fb)}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Fallback for any unassigned concepts */}
              {(() => {
                const unassignedConcepts = concepts.filter(
                  (c) => !c.itemId || !designItems.some((it) => it.id === c.itemId)
                );
                if (unassignedConcepts.length === 0) return null;

                return (
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-amber-200/90 shadow-sm space-y-6">
                    <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          미분류 시안
                        </span>
                        <h3 className="text-lg font-bold text-zinc-900">
                          지정된 디자인 항목이 없는 시안 ({unassignedConcepts.length}개)
                        </h3>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {unassignedConcepts.map((concept) => (
                        <ConceptCard
                          key={concept.id}
                          concept={concept}
                          commentCount={comments.filter((c) => c.conceptId === concept.id).length}
                          selection={selections.find((s) => s.conceptId === concept.id)}
                          isAdmin
                          isDraggable
                          isBeingDragged={draggedConceptId === concept.id}
                          isDragOver={dragOverConceptId === concept.id}
                          onDragStart={(e) => handleConceptDragStart(e, concept.id)}
                          onDragOver={(e) => handleConceptDragOver(e, concept.id)}
                          onDragLeave={(e) => handleConceptDragLeave(e, concept.id)}
                          onDrop={(e) => {
                            if (isFileDrag(e)) return;
                            e.preventDefault();
                            e.stopPropagation();
                            handleDropConcept(concept.id);
                          }}
                          onDragEnd={() => {
                            setDraggedConceptId(null);
                            setDragOverConceptId(null);
                          }}
                          onOpenViewer={() => {
                            const idx = concepts.findIndex((x) => x.id === concept.id);
                            setViewerConceptIdx(idx >= 0 ? idx : 0);
                            setIsViewerOpen(true);
                          }}
                          onOpenComparison={() => setComparisonConcept(concept)}
                          onEdit={() => {
                            setEditingConcept(concept);
                            setIsConceptModalOpen(true);
                          }}
                          onDelete={() => setDeletingConceptId(concept.id)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB: ESTIMATE (견적서 관리) */}
        {activeTab === 'estimate' && (
          <ProjectEstimateEditor
            projectId={project.id}
            shareToken={project.shareToken}
            initialEstimate={project.estimate}
            projectTitle={project.title}
            companyName={project.companyName}
            clientName={project.clientName}
            clientEmail={project.clientEmail}
            onSaved={(savedEstimate) => {
              setProject({
                ...project,
                estimate: savedEstimate,
              });
            }}
          />
        )}

        {/* TAB 3: COMMENTS */}
        {activeTab === 'comments' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-zinc-200/90 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-zinc-900">고객 수정 요청</h2>
              <p className="text-xs text-zinc-500 mt-1">
                시안 이미지 위 지정된 핀 코멘트와 피드백 목록입니다. 해결된 항목은 상태를 변경하세요.
              </p>
            </div>

            {comments.filter((c) => !c.deleted && !c.replyToId).length === 0 ? (
              <p className="text-xs text-zinc-400 py-12 text-center">
                아직 등록된 코멘트가 없습니다.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {comments.filter((c) => !c.deleted && !c.replyToId).map((comment) => {
                  const targetConcept = concepts.find((c) => c.id === comment.conceptId);
                  const isResolved = comment.status === 'resolved';

                  return (
                    <div
                      key={comment.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-zinc-900">
                            {comment.authorName}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            ({comment.authorType === 'client' ? '고객' : '디자이너'})
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
                            {targetConcept?.title || '시안'}
                          </span>
                          {typeof comment.positionX === 'number' && (
                            <span className="text-[11px] text-rose-600 bg-rose-50 px-2 py-0.5 rounded font-mono">
                              핀 좌표 ({comment.positionX.toFixed(0)}%, {comment.positionY?.toFixed(0)}%)
                            </span>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
                          {comment.content}
                        </p>
                        <span className="text-[11px] text-zinc-400 block">
                          작성일시: {formatDateTimeKR(comment.createdAt)}
                          {comment.updatedAt && ' · 고객이 고침'}
                        </span>
                        {comment.authorType === 'client' && renderReplies(comment)}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleFeedbackStatus(comment.id, comment.status)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                            isResolved
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isResolved ? '디자이너 확인 완료' : '피드백 확인 체크'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: VERSIONS */}
        {activeTab === 'versions' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-zinc-200/90 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-zinc-900">시안별 버전 이력 관리</h2>
              <p className="text-xs text-zinc-500 mt-1">
                시안마다 1차 시안부터 최신 수정본까지 차례대로 볼 수 있습니다.
              </p>
            </div>

            <div className="space-y-6">
              {concepts.map((concept) => {
                const vList = concept.versions || [];
                return (
                  <div
                    key={concept.id}
                    className="p-5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-base text-zinc-900">{concept.title || `CONCEPT 0${concept.displayOrder || ''}`}</h3>
                      {vList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setComparisonConcept(concept)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-indigo-700 hover:bg-zinc-50 transition-colors"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          버전 좌우 비교
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {vList.map((ver) => (
                        <div
                          key={ver.id}
                          className="bg-white p-3 rounded-xl border border-zinc-200 shadow-sm flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs font-bold mb-2">
                              <span className="text-blue-600">{versionLabel(ver)}</span>
                              <span className="text-zinc-400 font-normal">
                                {formatDateKR(ver.createdAt)}
                              </span>
                            </div>
                            <div className="aspect-[4/3] bg-zinc-50 rounded-lg overflow-hidden flex items-center justify-center mb-2">
                              <img
                                src={ver.imageUrl}
                                alt={`v${ver.versionNumber}`}
                                className="w-full h-full object-contain p-1"
                              />
                            </div>
                          </div>
                          <p className="text-[11px] text-zinc-600 line-clamp-2">
                            {ver.changeSummary || '수정본'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 6: ACTIVITY LOGS */}
        {activeTab === 'activity' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-zinc-200/90 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-zinc-900">고객 활동 타임라인</h2>
              <p className="text-xs text-zinc-500 mt-1">
                고객이 공유 링크에 접속하여 시안을 열람, 선택, 월드컵 진행, 코멘트 등을 수행한 활동
                기록입니다.
              </p>
            </div>

            {logs.length === 0 ? (
              <p className="text-xs text-zinc-400 py-12 text-center">
                기록된 활동 로그가 없습니다.
              </p>
            ) : (
              <div className="relative pl-6 border-l-2 border-zinc-200 space-y-6 ml-2">
                {logs.map((log) => (
                  <div key={log.id} className="relative group">
                    <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full bg-blue-600 ring-4 ring-white" />

                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-400">
                          {formatDateTimeKR(log.createdAt)}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 uppercase">
                          {log.activityType}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-zinc-900">
                        {log.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 7: SETTINGS */}
        {activeTab === 'settings' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-zinc-200/90 shadow-sm space-y-6 max-w-2xl">
            <div>
              <h2 className="text-lg font-bold text-zinc-900">프로젝트 설정</h2>
              <p className="text-xs text-zinc-500 mt-1">
                프로젝트 기본 정보 및 정책을 변경할 수 있습니다.
              </p>
            </div>

            <div className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 bg-zinc-50 border border-zinc-200/80 rounded-2xl flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-zinc-800 block">
                    디자인 업체 로고 및 견적 공급자 정보
                  </span>
                  <p className="text-[11px] text-zinc-500">
                    스튜디오 로고와 견적서 공급자 정보는 관리자 대시보드 메인에서 통합 관리됩니다.
                  </p>
                </div>
                <Link
                  href="/dashboard?tab=studio"
                  className="px-3 py-1.5 bg-white hover:bg-zinc-100 border border-zinc-200 rounded-xl text-xs font-semibold text-zinc-800 transition-colors shrink-0 shadow-sm"
                >
                  대시보드에서 설정
                </Link>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">프로젝트명</label>
                <input
                  type="text"
                  value={project.title}
                  onChange={(e) => setProject({ ...project, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">최대 수정 횟수</label>
                <input
                  type="number"
                  value={project.maxRevisionCount}
                  onChange={(e) =>
                    setProject({ ...project, maxRevisionCount: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">검토 마감일</label>
                <input
                  type="date"
                  value={project.dueDate || ''}
                  onChange={(e) => setProject({ ...project, dueDate: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.worldcupEnabled !== false}
                    onChange={(e) => setProject({ ...project, worldcupEnabled: e.target.checked })}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-zinc-300"
                  />
                  <span className="text-xs font-semibold text-zinc-700">
                    프로젝트 전체 시안 월드컵 기능 허용 (개별 항목 활성화 필요)
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const repo = getProjectRepository();
                  await repo.updateProject(project.id, {
                    title: project.title,
                    companyLogoUrl: project.companyLogoUrl,
                    maxRevisionCount: project.maxRevisionCount,
                    dueDate: project.dueDate,
                    worldcupEnabled: project.worldcupEnabled,
                  });
                  toast.success('설정이 저장되었습니다.');
                }}
                className="px-5 py-2.5 bg-zinc-900 text-white font-bold rounded-xl text-xs hover:bg-zinc-800 transition-colors"
              >
                설정 변경 사항 저장
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Hidden input for batch photo upload */}
      <input
        ref={batchFileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleBatchFilesSelected}
        className="hidden"
      />

      {/* Floating progress indicator for batch upload */}
      {isBatchUploading && batchProgress && (
        <div className="fixed bottom-6 right-6 z-50 bg-zinc-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border border-zinc-700 animate-in fade-in slide-in-from-bottom-4">
          <Loader2 className="w-5 h-5 text-blue-400 animate-spin shrink-0" />
          <div>
            <p className="text-xs font-bold">시안 일괄 등록 중...</p>
            <p className="text-[11px] text-zinc-400">
              {batchProgress.current} / {batchProgress.total}개 사진 최적화 및 등록 중
            </p>
          </div>
        </div>
      )}

      {/* Concept Creation / Edit Modal */}
      <ConceptFormModal
        isOpen={isConceptModalOpen}
        onClose={() => {
          setIsConceptModalOpen(false);
          setEditingConcept(null);
          setTargetItemIdForConcept(undefined);
        }}
        designItems={designItems}
        preselectedItemId={targetItemIdForConcept}
        onSubmit={handleSaveConcept}
        initialData={editingConcept}
      />

      {/* Concept Detail & Pin Comments Viewer Modal */}
      <ImageViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        concepts={concepts}
        initialConceptIndex={viewerConceptIdx}
        comments={comments}
        selections={selections}
        isClientView={false}
        onToggleSelect={async (conceptId) => {
          const repo = getProjectRepository();
          const c = concepts.find((x) => x.id === conceptId);
          await repo.updateSelection(project.id, conceptId, 'candidate', undefined, c?.itemId);
          await loadProject();
        }}
        onAddComment={async (commentData) => {
          const repo = getProjectRepository();
          await repo.addComment({
            projectId: project.id,
            conceptId: commentData.conceptId,
            authorName: commentData.authorName,
            authorType: commentData.authorType,
            content: commentData.content,
            positionX: commentData.positionX,
            positionY: commentData.positionY,
            status: 'open',
          });
          await loadProject();
        }}
        onResolveComment={async (commentId) => {
          const repo = getProjectRepository();
          await repo.updateCommentStatus(project.id, commentId, 'resolved');
          await loadProject();
        }}
      />

      {/* Version Comparison Modal */}
      {comparisonConcept && (
        <VersionComparisonModal
          isOpen={Boolean(comparisonConcept)}
          onClose={() => setComparisonConcept(null)}
          concept={comparisonConcept}
        />
      )}

      {/* Delete Concept Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(deletingConceptId)}
        onClose={() => setDeletingConceptId(null)}
        onConfirm={handleDeleteConcept}
        title="시안 삭제"
        description="정말로 이 시안을 삭제하시겠습니까? 연결된 버전 및 코멘트가 함께 삭제됩니다."
        confirmText="삭제하기"
        isDestructive
      />

      {/* Delete Design Item Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(deletingItemId)}
        onClose={() => setDeletingItemId(null)}
        onConfirm={handleDeleteItemConfirm}
        title="디자인 항목 삭제"
        description="이 디자인 항목을 삭제하시겠습니까? 해당 항목에 등록된 시안들도 함께 삭제됩니다."
        confirmText="삭제하기"
        isDestructive
      />

      {/* Add New Version Dialog (수정 시안 또는 최종 시안 업로드) */}
      <RevisionUploadModal
        request={revisionUpload?.request || null}
        onClose={() => setRevisionUpload(null)}
        onSubmit={handleSubmitRevision}
      />

      <SlideViewerModal request={previewImage} onClose={() => setPreviewImage(null)} />
      {(() => {
        const refItem = designItems.find((i) => i.id === refItemId);
        return (
          <ReferenceCompareModal
            open={Boolean(refItem)}
            title={refItem?.name || ''}
            references={refItem?.referenceImages || []}
            drafts={refItem ? buildCompareDrafts(concepts.filter((c) => c.itemId === refItem.id), selections, concepts) : []}
            onClose={() => setRefItemId(null)}
            onAdd={refItem ? (files) => handleAddReferences(refItem, files) : undefined}
            onRemove={refItem ? (id) => handleRemoveReference(refItem, id) : undefined}
          />
        );
      })()}
    </div>
  );
}
