import { Concept, ConceptVersion, Selection } from '@/types';

/**
 * 시안이 다듬어지는 과정을 "차수(라운드)"로 본다.
 * - 1차: 처음 올린 시안들 중 하나를 고객이 고른다 (Selection.conceptId)
 * - 2차~: 고른 시안을 다듬은 수정안. 한 차수에 안이 여러 개면 고객이 그중 하나를 고른다 (Selection.versionId)
 *         안이 하나뿐이면 고르지 않아도 그 안이 이번 차수의 결과다.
 * - 최종: isFinal 이 붙은 차수. 고객은 최종 승인으로 마무리한다.
 */
export interface DraftRound {
  number: number; // 2, 3, 4 …
  options: ConceptVersion[];
  isFinal: boolean;
  /** 이번 차수에서 결과로 쓰이는 안 (고객이 고른 안, 또는 안이 하나뿐이면 그 안). 아직 안 골랐으면 null */
  picked: ConceptVersion | null;
}

/** 원본(1차) 이미지. 수정본이 올라오며 thumbnailUrl 이 바뀌어도 처음 이미지를 돌려준다 */
export function originalImage(concept: Concept): string {
  const v1 = (concept.versions || []).find((v) => (v.versionNumber || 1) <= 1);
  return v1?.imageUrl || concept.thumbnailUrl;
}

export function draftRounds(concept: Concept | null | undefined, selection?: Selection | null): DraftRound[] {
  if (!concept) return [];
  const byRound = new Map<number, ConceptVersion[]>();
  for (const v of concept.versions || []) {
    const n = v.versionNumber || 1;
    if (n <= 1) continue;
    byRound.set(n, [...(byRound.get(n) || []), v]);
  }
  return Array.from(byRound.keys())
    .sort((a, b) => a - b)
    .map((number) => {
      const options = byRound.get(number)!;
      const chosen = selection?.versionId ? options.find((o) => o.id === selection.versionId) : undefined;
      return {
        number,
        options,
        isFinal: options.some((o) => o.isFinal),
        picked: chosen || (options.length === 1 ? options[0] : null),
      };
    });
}

/**
 * 고객이 아직 확인하지 않은 새 수정안이 있는지.
 * 수정안이 올라오면 고객이 그 차수의 안을 "이걸로 할게요"로 골라야 확인한 것으로 본다.
 * (안이 하나뿐인 최종 시안은 최종 승인으로 확인한다)
 */
export function awaitingClient(concept: Concept | null | undefined, selection?: Selection | null): boolean {
  const rounds = draftRounds(concept, selection);
  const last = rounds[rounds.length - 1];
  if (!last) return false;
  if (selection?.versionId && last.options.some((o) => o.id === selection.versionId)) return false;
  if (last.isFinal && last.options.length === 1) return false;
  return true;
}

/** 지금 이 항목의 "현재 결과" 이미지 정보: 마지막으로 결정된 안 (없으면 원본) */
export function currentDraft(
  concept: Concept,
  selection?: Selection | null
): { imageUrl: string; version: ConceptVersion | null; roundNumber: number } {
  const rounds = draftRounds(concept, selection);
  for (let i = rounds.length - 1; i >= 0; i--) {
    const p = rounds[i].picked;
    if (p) return { imageUrl: p.imageUrl, version: p, roundNumber: rounds[i].number };
  }
  return { imageUrl: originalImage(concept), version: null, roundNumber: 1 };
}

/** 한 차수 안의 안 이름: 안이 여럿이면 A안, B안 … */
export function optionLabel(round: DraftRound, version: ConceptVersion): string {
  if (round.options.length <= 1) return '';
  const idx = round.options.findIndex((o) => o.id === version.id);
  return `${String.fromCharCode(65 + Math.max(0, idx))}안`;
}

export function roundLabel(round: Pick<DraftRound, 'number' | 'isFinal'>): string {
  return round.isFinal ? '최종 시안' : `${round.number}차 수정안`;
}

/**
 * 디자이너가 다음에 올릴 차수 제안.
 * 마지막 차수가 이미 결정됐으면 다음 차수, 고객이 아직 고르는 중이면 같은 차수에 안을 더한다.
 */
export function suggestedUploadRound(concept: Concept, selection?: Selection | null): {
  latest: number;
  latestDecided: boolean;
} {
  const rounds = draftRounds(concept, selection);
  const last = rounds[rounds.length - 1];
  if (!last) return { latest: 1, latestDecided: true };
  return { latest: last.number, latestDecided: Boolean(last.picked) };
}
