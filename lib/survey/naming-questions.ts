import type { SurveyAnswer, SurveyAnswers } from '@/types';

/**
 * 네이밍 설문 문항.
 * id 는 저장된 답변과 연결되므로 바꾸지 않는다. 문구·보기 설명은 바꿔도 된다.
 */
export interface SurveyOption {
  /** 저장되는 값이자 화면에 보이는 말 */
  value: string;
  /** 보기 아래에 작게 붙는 설명·예시 */
  note?: string;
}

export interface SurveyQuestion {
  id: string;
  /** 디자이너가 답변을 볼 때 쓰는 짧은 이름 */
  label: string;
  title: string;
  hint?: string;
  required?: boolean;
  options?: SurveyOption[];
  /** 고를 수 있는 개수 (기본 1) */
  max?: number;
  /** 보기 외에 직접 적는 칸, 보기가 없으면 본 답변 칸 */
  text?: { placeholder: string; label?: string };
}

export const NAMING_QUESTIONS: SurveyQuestion[] = [
  {
    id: 'target',
    label: '이름을 지을 대상',
    title: '무엇의 이름을 짓나요?',
    required: true,
    options: [
      { value: '가게·매장' },
      { value: '회사·브랜드' },
      { value: '제품' },
      { value: '서비스·앱' },
    ],
    text: { label: '여기에 없다면 직접 적어 주세요', placeholder: '예: 유튜브 채널, 행사' },
  },
  {
    id: 'about',
    label: '하는 일',
    title: '어떤 일을 하는 곳인가요?',
    hint: '처음 만난 사람에게 소개하듯 한두 문장이면 충분해요',
    required: true,
    text: { placeholder: '예: 제주에서 직접 볶은 원두로 커피를 내리는 작은 카페예요' },
  },
  {
    id: 'story',
    label: '시작한 이야기',
    title: '이 일을 시작한 이야기가 있나요?',
    hint: '사람, 장소, 추억처럼 사소한 것도 이름의 씨앗이 돼요',
    text: { placeholder: '예: 할머니 방앗간 자리를 그대로 이어받았어요' },
  },
  {
    id: 'customer',
    label: '주 고객',
    title: '주로 어떤 분들이 찾아오나요?',
    hint: '나이, 상황, 찾아오는 이유를 떠올려 주세요',
    required: true,
    text: { placeholder: '예: 주말에 조용히 쉬러 오는 30대 부부' },
  },
  {
    id: 'competitors',
    label: '비슷한 곳과 차이점',
    title: '비슷한 곳과 비교하면 무엇이 다른가요?',
    hint: '비슷한 곳의 이름을 2~3개 같이 적어 주시면 겹치지 않게 지을 수 있어요',
    text: { placeholder: '예: ○○커피, △△로스터스. 저희는 원두를 매일 아침 볶아요' },
  },
  {
    id: 'feeling',
    label: '주고 싶은 느낌',
    title: '이름을 들었을 때 어떤 느낌이면 좋을까요?',
    hint: '3개까지 고를 수 있어요',
    required: true,
    max: 3,
    options: [
      { value: '따뜻한' },
      { value: '편안한' },
      { value: '세련된' },
      { value: '고급스러운' },
      { value: '믿음직한' },
      { value: '유쾌한' },
      { value: '젊은' },
      { value: '대담한' },
      { value: '전통 있는' },
      { value: '자연스러운' },
    ],
    text: { label: '다른 느낌이 있다면 적어 주세요', placeholder: '예: 비 오는 날 같은' },
  },
  {
    id: 'style',
    label: '이름 짓는 방식',
    title: '어떤 방식의 이름이 끌리나요?',
    hint: '2개까지 고를 수 있어요',
    required: true,
    max: 2,
    options: [
      { value: '뜻이 바로 보이는 이름', note: '배달의민족, 오늘의집' },
      { value: '다른 것에 빗댄 이름', note: '애플, 아마존' },
      { value: '두 말을 합친 이름', note: '넷플릭스, 인스타그램' },
      { value: '새로 만든 이름', note: '코닥' },
      { value: '사람 이름을 딴 이름', note: '샤넬, 디즈니' },
      { value: '디자이너에게 맡길게요' },
    ],
  },
  {
    id: 'language',
    label: '언어',
    title: '어떤 언어가 좋을까요?',
    required: true,
    options: [
      { value: '한글' },
      { value: '영어' },
      { value: '한글과 영어를 섞어서' },
      { value: '다른 외국어도 괜찮아요' },
      { value: '상관없어요' },
    ],
  },
  {
    id: 'length',
    label: '길이',
    title: '이름의 길이는요?',
    hint: '한글로 읽었을 때 글자 수예요',
    required: true,
    options: [
      { value: '2~3글자', note: '짧게' },
      { value: '4~5글자', note: '보통' },
      { value: '6글자 이상', note: '길어도 좋아요. 문장 같은 이름' },
      { value: '상관없어요' },
    ],
  },
  {
    id: 'favorites',
    label: '좋아하는 이름',
    title: '평소에 좋다고 느낀 이름이 있나요?',
    hint: '업종이 달라도 괜찮아요. 왜 좋은지 함께 적어 주시면 더 좋아요',
    text: { placeholder: '예: 프릳츠. 옛날 느낌인데 한 번 들으면 안 잊혀요' },
  },
  {
    id: 'include',
    label: '넣고 싶은 말',
    title: '이름에 꼭 담고 싶은 말이나 뜻이 있나요?',
    text: { placeholder: '예: 제주, 아침, 가족 이름 한 글자' },
  },
  {
    id: 'avoid',
    label: '피하고 싶은 것',
    title: '피하고 싶은 말이나 느낌이 있나요?',
    hint: '이미 생각해 봤지만 마음에 안 든 이름도 좋아요',
    text: { placeholder: '예: 유행어, 너무 귀여운 느낌, 어려운 발음' },
  },
  {
    id: 'usage',
    label: '쓰일 곳',
    title: '이름이 어디에 쓰이나요?',
    hint: '모두 골라 주세요',
    required: true,
    max: 6,
    options: [
      { value: '간판' },
      { value: '포장·패키지' },
      { value: '명함·인쇄물' },
      { value: '인스타그램 등 SNS' },
      { value: '온라인몰·홈페이지' },
      { value: '해외 판매' },
    ],
  },
  {
    id: 'checks',
    label: '확보할 것',
    title: '이름과 함께 꼭 확보해야 하는 것이 있나요?',
    hint: '모두 골라 주세요',
    max: 3,
    options: [
      { value: '상표 등록' },
      { value: '인터넷 주소(도메인)' },
      { value: 'SNS 아이디' },
    ],
  },
  {
    id: 'etc',
    label: '일정과 남기는 말',
    title: '언제까지 필요한가요? 더 하고 싶은 말도 남겨 주세요',
    text: { placeholder: '예: 3월에 문을 열어서 1월 말까지는 정하고 싶어요' },
  },
];

