import { Concept, ConceptVersion } from '@/types';

/** 같은 디자인 항목 안에서의 순번 (1부터). 목록에 보이는 순서와 같다. */
export function conceptNumber(concept: Concept, all: Concept[]): number {
  const siblings = all.filter((c) => c.itemId === concept.itemId);
  const idx = siblings.findIndex((c) => c.id === concept.id);
  return idx >= 0 ? idx + 1 : 1;
}

/** 고객·디자이너 화면 공통 시안 이름: 제목이 있으면 "시안 1 · 제목", 없으면 "시안 1" */
export function conceptLabel(concept: Concept, all: Concept[]): string {
  const base = `시안 ${conceptNumber(concept, all)}`;
  const title = (concept.title || '').trim();
  return title && title !== base ? `${base} · ${title}` : base;
}

/** 수정본 차수 이름: 1차 시안, 2차 시안 … / 최종 시안 */
export function versionLabel(version?: Pick<ConceptVersion, 'versionNumber' | 'isFinal'> | null): string {
  if (!version) return '1차 시안';
  if (version.isFinal) return '최종 시안';
  return `${version.versionNumber || 1}차 시안`;
}
