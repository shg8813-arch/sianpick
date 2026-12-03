import { Project } from '@/types';

const VALID_STATUS = new Set(['draft', 'in_review', 'revising', 'approved']);

function unionById<T extends { id?: string }>(server: T[] = [], client: T[] = []): T[] {
  const map = new Map<string, T>();
  const noId: T[] = [];
  for (const item of server) (item?.id ? map.set(item.id, item) : noId.push(item));
  for (const item of client) (item?.id ? map.set(item.id, item) : noId.push(item));
  return [...Array.from(map.values()), ...noId];
}

/**
 * 공유 링크 보유자(고객)가 서버에 반영할 수 있는 필드만 기존 프로젝트에 병합한다.
 * 시안·견적·공유설정·소유자 등 디자이너 관리 필드는 항상 서버 값을 유지한다.
 */
export function mergeClientChanges(existing: Project, incoming: Project): Project {
  const next: Project = { ...existing };

  // 선택은 취소(삭제)도 가능해야 하므로 클라이언트 값으로 교체
  if (Array.isArray(incoming.selections)) next.selections = incoming.selections;

  // 댓글·수정요청·활동로그는 id 기준 합집합 (클라이언트 값이 우선)
  if (Array.isArray(incoming.comments)) next.comments = unionById(existing.comments, incoming.comments);
  if (Array.isArray(incoming.revisionRequests)) {
    next.revisionRequests = unionById(existing.revisionRequests, incoming.revisionRequests);
  }
  if (Array.isArray(incoming.activityLogs)) {
    next.activityLogs = unionById(existing.activityLogs, incoming.activityLogs);
  }

  // 카운터는 감소 불가 (수정횟수·피드백 토큰 우회 방지)
  if (typeof incoming.usedRevisionCount === 'number') {
    next.usedRevisionCount = Math.max(existing.usedRevisionCount || 0, incoming.usedRevisionCount);
  }
  if (typeof incoming.feedbackTokensUsed === 'number') {
    next.feedbackTokensUsed = Math.max(existing.feedbackTokensUsed || 0, incoming.feedbackTokensUsed);
  }

  if (typeof incoming.status === 'string' && VALID_STATUS.has(incoming.status)) {
    next.status = incoming.status;
  }

  // 최종 승인 시각: 처음 승인될 때 한 번만 기록 (시각은 서버 기준)
  if (next.status === 'approved' && existing.status !== 'approved') {
    next.approvedAt = new Date().toISOString();
  }

  return next;
}
