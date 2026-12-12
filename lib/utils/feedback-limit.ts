import type { Concept, DesignItem, PinComment, Project } from '@/types';

/** 항목마다 고객이 보낼 수 있는 수정 요청 기본 횟수 */
export const DEFAULT_ITEM_FEEDBACK_LIMIT = 5;

/** 이 항목의 수정 요청 한도 (항목 관리 칸에서 디자이너가 조절) */
export function itemFeedbackLimit(item: DesignItem, project?: Pick<Project, 'feedbackPerItem'> | null): number {
  const n = item.feedbackLimit ?? project?.feedbackPerItem ?? DEFAULT_ITEM_FEEDBACK_LIMIT;
  return Math.max(0, Math.floor(n));
}

/** 이 항목에 고객이 보낸 수정 요청 수 */
export function itemFeedbackUsed(item: DesignItem, comments: PinComment[], concepts: Concept[]): number {
  return comments.filter(
    (c) =>
      c.authorType === 'client' &&
      !c.deleted &&
      !c.replyToId &&
      (c.itemId === item.id || (!c.itemId && concepts.some((k) => k.id === c.conceptId && k.itemId === item.id)))
  ).length;
}

export function itemFeedbackRemaining(
  item: DesignItem,
  comments: PinComment[],
  concepts: Concept[],
  project?: Pick<Project, 'feedbackPerItem'> | null
): number {
  return Math.max(0, itemFeedbackLimit(item, project) - itemFeedbackUsed(item, comments, concepts));
}

/** 프로젝트 전체 합계 (요약 표시용) */
export function projectFeedbackSummary(project: Project): { used: number; total: number; remaining: number } {
  const items = project.designItems || [];
  const comments = project.comments || [];
  const concepts = project.concepts || [];
  let used = 0;
  let total = 0;
  let remaining = 0;
  for (const it of items) {
    const lim = itemFeedbackLimit(it, project);
    const u = itemFeedbackUsed(it, comments, concepts);
    total += lim;
    used += u;
    remaining += Math.max(0, lim - u);
  }
  return { used, total, remaining };
}
