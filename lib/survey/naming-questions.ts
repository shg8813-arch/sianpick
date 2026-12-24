import type { SurveyAnswer, SurveyAnswers } from '@/types';
import { GENERAL_PACK, INDUSTRIES, IndustryPack } from './naming-industries';

/**
 * 네이밍 설문 문항. 업종마다 달라지는 내용은 naming-industries.ts 에 있다.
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
  text?: { placeholder?: string; label?: string };
  /** 양쪽 말 사이에서 위치를 고르는 줄 [왼쪽, 오른쪽] */
  scales?: [string, string][];
  /** 쓰기 전에 참고하는 예시 답변 */
  examples?: string[];
}

const opts = (values: string[]): SurveyOption[] => values.map((value) => ({ value }));

/** 한 줄에서 고를 수 있는 다섯 위치. 저장되는 값이자 답변 보기에 나오는 말 */
export const scaleValues = ([left, right]: [string, string]): string[] => [
  `매우 ${left}`,
  `조금 ${left}`,
  `${left}·${right} 중간`,
  `조금 ${right}`,
  `매우 ${right}`,
];

const TONE: SurveyQuestion = {
  id: 'tone',
  label: '분위기의 정도',
  title: '이름의 분위기는 어느 쪽에 가까운가요?',
  hint: '고르기 어려운 줄은 비워도 괜찮아요',
  required: true,
  scales: [
    ['한글다운', '영어다운'],
    ['예스러운', '요즘다운'],
    ['진지한', '재치 있는'],
    ['담백한', '화려한'],
    ['익숙한', '낯선'],
  ],
};

const PRIORITY: SurveyQuestion = {
  id: 'priority',
  label: '이름의 특징',
  title: '이름에서 가장 중요한 특징은 무엇인가요?',
  hint: '2개까지 고를 수 있어요',
  required: true,
  max: 2,
  options: [
    { value: '기억하기 쉬운 이름', note: '한 번 들으면 떠올라요' },
    { value: '부르기 쉬운 이름', note: '전화로 말해도 바로 알아들어요' },
    { value: '뜻이 깊은 이름', note: '풀어서 들려줄 이야기가 있어요' },
    { value: '남다른 이름', note: '비슷한 이름을 찾기 어려워요' },
    { value: '글자 모양이 예쁜 이름', note: '간판이나 로고로 썼을 때 멋져요' },
    { value: '오래가는 이름', note: '시간이 지나도 촌스럽지 않아요' },
  ],
};

const SOUND: SurveyQuestion = {
  id: 'sound',
  label: '소리의 인상',
  title: '소리 내어 불렀을 때 어떻게 들리면 좋을까요?',
  required: true,
  options: [
    { value: '부드럽게 흐르는 소리', note: '라네즈, 이니스프리' },
    { value: '또렷하고 힘 있는 소리', note: '코닥, 테슬라' },
    { value: '통통 튀는 소리', note: '뽀로로, 토스' },
    { value: '상관없어요' },
  ],
};

const LANGUAGE: SurveyQuestion = {
  id: 'language',
  label: '말의 느낌',
  title: '어느 나라 말 같은 이름이 좋을까요?',
  hint: '2개까지 고를 수 있어요. 실제 뜻보다 들리는 느낌으로 골라 주세요',
  required: true,
  max: 2,
  options: [
    { value: '순우리말 느낌', note: '빙그레, 풀무원' },
    { value: '한자어 느낌', note: '설화수, 신세계' },
    { value: '영어 느낌', note: '애플, 올리브영' },
    { value: '프랑스어 느낌', note: '뚜레쥬르, 라네즈' },
    { value: '이탈리아어·스페인어 느낌', note: '까사미아' },
    { value: '일본어 느낌', note: '하루, 모리처럼 짧고 둥근 소리' },
    { value: '어느 나라 말인지 모를 느낌', note: '코닥, 하겐다즈' },
    { value: '상관없어요' },
  ],
};

