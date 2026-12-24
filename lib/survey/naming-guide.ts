import type { SurveyAnswers } from '@/types';

/**
 * 설문 답변으로 '이름이 어떤 방향으로 나올지'를 풀어 주는 안내.
 * 정해진 규칙으로만 만들며 이름 후보를 지어내지 않는다. 예시는 이미 쓰이는 실제 이름이다.
 * 저장하지 않고 답변에서 그때그때 만들기 때문에 고객과 디자이너가 늘 같은 내용을 본다.
 */
export interface NamingGuide {
  direction: { label: string; lines: string[] }[];
  examples: { name: string; why: string }[];
  /** 답변끼리 부딪치거나 미리 알면 좋은 점 */
  notes: string[];
}

const LANGUAGE_TEXT: Record<string, string> = {
  '순우리말 느낌': '우리말의 뜻과 소리를 살려 친근하게 들려요',
  '한자어 느낌': '짧은 글자에 뜻을 담아 무게감 있게 들려요',
  '영어 느낌': '영어 단어나 영어처럼 들리는 말에서 출발해요',
  '프랑스어 느낌': '끝소리가 부드럽게 이어지는 말에서 출발해요',
  '이탈리아어·스페인어 느낌': '모음이 또렷해서 밝고 리듬감 있게 들려요',
  '일본어 느낌': '짧고 둥근 소리가 이어져 단정하게 들려요',
  '어느 나라 말인지 모를 느낌': '뜻보다 소리가 먼저 남는 이름이에요',
};

const STYLE_TEXT: Record<string, string> = {
  '뜻이 바로 보이는 이름': '듣자마자 무엇을 하는 곳인지 짐작할 수 있어요',
  '다른 것에 빗댄 이름': '업종과 상관없는 말을 빌려 와 이미지를 만들어요',
  '두 말을 합친 이름': '중요한 말 두 개를 이어 새 단어로 만들어요',
  '줄여서 만든 이름': '긴 말이나 문장에서 글자를 따와 짧게 만들어요',
  '말을 거는 이름': '평소에 쓰는 말투를 이름으로 써요',
  '새로 만든 이름': '세상에 없던 단어를 소리부터 만들어요',
  '사람 이름을 딴 이름': '실제 사람이나 이야기 속 인물의 이름을 빌려요',
};

interface RealName {
  name: string;
  language: string;
  styles: string[];
  why: string;
}

