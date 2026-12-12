import { Project } from '@/types';

export type ProgressKind = 'no_concepts' | 'waiting' | 'requested' | 'all_picked' | 'approved';

export interface ProjectProgress {
  kind: ProgressKind;
  /** 디자이너에게 보여 줄 짧은 상태 */
  label: string;
  /** 지금 누가 무엇을 해야 하는지 */
  hint: string;
  /** 아직 확인하지 않은 고객 수정 요청 수 */
  openRequests: number;
  className: string;
}

/** 프로젝트가 지금 어느 단계인지 (대시보드 카드·프로젝트 화면 공통) */
export function getProjectProgress(project: Project): ProjectProgress {
  const items = project.designItems || [];
  const concepts = project.concepts || [];
  const selections = project.selections || [];
  const openRequests = (project.comments || []).filter(
    (c) => c.authorType === 'client' && !c.deleted && c.status !== 'resolved'
  ).length;
  const picked = items.filter((it) => selections.some((s) => s.itemId === it.id)).length;

  if (project.status === 'approved') {
    return {
      kind: 'approved',
      label: '승인 완료',
      hint: '고객이 최종 승인했습니다.',
      openRequests,
      className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  if (openRequests > 0) {
    return {
      kind: 'requested',
      label: `수정 요청 ${openRequests}건`,
      hint: '고객이 수정 요청을 보냈습니다. 확인하고 수정본을 올려 주세요.',
      openRequests,
      className: 'bg-amber-50 text-amber-800 border border-amber-300',
    };
  }
  if (concepts.length === 0) {
    return {
      kind: 'no_concepts',
      label: '시안 올리기 전',
      hint: '디자인 항목을 만들고 시안을 올린 뒤 고객에게 링크를 보내 주세요.',
      openRequests,
      className: 'bg-zinc-100 text-zinc-700 border border-zinc-200',
    };
  }
  if (items.length > 0 && picked === items.length) {
    return {
      kind: 'all_picked',
      label: '고객 승인 대기',
      hint: '고객이 시안을 모두 골랐습니다. 최종 승인을 기다리는 중입니다.',
      openRequests,
      className: 'bg-blue-50 text-blue-800 border border-blue-200',
    };
  }
  return {
    kind: 'waiting',
    label: `고객 응답 대기 (${picked}/${items.length})`,
    hint: '고객이 시안을 고르기를 기다리는 중입니다.',
    openRequests,
    className: 'bg-blue-50 text-blue-800 border border-blue-200',
  };
}