export const MAX_TEXT_LENGTH = 2000;

export function isAnswered(a?: SurveyAnswer): boolean {
  return !!a && ((a.choices?.length || 0) > 0 || !!a.text?.trim());
}

/** 꼭 답해야 하는데 비어 있는 첫 문항의 순서 (없으면 -1) */
export function firstMissing(answers: SurveyAnswers): number {
  return NAMING_QUESTIONS.findIndex((q) => q.required && !isAnswered(answers[q.id]));
}

/** 고객이 보낸 값에서 문항에 맞는 것만 남긴다 (서버 저장 전) */
export function cleanAnswers(input: unknown): SurveyAnswers {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const out: SurveyAnswers = {};
  for (const q of NAMING_QUESTIONS) {
    const a = src[q.id];
    if (!a || typeof a !== 'object') continue;
    const allowed = (q.options || []).map((o) => o.value);
    const choices = Array.isArray(a.choices)
      ? allowed.filter((v) => a.choices.includes(v)).slice(0, q.max || 1)
      : [];
    const text = q.text && typeof a.text === 'string' ? a.text.trim().slice(0, MAX_TEXT_LENGTH) : '';
    if (choices.length || text) {
      out[q.id] = { ...(choices.length ? { choices } : {}), ...(text ? { text } : {}) };
    }
  }
  return out;
}

export function answerText(a?: SurveyAnswer): string {
  if (!isAnswered(a)) return '';
  return [a!.choices?.join(', '), a!.text?.trim()].filter(Boolean).join('\n');
}

/** 메모장·AI 등에 붙여 넣기 좋은 글 */
export function answersToText(clientName: string, answers: SurveyAnswers): string {
  const body = NAMING_QUESTIONS.map((q) => `■ ${q.label}\n${answerText(answers[q.id]) || '(답변 없음)'}`);
  return [`${clientName} 네이밍 설문 답변`, ...body].join('\n\n');
}

export function buildSurveyMessage(clientName: string, url: string): string {
  return [
    `안녕하세요, ${clientName}님.`,
    '이름을 짓기 전에 몇 가지를 여쭤보려고 해요.',
    '아래 링크에서 편하게 답해 주세요.',
    '',
    url,
  ].join('\n');
}
