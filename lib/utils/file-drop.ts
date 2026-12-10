import type React from 'react';

/** 컴퓨터에서 파일을 끌어오는 중인지 (화면 안의 카드 끌기와 구분) */
export function isFileDrag(e: React.DragEvent | DragEvent): boolean {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes('Files');
}

/** 끌어다 놓은 것들 중 이미지 파일만 골라낸다 */
export function imageFilesFrom(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  return Array.from(dt.files).filter((f) => f.type.startsWith('image/'));
}

/** 끌기가 요소 바깥으로 완전히 나갔는지 (안쪽 자식으로 옮겨간 것은 제외) */
export function leftElement(e: React.DragEvent): boolean {
  const next = e.relatedTarget as Node | null;
  return !next || !(e.currentTarget as Node).contains(next);
}