const REAL_NAMES: RealName[] = [
  { name: '빙그레', language: '순우리말 느낌', styles: ['다른 것에 빗댄 이름'], why: '소리 없이 웃는 모습을 나타내는 우리말이에요' },
  { name: '오늘의집', language: '순우리말 느낌', styles: ['뜻이 바로 보이는 이름'], why: '집을 다루는 곳이라는 것이 바로 보여요' },
  { name: '아름다운가게', language: '순우리말 느낌', styles: ['뜻이 바로 보이는 이름'], why: '쉬운 우리말로 어떤 가게인지 말해요' },
  { name: '여기어때', language: '순우리말 느낌', styles: ['말을 거는 이름'], why: '갈 곳을 고를 때 하는 말을 그대로 썼어요' },
  { name: '요기요', language: '순우리말 느낌', styles: ['말을 거는 이름'], why: '가게에서 사람을 부르는 말처럼 들려요' },
  { name: '당근', language: '순우리말 느낌', styles: ['줄여서 만든 이름'], why: '‘당신 근처’에서 한 글자씩 따왔어요' },
  { name: '설화수', language: '한자어 느낌', styles: ['다른 것에 빗댄 이름'], why: '눈과 꽃을 뜻하는 한자를 담았어요' },
  { name: '신세계', language: '한자어 느낌', styles: ['다른 것에 빗댄 이름'], why: '새로운 세계라는 뜻을 담았어요' },
  { name: '배달의민족', language: '한자어 느낌', styles: ['뜻이 바로 보이는 이름'], why: '익숙한 표현으로 배달을 바로 떠올리게 해요' },
  { name: '무신사', language: '한자어 느낌', styles: ['줄여서 만든 이름'], why: '‘무진장 신발 사진이 많은 곳’을 줄였어요' },
  { name: '애플', language: '영어 느낌', styles: ['다른 것에 빗댄 이름'], why: '과일 이름을 전혀 다른 업종에 붙였어요' },
  { name: '토스', language: '영어 느낌', styles: ['다른 것에 빗댄 이름'], why: '가볍게 던진다는 뜻의 영어예요' },
  { name: '넷플릭스', language: '영어 느낌', styles: ['두 말을 합친 이름'], why: '인터넷과 영화를 뜻하는 영어를 합쳤어요' },
  { name: '올리브영', language: '영어 느낌', styles: ['두 말을 합친 이름'], why: '짧은 영어 단어 두 개를 이어 붙였어요' },
  { name: '페이스북', language: '영어 느낌', styles: ['뜻이 바로 보이는 이름', '두 말을 합친 이름'], why: '얼굴과 책이라는 쉬운 단어로 이루어졌어요' },
  { name: '테슬라', language: '영어 느낌', styles: ['사람 이름을 딴 이름'], why: '과학자 니콜라 테슬라의 이름을 빌렸어요' },
  { name: '스타벅스', language: '영어 느낌', styles: ['사람 이름을 딴 이름'], why: '소설 『모비 딕』에 나오는 인물에서 따왔어요' },
  { name: '뚜레쥬르', language: '프랑스어 느낌', styles: ['다른 것에 빗댄 이름'], why: '‘매일’을 뜻하는 프랑스어예요' },
  { name: '라네즈', language: '프랑스어 느낌', styles: ['다른 것에 빗댄 이름'], why: '‘눈’을 뜻하는 프랑스어에서 왔어요' },
  { name: '파리바게뜨', language: '프랑스어 느낌', styles: ['뜻이 바로 보이는 이름', '두 말을 합친 이름'], why: '도시와 빵 이름으로 빵집임을 알려요' },
  { name: '샤넬', language: '프랑스어 느낌', styles: ['사람 이름을 딴 이름'], why: '창업자의 성을 그대로 썼어요' },
  { name: '까사미아', language: '이탈리아어·스페인어 느낌', styles: ['뜻이 바로 보이는 이름'], why: '‘나의 집’을 뜻하는 이탈리아어예요' },
  { name: '페라리', language: '이탈리아어·스페인어 느낌', styles: ['사람 이름을 딴 이름'], why: '창업자의 성을 그대로 썼어요' },
  { name: '미즈노', language: '일본어 느낌', styles: ['사람 이름을 딴 이름'], why: '창업자의 성을 그대로 썼어요' },
  { name: '코닥', language: '어느 나라 말인지 모를 느낌', styles: ['새로 만든 이름'], why: '뜻 없이 강한 소리로 만든 단어예요' },
  { name: '하겐다즈', language: '어느 나라 말인지 모를 느낌', styles: ['새로 만든 이름'], why: '북유럽 말처럼 들리게 지어낸 단어예요' },
  { name: '레고', language: '어느 나라 말인지 모를 느낌', styles: ['줄여서 만든 이름'], why: '‘잘 놀다’라는 덴마크어를 줄였어요' },
  { name: '이케아', language: '어느 나라 말인지 모를 느낌', styles: ['줄여서 만든 이름'], why: '창업자 이름과 고향의 첫 글자를 모았어요' },
];

const lengthOf = (name: string) => (name.length <= 3 ? '2~3글자' : name.length <= 5 ? '4~5글자' : '6글자 이상');

function pickExamples(languages: string[], styles: string[], length?: string) {
  return REAL_NAMES.map((n) => {
    const lang = languages.includes(n.language);
    const style = n.styles.some((s) => styles.includes(s));
    return { n, base: (lang ? 3 : 0) + (style ? 3 : 0), len: length === lengthOf(n.name) ? 1 : 0 };
  })
    .filter((x) => x.base > 0)
    .sort((a, b) => b.base + b.len - (a.base + a.len))
    .slice(0, 4)
    .map(({ n }) => ({ name: n.name, why: n.why }));
}

