import type { SurveyAnswers } from '@/types';

/**
 * 설문 답변을 종합해 '무엇을 추구하는지'와 '어떤 손님이 올 것 같은지'를 짐작한다.
 * 고른 답변마다 아래 일곱 갈래 중 하나에 점수를 주고, 점수가 높은 두 갈래를 보여준다.
 * 왜 그렇게 봤는지 알 수 있게 근거가 된 답변을 함께 돌려준다.
 */
export interface NamingInsight {
  pursuits: { text: string; because: string[] }[];
  guests: { text: string; because: string[] }[];
}

interface Value {
  pursuit: string;
  guest: string;
  feelings: string[];
  others: string[];
}

export const VALUES: Value[] = [
  {
    pursuit: '마음이 편해지는 브랜드. 멋을 내기보다 다시 찾고 싶은 곳이 되고 싶어 해요',
    guest: '낯선 곳보다 편한 곳을 찾는 분. 한 번 마음에 들면 자주 다시 와요',
    feelings: ['따뜻한', '편안한', '여유로운', '정겨운', '아늑한', '고요한', '친근한', '친절한', '아기자기한'],
    others: ['익숙한'],
  },
  {
    pursuit: '정성이 보이는 브랜드. 빨리 많이 하기보다 제대로 하고 싶어 해요',
    guest: '누가 어떻게 만들었는지 궁금해하는 분. 과정과 이야기를 듣고 골라요',
    feelings: ['정성스러운', '고소한', '섬세한', '정갈한', '맛깔스러운', '푸짐한'],
    others: ['뜻이 깊은 이름'],
  },
  {
    pursuit: '믿고 맡길 수 있는 브랜드. 잠깐의 유행보다 오래가는 신뢰를 원해요',
    guest: '실수 없이 고르고 싶은 분. 충분히 비교하고 믿음이 가면 결정해요',
    feelings: ['믿음직한', '전문적인', '단단한', '든든한', '정직한', '명쾌한', '전통 있는', '오래된 듯한'],
    others: ['오래가는 이름', '진지한', '예스러운'],
  },
  {
    pursuit: '취향이 느껴지는 브랜드. 군더더기 없이 잘 다듬어진 모습을 원해요',
    guest: '분위기와 생김새를 꼼꼼히 보는 분. 마음에 들면 사진으로 남기고 주변에 알려요',
    feelings: ['세련된', '고급스러운', '우아한', '감각적인', '담백한', '단정한'],
    others: ['글자 모양이 예쁜 이름', '담백한'],
  },
  {
    pursuit: '남들과 다른 브랜드. 무난함보다 뚜렷한 개성을 원해요',
    guest: '새로운 것을 먼저 해 보는 분. 흔한 곳보다 이야깃거리가 있는 곳을 골라요',
    feelings: ['대담한', '유쾌한', '특별한', '희소한', '자유로운', '젊은', '활기찬', '새로운', '설레는', '창의적인', '즐거운'],
    others: ['남다른 이름', '재치 있는', '화려한', '낯선'],
  },
  {
    pursuit: '꾸밈없이 깨끗한 브랜드. 있는 그대로의 좋은 상태를 보여주고 싶어 해요',
    guest: '몸과 생활을 잘 돌보고 싶은 분. 성분, 재료, 청결을 먼저 살펴요',
    feelings: ['자연스러운', '맑은', '산뜻한', '깨끗한', '신선한', '건강한'],
    others: [],
  },
  {
    pursuit: '누구나 쉽게 다가오는 브랜드. 설명 없이도 바로 통하기를 원해요',
    guest: '오래 고민하지 않고 고르는 분. 듣자마자 기억나는 곳을 먼저 떠올려요',
    feelings: ['쉬운', '빠른', '똑똑한', '간결한'],
    others: ['기억하기 쉬운 이름', '부르기 쉬운 이름'],
  },
];

const ONLINE = ['SNS', '배달앱', '예약', '온라인', '앱', '지도', '홈페이지', '누리집', '유튜브'];

export function buildNamingInsight(answers: SurveyAnswers): NamingInsight {
  const choices = (id: string) => answers[id]?.choices || [];
  const feelings = choices('feeling');
  const priority = choices('priority');
  // '한쪽·다른 쪽 중간'은 어느 쪽도 고르지 않은 것으로 본다
  const tone = choices('tone').filter((v) => !v.endsWith('중간'));
  const toneWord = (v: string) => v.replace(/^(매우|조금) /, '');

  const top = VALUES.map((v) => {
    const byFeeling = feelings.filter((x) => v.feelings.includes(x));
    const byPriority = priority.filter((x) => v.others.includes(x));
    const byTone = tone.filter((x) => v.others.includes(toneWord(x)));
    return {
      v,
      score: byFeeling.length * 2 + byPriority.length * 1.5 + byTone.length,
      because: [...byFeeling, ...byPriority, ...byTone],
    };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const guests = top.map(({ v, because }) => ({ text: v.guest, because }));
  const usage = choices('usage');
  const sign = usage.filter((x) => x.includes('간판'));
  const online = usage.filter((x) => ONLINE.some((o) => x.includes(o)));
  const abroad = usage.filter((x) => x.includes('해외') || x.includes('외국인'));
  if (sign.length && online.length) {
    guests.push({ text: '지나가다 간판을 보거나 화면에서 먼저 보고 찾아오는 분. 두 곳에서 모두 눈에 띄어야 해요', because: [...sign, ...online] });
  } else if (sign.length) {
    guests.push({ text: '지나가다 간판을 보고 들어오는 분. 멀리서도 읽히는 이름이 유리해요', because: sign });
  } else if (online.length) {
    guests.push({ text: '화면에서 이름을 먼저 보는 분. 검색해서 바로 나오는 이름이 유리해요', because: online });
  }
  if (abroad.length) {
    guests.push({ text: '한국어가 낯선 분. 외국인도 읽을 수 있는 이름이 유리해요', because: abroad });
  }

  return { pursuits: top.map(({ v, because }) => ({ text: v.pursuit, because })), guests };
}
