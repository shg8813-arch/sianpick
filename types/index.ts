export type ProjectStatus = 'draft' | 'in_review' | 'revising' | 'approved';

export type RevisionStatus =
  | 'draft'
  | 'submitted'
  | 'designer_review'
  | 'in_progress'
  | 'version_uploaded'
  | 'client_confirmed'
  | 'rejected';

export type AuthorType = 'designer' | 'client';

export type SelectionType = 'candidate' | 'worldcup_winner' | 'final';

export type ActivityType =
  | 'page_view'
  | 'concept_view'
  | 'concept_select'
  | 'concept_unselect'
  | 'worldcup_start'
  | 'worldcup_complete'
  | 'comment_create'
  | 'revision_submit'
  | 'revision_status_change'
  | 'version_add'
  | 'final_approve';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  studioName?: string;
  role: 'designer' | 'client' | 'admin';
  status?: 'active' | 'suspended';
  createdAt: string;
}

export type FeedbackCategory = 'feature' | 'improvement' | 'bug' | 'review' | 'other';

export interface UserFeedback {
  id: string;
  category: FeedbackCategory;
  rating: number; // 1 ~ 5
  authorName: string;
  authorEmail: string;
  studioName?: string;
  content: string;
  createdAt: string;
  status?: 'new' | 'reviewed' | 'resolved';
}

export interface StudioProfile {
  studioName: string; // 디자인 업체 / 스튜디오 상호명
  logoUrl?: string; // 디자인 업체 로고 이미지 URL (고객 페이지 상단 노출)
  logoHeight?: number; // 로고 표시 높이 (px 단위, 기본 36, 20~72px)
  representative: string; // 대표자 성명
  registrationNumber?: string; // 사업자등록번호
  contact?: string; // 스튜디오 연락처
  email?: string; // 이메일
  address?: string; // 사업장 소재지
  bankAccount?: string; // 입금 계좌
  updatedAt?: string;
}

export interface Company {
  id: string;
  ownerId?: string; // 소유 디자이너 계정 id (서버가 부여)
  name: string;
  contactPerson: string;
  email?: string;
  phone?: string;
  memo?: string;
  createdAt: string;
  updatedAt: string;
  projects?: Project[];
}

export interface DesignItem {
  id: string;
  projectId: string;
  name: string; // 예: 로고, 컵홀더, 메뉴판 등 (직접 작성)
  description?: string;
  displayOrder: number;
  worldcupEnabled?: boolean; // 디자인 항목별 월드컵 활성화 여부
  maxPicks?: number; // 고객이 이 항목에서 고를 수 있는 1차 시안 수 (기본 1)
  choiceGroups?: string[]; // 나눠 고르기 묶음 (예: ['로고', '잉크·도장 스타일']). 2개 이상이면 묶음마다 하나씩 고른다
  referenceImages?: ReferenceImage[]; // 고객이 보내 준 참고 이미지 (필요할 때 시안과 나란히 비교)
  orderLinks?: OrderLink[]; // 발주(인쇄·제작) 사이트 링크. 디자이너용
  orderLinksPublic?: boolean; // true면 고객 화면에도 발주 링크를 보여 준다 (기본 비공개)
  feedbackLimit?: number; // 이 항목에서 고객이 보낼 수 있는 수정 요청 횟수 (없으면 프로젝트 기본값, 그것도 없으면 5)
  preparing?: boolean; // 디자이너가 시안(또는 다음 수정안)을 준비 중. 고객 화면에 '시안 준비 중'으로 보이고, 고객이 할 일로 세지 않는다. 시안을 올리면 자동으로 꺼진다
  createdAt: string;
  concepts?: Concept[];
}

export interface OrderLink {
  id: string;
  url: string;
  label?: string;
}

export interface ReferenceImage {
  id: string;
  imageUrl: string;
  addedAt: string;
}

export interface ConceptImage {
  id: string;
  conceptId: string;
  imageUrl: string;
  displayOrder: number;
  createdAt: string;
}

