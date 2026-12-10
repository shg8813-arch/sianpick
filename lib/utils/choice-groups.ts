import type { Concept, DesignItem } from '@/types';

/**
 * 한 항목 안에서 따로 고르는 묶음 (예: 로고 도장 = "로고" + "잉크·도장 스타일").
 * 묶음이 2개 이상일 때만 나눠 고르기로 본다. 묶음마다 하나씩 고른다.
 */
export function itemGroups(item?: Pick<DesignItem, 'choiceGroups'> | null): string[] {
  const list = (item?.choiceGroups || []).map((g) => g.trim()).filter(Boolean);
  const unique = Array.from(new Set(list));
  return unique.length >= 2 ? unique : [];
}

/** 시안이 속한 묶음. 나눠 고르지 않는 항목이면 null, 지정이 없으면 첫 묶음 */
export function groupOf(concept: Pick<Concept, 'choiceGroup'>, item?: Pick<DesignItem, 'choiceGroups'> | null): string | null {
  const groups = itemGroups(item);
  if (groups.length === 0) return null;
  return concept.choiceGroup && groups.includes(concept.choiceGroup) ? concept.choiceGroup : groups[0];
}
