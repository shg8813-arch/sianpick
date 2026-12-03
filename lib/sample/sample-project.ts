import { Project } from '@/types';

/**
 * 첫 화면 "체험하기" 용 샘플 프로젝트.
 * - 코드에만 들어 있고 저장소(DB/파일)에는 저장되지 않는다 → 실제 업체 데이터와 섞이지 않는다.
 * - 체험 중 고른 내용은 방문자 브라우저에만 남고 서버로 전송되지 않는다.
 */
export const SAMPLE_SHARE_TOKEN = 'sample';
export const SAMPLE_PROJECT_ID = 'proj-sample';

const T = '2026-01-01T00:00:00.000Z';

function concept(id: string, itemId: string, title: string, file: string, order: number, description: string) {
  const url = `/samples/${file}.svg`;
  return {
    id,
    projectId: SAMPLE_PROJECT_ID,
    itemId,
    title,
    description,
    thumbnailUrl: url,
    displayOrder: order,
    isPublic: true,
    createdAt: T,
    updatedAt: T,
    versions: [
      { id: `${id}-v1`, conceptId: id, versionNumber: 1, imageUrl: url, changeSummary: '1차 시안', isFinal: false, createdAt: T },
    ],
  };
}

export function buildSampleProject(): Project {
  return {
    id: SAMPLE_PROJECT_ID,
    ownerId: 'sample',
    companyName: '모닝브루 (샘플)',
    title: '카페 모닝브루 브랜드 디자인',
    clientName: '샘플 고객',
    description: '시안픽 체험용 샘플입니다. 실제 의뢰와 같은 화면에서 자유롭게 눌러 보세요.',
    status: 'in_review',
    maxRevisionCount: 6,
    usedRevisionCount: 0,
    maxSelectionCount: 1,
    shareToken: SAMPLE_SHARE_TOKEN,
    watermarkEnabled: false,
    downloadEnabled: false,
    worldcupEnabled: false,
    feedbackTokensTotal: 5,
    feedbackTokensUsed: 0,
    createdAt: T,
    updatedAt: T,
    designItems: [
      { id: 'sample-item-logo', projectId: SAMPLE_PROJECT_ID, name: '로고', displayOrder: 1, worldcupEnabled: false, createdAt: T },
      { id: 'sample-item-cup', projectId: SAMPLE_PROJECT_ID, name: '컵홀더', displayOrder: 2, worldcupEnabled: false, createdAt: T },
    ],
    concepts: [
      concept('sample-logo-a', 'sample-item-logo', 'A안 · 클래식', 'logo-a', 1, '원두 심볼과 세리프 서체로 차분한 인상'),
      concept('sample-logo-b', 'sample-item-logo', 'B안 · 모던', 'logo-b', 2, '이니셜 중심의 간결한 인상'),
      concept('sample-logo-c', 'sample-item-logo', 'C안 · 따뜻함', 'logo-c', 3, '아침 해를 담은 밝은 인상'),
      concept('sample-cup-a', 'sample-item-cup', 'A안 · 브라운', 'cup-a', 1, '클래식 로고에 맞춘 컵홀더'),
      concept('sample-cup-b', 'sample-item-cup', 'B안 · 오렌지', 'cup-b', 2, '포인트 컬러를 쓴 컵홀더'),
    ],
    comments: [],
    revisionRequests: [],
    selections: [],
    activityLogs: [],
  };
}