const SCRIPT: SurveyQuestion = {
  id: 'script',
  label: '글자 표기',
  title: '간판이나 로고에는 어떤 글자로 쓰고 싶나요?',
  required: true,
  options: [
    { value: '한글로만', note: '오늘의집' },
    { value: '영어 알파벳으로만', note: 'Apple' },
    { value: '한글과 영어를 나란히', note: '설화수 Sulwhasoo' },
    { value: '상관없어요' },
  ],
};

const LENGTH: SurveyQuestion = {
  id: 'length',
  label: '길이',
  title: '이름의 길이는 어느 정도가 좋을까요?',
  hint: '한글로 읽었을 때 글자 수예요',
  required: true,
  options: [
    { value: '2~3글자', note: '토스, 무신사' },
    { value: '4~5글자', note: '오늘의집, 뚜레쥬르' },
    { value: '6글자 이상', note: '우아한형제들, 아름다운가게' },
    { value: '상관없어요' },
  ],
};

const TARGET: SurveyQuestion = {
  id: 'target',
  label: '이름을 지을 대상',
  title: '무엇의 이름을 짓나요?',
  required: true,
  options: opts(['가게·매장', '회사·브랜드', '제품', '서비스·앱']),
  text: { label: '여기에 없다면 직접 적어 주세요', placeholder: '예: 유튜브 채널' },
};

const INDUSTRY: SurveyQuestion = {
  id: 'industry',
  label: '업종',
  title: '어떤 업종인가요?',
  hint: '고른 업종에 맞는 질문과 예시 답변을 보여드려요',
  required: true,
  options: INDUSTRIES.map((p) => ({ value: p.name, note: p.note })),
  text: { label: '여기에 없다면 직접 적어 주세요', placeholder: '예: 자전거 수리' },
};

function build(p: IndustryPack): SurveyQuestion[] {
  return [
    TARGET,
    INDUSTRY,
    {
      id: 'about',
      label: '하는 일',
      title: p.aboutTitle,
      hint: '처음 만난 사람에게 소개하듯 한두 문장이면 충분해요',
      required: true,
      text: {},
      examples: p.about,
    },
    {
      id: `${p.key}_field`,
      label: p.field.label,
      title: p.field.title,
      hint: '2개까지 고를 수 있어요',
      required: true,
      max: 2,
      options: opts(p.field.options),
      text: { label: '여기에 없다면 직접 적어 주세요' },
    },
    {
      id: `${p.key}_signature`,
      label: p.signature.label,
      title: p.signature.title,
      hint: p.signature.hint,
      text: {},
      examples: p.signature.examples,
    },
    {
      id: 'story',
      label: '시작한 이야기',
      title: '이 일을 시작한 이야기가 있나요?',
      hint: '사람, 장소, 추억처럼 사소한 것도 이름의 씨앗이 돼요',
      text: {},
      examples: p.story,
    },
    {
      id: 'customer',
      label: '주 고객',
      title: p.customerTitle,
      hint: '나이, 상황, 이유를 떠올려 주세요',
      required: true,
      text: {},
      examples: p.customer,
    },
    {
      id: 'competitors',
      label: '비슷한 곳과 차이점',
      title: '비슷한 곳과 비교하면 무엇이 다른가요?',
      hint: '비슷한 곳의 이름도 적어 주시면 겹치지 않게 지을 수 있어요',
      text: {},
      examples: p.competitors,
    },
    {
      id: 'feeling',
      label: '주고 싶은 느낌',
      title: '이름을 들었을 때 어떤 느낌이면 좋을까요?',
      hint: '3개까지 고를 수 있어요',
      required: true,
      max: 3,
      options: opts(p.feelings),
      text: { label: '다른 느낌이 있다면 적어 주세요' },
    },
    TONE,
    LANGUAGE,
    SCRIPT,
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
        { value: '줄여서 만든 이름', note: '당근, 무신사' },
        { value: '말을 거는 이름', note: '여기어때, 요기요' },
        { value: '새로 만든 이름', note: '코닥' },
        { value: '사람 이름을 딴 이름', note: '샤넬, 디즈니' },
        { value: '디자이너에게 맡길게요' },
      ],
    },
    {
      id: `${p.key}_suffix`,
      label: '뒤에 붙는 말',
      title: '이름 뒤에 이런 말이 붙으면 어떨까요?',
      hint: '마음에 드는 것을 모두 골라 주세요',
      required: true,
      max: p.suffixes.length + 1,
      options: opts([...p.suffixes.map((x) => `○○${x}`), '붙이지 않는 게 좋아요']),
      text: { label: '다른 말이 있다면 적어 주세요' },
    },
    LENGTH,
    SOUND,
    PRIORITY,
    {
      id: 'favorites',
      label: '좋아하는 이름',
      title: '평소에 좋다고 느낀 이름이 있나요?',
      hint: '업종이 달라도 괜찮아요. 왜 좋은지도 함께 적어 주세요',
      text: {},
      examples: ['오늘의집이요. 듣자마자 무엇을 하는 곳인지 알겠어요', '애플이요. 짧고 한 번 들으면 안 잊혀요'],
    },
    {
      id: 'include',
      label: '넣고 싶은 말',
      title: '이름에 꼭 담고 싶은 말이나 뜻이 있나요?',
      text: {},
      examples: p.include,
    },
    {
      id: 'avoid',
      label: '피하고 싶은 것',
      title: '피하고 싶은 말이나 느낌이 있나요?',
      hint: '이미 생각해 봤지만 마음에 안 든 이름도 좋아요',
      text: {},
      examples: p.avoid,
    },
    {
      id: 'usage',
      label: '쓰일 곳',
      title: '이름이 어디에 쓰이나요?',
      hint: '모두 골라 주세요',
      required: true,
      max: p.usage.length,
      options: opts(p.usage),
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
      text: {},
      examples: ['3월에 문을 열어서 1월 말까지는 정하고 싶어요', '급하지 않아요. 여러 후보를 보고 천천히 고르고 싶어요'],
    },
  ];
}