export interface ConceptVersion {
  id: string;
  conceptId: string;
  versionNumber: number;
  imageUrl: string;
  changeSummary?: string;
  revisionRequestId?: string;
  isFinal: boolean;
  createdAt: string;
}

export interface PinComment {
  id: string;
  projectId: string;
  conceptId: string;
  itemId?: string;
  conceptVersionId?: string;
  authorType: AuthorType;
  authorName: string;
  content: string;
  positionX?: number; // 0 - 100%
  positionY?: number; // 0 - 100%
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt?: string; // 고객이 확인 전에 고친 시각
  deleted?: boolean; // 고객이 확인 전에 지움 (횟수에서 빠진다)
  replyToId?: string; // 디자이너 답변이면 답한 수정 요청의 id
}

export interface Concept {
  id: string;
  projectId: string;
  itemId?: string; // 소속된 디자인 항목 ID
  title: string;
  description?: string;
  designConcept?: string;
  colorFontDescription?: string;
  usageRecommendation?: string;
  thumbnailUrl: string;
  displayOrder: number;
  isPublic: boolean;
  linkEnabled?: boolean; // 시안 외부 링크 활성화 여부 (기본: false)
  linkTitle?: string; // 시안 외부 링크 제목 (커스텀 가능)
  linkUrl?: string; // 시안 외부 링크 주소 (커스텀 가능)
  choiceGroup?: string; // 나눠 고르기 항목에서 이 시안이 속한 묶음
  images?: ConceptImage[];
  versions?: ConceptVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface RevisionRequest {
  id: string;
  projectId: string;
  revisionNumber: number;
  content: string;
  status: RevisionStatus;
  submittedAt: string;
  completedAt?: string;
  createdAt: string;
}

export interface Selection {
  id: string;
  projectId: string;
  itemId?: string; // 디자인 항목별 선택 매칭
  conceptId: string;
  /** 수정안 차수에서 고객이 고른 안 (ConceptVersion.id). 1차(원본 시안) 선택만 했으면 없음 */
  versionId?: string;
  selectionType: SelectionType;
  reason?: string;
  isFinal: boolean;
  selectedAt: string;
}

export interface WorldcupMatch {
  id: string;
  sessionId: string;
  leftConceptId: string;
  rightConceptId: string;
  selectedConceptId: string;
  roundNumber: number;
  matchOrder: number;
  createdAt: string;
}

export interface WorldcupSession {
  id: string;
  projectId: string;
  itemId?: string;
  participantName: string;
  winnerConceptId?: string;
  stateJson: {
    rounds: Concept[][];
    currentRoundIdx: number;
    currentMatchIdx: number;
    completed: boolean;
    history: Array<{ round: number; match: number; winnerId: string }>;
  };
  completedAt?: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  projectId: string;
  activityType: ActivityType;
  description: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface EstimateItem {
  id: string;
  name: string; // 항목명 (자유 직접입력)
  description?: string; // 세부내역/규격 (자유 직접입력)
  quantity: number; // 수량 (직접입력)
  unitPrice: number; // 단가 (직접입력)
  amount: number; // 공급가액 (수량 * 단가)
  note?: string; // 비고 (자유 직접입력)
}

export interface ProjectEstimate {
  id: string;
  projectId: string;
  title: string; // 견적서 제목 (예: 디자인 용역 견적서)
  estimateNumber: string; // 견적번호
  issueDate: string; // 발행일자 (YYYY-MM-DD)
  validUntilDate?: string; // 유효기간
  senderName?: string; // 공급자 상호/스튜디오명
  senderRepresentative?: string; // 대표자
  senderRegistrationNumber?: string; // 사업자등록번호
  senderContact?: string; // 연락처
  senderEmail?: string; // 이메일
  senderAddress?: string; // 사업장 소재지
  senderBankAccount?: string; // 입금계좌
  senderLogoUrl?: string; // 공급자 직인/로고 이미지 (하단 삽입용, 미첨부시 업체명만 표시)
  senderLogoHeight?: number; // 로고 표시 높이 (px)
  receiverCompany?: string; // 공급받는자 상호/업체명
  receiverRepresentative?: string; // 대표자/담당자
  receiverContact?: string; // 연락처
  receiverEmail?: string; // 이메일
  items: EstimateItem[]; // 품목 리스트 (자유 직접 입력)
  subtotal: number; // 공급가액 합계
  vatRate: number; // 부가세율 (%) - 기본 10
  vatAmount: number; // 부가세액
  totalAmount: number; // 총 합계금액
  termsAndNotes?: string; // 특약사항 및 비고 (자유 직접입력)
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  companyId?: string;
  companyName?: string;
  companyLogoUrl?: string; // 시안을 제공하는 디자인 업체 로고 이미지 URL (고객 페이지 최상단 바에 표시)
  companyLogoHeight?: number; // 로고 표시 높이 (px)
  ownerId: string;
  title: string;
  clientName: string;
  clientEmail?: string;
  description?: string;
  status: ProjectStatus;
  dueDate?: string;
  maxRevisionCount: number;
  usedRevisionCount: number;
  feedbackTokensTotal?: number; // 피드백 작성 허용 총 수량 (기본 5개)
  feedbackTokensUsed?: number; // 작성 완료된 피드백 수
  feedbackPerItem?: number; // 항목마다 기본 수정 요청 횟수 (새 프로젝트에서 정함, 없으면 5)
  maxSelectionCount: number;
  shareToken: string;
  sharePasswordHash?: string;
  shareExpiresAt?: string;
  watermarkEnabled: boolean;
  downloadEnabled: boolean;
  worldcupEnabled?: boolean; // 프로젝트 단위 월드컵 사용 여부
  approvedAt?: string; // 고객이 최종 승인한 시각
  selectionConfirmedByAdmin?: boolean; // 관리자가 고객 시안 선택을 확인 완료했는지 여부
  revisionPhaseActive?: boolean; // 수정 및 최종 시안 업로드 단계 활성화 여부
  createdAt: string;
  updatedAt: string;
  estimate?: ProjectEstimate; // 프로젝트 견적서 정보
  // Hydrated properties
  designItems?: DesignItem[];
  concepts?: Concept[];
  comments?: PinComment[];
  revisionRequests?: RevisionRequest[];
  selections?: Selection[];
  activityLogs?: ActivityLog[];
}

export interface SurveyAnswer {
  choices?: string[];
  text?: string;
}

/** 문항 id → 답변 */
export type SurveyAnswers = Record<string, SurveyAnswer>;

/** 고객에게 링크로 보내는 네이밍 설문지 */
export interface NamingSurvey {
  /** 공유 링크 주소이자 저장 키 (추측할 수 없는 임의 문자열) */
  token: string;
  ownerId: string;
  clientName: string;
  answers?: SurveyAnswers;
  createdAt: string;
  submittedAt?: string;
}

/** AI가 답변을 보고 지은 이름 하나 */
export interface SuggestedName {
  /** 뒤에 붙는 말을 뺀 이름. 다른 고객과 겹치는지 볼 때 쓴다 */
  core: string;
  /** 간판에 쓰일 모양 그대로의 이름 */
  name: string;
  meaning: string;
  reason: string;
}

/** 설문 하나에 딸린 AI 추천 이름. 고객이 답변을 다시 보내도 서로 덮어쓰지 않도록 설문과 따로 저장한다 */
export interface SurveyNames {
  token: string;
  ownerId: string;
  /** making: 짓는 중, ready: 완성, failed: 다시 시도 가능, off: AI 연결이나 결제가 안 됨 */
  status: 'making' | 'ready' | 'failed' | 'off';
  names: SuggestedName[];
  /** 어떤 답변으로 지었는지 알아보는 값 */
  answersHash: string;
  /** AI를 부른 시각들. 횟수 제한에 쓴다 */
  calls: string[];
  /** 지금까지 이 고객에게 제안한 이름 전부 */
  proposed: string[];
}