export function buildNamingGuide(answers: SurveyAnswers): NamingGuide {
  const choices = (id: string) => answers[id]?.choices || [];
  const text = (id: string) => answers[id]?.text?.trim() || '';
  // 업종 전용 문항은 id 앞부분이 업종마다 다르다
  const suffixId = Object.keys(answers).find((id) => id.endsWith('_suffix')) || '';

  const languages = choices('language');
  const styles = choices('style');
  const length = choices('length')[0];
  const script = choices('script')[0];
  const sound = choices('sound')[0];
  const priority = choices('priority');
  const tone = choices('tone');
  const checks = choices('checks');
  const suffixes = choices(suffixId).filter((v) => v.startsWith('○○'));
  const abroad = choices('usage').some((v) => v.includes('해외') || v.includes('외국인'));
  const known = (v?: string) => !!v && v !== '상관없어요';

  const direction: NamingGuide['direction'] = [];
  const add = (label: string, lines: string[]) => {
    const filled = lines.filter(Boolean);
    if (filled.length) direction.push({ label, lines: filled });
  };

  add('분위기', [[...choices('feeling'), text('feeling')].filter(Boolean).join(', '), tone.join(', ')]);
  add('말의 느낌', [
    ...languages.filter((v) => LANGUAGE_TEXT[v]).map((v) => `${v}. ${LANGUAGE_TEXT[v]}`),
    known(sound) ? sound : '',
  ]);
  add('짓는 방식', styles.filter((v) => STYLE_TEXT[v]).map((v) => `${v}. ${STYLE_TEXT[v]}`));
  add('이름의 모양', [
    [length, script].filter(known).join(', '),
    [...suffixes, text(suffixId)].filter(Boolean).join(', '),
  ]);
  add('먼저 볼 점', [priority.join(', ')]);
  add('담고 싶은 것', [text('include')]);
  add('피할 것', [text('avoid')]);

  const has = (list: string[], ...values: string[]) => values.some((v) => list.includes(v));
  const korean = has(languages, '순우리말 느낌', '한자어 느낌');
  const foreign = languages.some((v) => LANGUAGE_TEXT[v]) && !korean;
  const notes: string[] = [];

  if (korean && script === '영어 알파벳으로만') {
    notes.push('우리말 느낌과 영어 표기를 함께 고르셨어요. 알파벳으로 적었을 때도 읽기 쉬운 소리인지 같이 볼게요.');
  }
  if (foreign && has(tone, '매우 한글다운', '조금 한글다운')) {
    notes.push('외국어 느낌과 한글다운 분위기를 함께 고르셨어요. 둘 중 어느 쪽이 더 중요한지 상담 때 여쭤볼 수 있어요.');
  }
  if (languages.includes('영어 느낌') && script === '한글로만') {
    notes.push('영어 느낌의 이름을 한글로만 적으면 뜻이 바로 안 떠오를 수 있어요. 한글 모양까지 함께 살펴볼게요.');
  }
  if (styles.includes('뜻이 바로 보이는 이름') && has(checks, '상표 등록')) {
    notes.push('하는 일을 그대로 설명하는 이름은 알아듣기 쉽지만 상표로 등록하기 어려울 수 있어요.');
  }
  if (styles.includes('뜻이 바로 보이는 이름') && priority.includes('남다른 이름')) {
    notes.push('뜻이 바로 보일수록 비슷한 이름도 많아져요. 쉬움과 남다름 사이에서 균형을 찾게 돼요.');
  }
  if (styles.includes('새로 만든 이름') && priority.includes('뜻이 깊은 이름')) {
    notes.push('새로 만든 단어는 처음에는 뜻이 보이지 않아요. 이름에 담긴 이야기를 따로 들려주는 방식이 어울려요.');
  }
  if (length === '2~3글자' && has(checks, '인터넷 주소(도메인)', 'SNS 아이디')) {
    notes.push('짧은 이름은 인터넷 주소나 SNS 아이디를 이미 쓰는 경우가 많아요. 뒤에 다른 말을 붙인 주소도 생각해 두면 좋아요.');
  }
  if (length === '2~3글자' && suffixes.length > 0) {
    notes.push('뒤에 말이 붙으면 전체 이름은 더 길어져요. 고르신 글자 수는 앞부분 기준으로 볼게요.');
  }
  if (abroad && (korean || script === '한글로만')) {
    notes.push('외국인도 만날 이름이라면 우리말 소리를 외국인이 발음할 수 있는지도 중요해요.');
  }

  return { direction, examples: pickExamples(languages, styles, length), notes: notes.slice(0, 3) };
}