const GENERAL_QUESTIONS = build(GENERAL_PACK);
const BY_INDUSTRY = new Map(INDUSTRIES.map((p) => [p.name, build(p)]));

/** 고른 업종에 맞는 질문지. 업종을 고르기 전이거나 직접 적었으면 공통 질문지 (질문 수는 항상 같다) */
export function questionsFor(answers: SurveyAnswers): SurveyQuestion[] {
  return BY_INDUSTRY.get(answers[INDUSTRY.id]?.choices?.[0] || '') || GENERAL_QUESTIONS;
}

export const QUESTION_COUNT = GENERAL_QUESTIONS.length;

export const MAX_TEXT_LENGTH = 2000;

export function isAnswered(a?: SurveyAnswer): boolean {
  return !!a && ((a.choices?.length || 0) > 0 || !!a.text?.trim());
}

/** 꼭 답해야 하는데 비어 있는 첫 문항의 순서 (없으면 -1) */
export function firstMissing(answers: SurveyAnswers): number {
  return questionsFor(answers).findIndex((q) => q.required && !isAnswered(answers[q.id]));
}

/** 고객이 보낸 값에서 문항에 맞는 것만 남긴다 (서버 저장 전) */
export function cleanAnswers(input: unknown): SurveyAnswers {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const out: SurveyAnswers = {};
  // 업종을 먼저 읽어야 어떤 질문지로 답했는지 알 수 있다
  const industry = src[INDUSTRY.id]?.choices;
  const questions = questionsFor(Array.isArray(industry) ? { [INDUSTRY.id]: { choices: industry } } : {});
  for (const q of questions) {
    const a = src[q.id];
    if (!a || typeof a !== 'object') continue;
    const allowed = (q.options || []).map((o) => o.value);
    const choices = !Array.isArray(a.choices)
      ? []
      : q.scales
      ? q.scales.flatMap((pair) => scaleValues(pair).filter((v) => a.choices.includes(v)).slice(0, 1))
      : allowed.filter((v) => a.choices.includes(v)).slice(0, q.max || 1);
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
  const body = questionsFor(answers).map((q) => `■ ${q.label}\n${answerText(answers[q.id]) || '(답변 없음)'}`);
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
