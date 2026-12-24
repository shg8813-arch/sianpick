import type { SuggestedName, SurveyAnswers } from '@/types';
import { VALUES } from '@/lib/survey/naming-insight';
import { questionsFor } from '@/lib/survey/naming-questions';
import { BankName, COMMON_NAMES, INDUSTRY_NAMES } from '@/lib/survey/names';

/** 미리 지어 둔 이름(lib/survey/names)에서 답변에 가장 잘 맞는 것을 점수로 고른다. AI 나 외부 서비스를 부르지 않는다 */
const SHOW_COUNT = 5;
/** 이보다 적게 남으면 대시보드에 알린다 (고객 세 명쯤에게 보여줄 수 있는 양) */
const LOW_STOCK = 15;

const LANGUAGES: Record<string, string> = {
  '순우리말 느낌': '순', '한자어 느낌': '한', '영어 느낌': '영', '프랑스어 느낌': '프',
  '이탈리아어·스페인어 느낌': '이', '일본어 느낌': '일', '어느 나라 말인지 모를 느낌': '모',
};
const STYLES: Record<string, string> = {
  '뜻이 바로 보이는 이름': '뜻', '다른 것에 빗댄 이름': '빗', '두 말을 합친 이름': '합', '줄여서 만든 이름': '줄',
  '말을 거는 이름': '말', '새로 만든 이름': '새', '사람 이름을 딴 이름': '인',
};
/** naming-insight 의 일곱 갈래와 같은 순서 */
const MOODS = ['편', '정', '믿', '취', '다', '깨', '쉬'];
const KOREAN = ['순', '한'];

/** 이름의 뜻에 왼쪽 말이 있으면, 고객 답변에 오른쪽 말이 있을 때만 어울린다 */
const NEEDS: [RegExp, RegExp][] = [
  [/제주/, /제주/],
  [/바다|바닷|파도|물길|바닷길/, /바다|바닷|파도|해변|해수욕|섬|항구|포구|제주|강원|부산|통영|여수|수산|해산물|생선|회/],
  [/숲속|바로 숲|언덕/, /숲|산|나무|언덕|자연/],
  [/마당|뜰/, /마당|뜰|정원|독채|한옥|펜션|차/],
  [/원두|커피|핸드드립|에스프레소|눌은|로스팅|볶는/, /커피|원두|로스팅|에스프레소/],
  [/빵/, /빵|베이커리|디저트|구움|과자/],
  [/차 향기/, /차·|티|차를|찻/],
  [/구운 고기|구이의|화덕|화로/, /고기|구이|화덕|화로|바비큐/],
  [/국물|국이|가마솥/, /국|탕|찌개|전골|면|솥|한식/],
  [/밥/, /밥|한식|분식|일식|정식/],
  [/취해|잔을 기울/, /술|주점|와인|맥주|안주|바/],
  [/머릿결|머리카락|빗이 지나간/, /헤어|머리|두피/],
  [/살결|피부|얼굴/, /피부|화장|메이크업|스킨|얼굴/],
  [/손끝/, /네일|손|헤어|피부|눈썹/],
  [/셔츠|외투|정장/, /의류|옷|남성|여성|공용|셔츠|외투/],
  [/가죽/, /가죽|가방|신발/],
  [/반려동물/, /반려|강아지|고양이/],
  [/그릇|빚는/, /그릇|도자|주방|컵|식기/],
  [/조명|불을 켠|불빛/, /조명|가구|캔들|한식|일식|주점|저녁/],
  [/풀 냄새|담쟁이/, /식물|화분|풀|꽃|향/],
  [/밭|수확|작물|농사|농장|곡식|땅의/, /농|밭|과일|채소|쌀|사과|곡물|재배/],
  [/바삭/, /간식|과자|디저트|스낵|튀김/],
  [/치아/, /치과/],
  [/운동할 때|굳세|힘이|중심을/, /헬스|PT|운동|필라테스|재활|요가|체형/],
  [/아픔|아프/, /병원|의원|치과|재활|통증|동물|환자/],
  [/아이|꼬마|작은 등대|작은 학교/, /유아|초등|아이|어린이/],
  [/사진|영상|장면/, /사진|영상|촬영/],
  [/꽃다발|꽃과|서약과 꽃|꽃잎/, /꽃|플라워|장식|부케/],
  [/드레스|면사포/, /드레스|예복|신부|결혼|웨딩/],
  [/두 사람|두 손|서약|예식|혼례|결혼|인연|사랑|네’|청첩장|눈이 마주친|맺는|둘의/, /결혼|웨딩|신랑|신부|드레스|예복|청첩|부부|커플/],
  [/건물|기둥이 선/, /건축|인테리어|부동산|건물/],
  [/상담|조언|의견/, /상담|코칭|컨설팅|법률|세무|회계|자문/],
];

const normalize = (s: string) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');

/** 같은 이름이거나, 세 글자 이상인 이름이 통째로 들어 있으면 겹치는 것으로 본다 */
function overlaps(a: string, b: string): boolean {
  const [short, long] = [normalize(a), normalize(b)].sort((x, y) => x.length - y.length);
  return !!short && (short === long || (short.length >= 3 && long.includes(short)));
}

const PARTICLE = /(처럼|같은|이라는|라는|이라고|라고|에서|으로|이나|이요|이랑|하고|까지|부터|만|은|는|이|가|을|를|의|와|과|도|로|에|요)$/;
const COMMON_WORDS = new Set(
  '이름 느낌 단어 이미 너무 흔한 그냥 우리 저희 사람 사람들 손님 고객 가게 브랜드 정도 조금 많이 정말 같은 같이 그대로 들어간 들어가는 들리는 부담스러운 어려운 발음 발음하기 가벼운 지나치게 이런 그런 저런 있는 없는 없이 싫어요 좋아요 좋겠어요 피하고 싶어요 있어요 없어요 글자 모양 소리 생각 마음 하나 제일 가장 모두 다른 비슷한 한글 영어 외국어 한자 한자어 일본어 프랑스어 줄임말 유행어 유행 되는 하는 해요 넣고 담고 싶은 의미 부드러운'.split(' ')
);

/** 고객이 적은 글에서 뜻이 있는 낱말만 뽑는다 (두 글자부터) */
function words(...texts: (string | undefined)[]): string[] {
  const found = texts
    .join(' ')
    .split(/[^0-9A-Za-z가-힣]+/)
    .map((w) => w.replace(PARTICLE, ''))
    .filter((w) => w.length >= 2 && !COMMON_WORDS.has(w));
  return Array.from(new Set(found.map((w) => w.toLowerCase())));
}

/** 피하고 싶은 말. '빈처럼', '빈,' 같은 한 글자도 콕 집어 적었으면 넣는다 */
function avoidWords(text = ''): string[] {
  const single = text
    .split(/[,/\n·]|처럼|같은|이라는|라는/)
    .map((w) => w.replace(/['"‘’“”\s]/g, ''))
    .filter((w) => w.length === 1 && /[가-힣]/.test(w));
  return [...words(text), ...single];
}

const batchim = (ch: string) => (ch.charCodeAt(0) - 0xac00) % 28;
const initial = (ch: string) => Math.floor((ch.charCodeAt(0) - 0xac00) / 588);

/** 소리의 인상. 0(아니다)~1(그렇다) */
function soundScore(name: string, wanted: string): number {
  const chars = Array.from(name);
  const share = (test: (c: string) => boolean) => chars.filter(test).length / chars.length;
  // ㄴㄹㅁㅇㅅㅎ 첫소리와 열린 받침은 부드럽고, 된소리·거센소리와 막힌 받침은 또렷하게 들린다
  const soft = share((c) => [2, 5, 6, 9, 11, 18].includes(initial(c)) && [0, 4, 8, 16, 21].includes(batchim(c)));
  const hard = share((c) => [1, 4, 8, 10, 13, 14, 15, 16, 17].includes(initial(c)) || [1, 7, 17].includes(batchim(c)));
  if (wanted.startsWith('부드럽게')) return soft;
  if (wanted.startsWith('또렷')) return Math.min(1, hard * 2);
  if (wanted.startsWith('통통')) return Math.min(1, hard + (new Set(chars).size < chars.length ? 0.6 : 0));
  return 0;
}

/** 이름마다 조금씩 다른 값. 답변이 똑같은 두 고객이 동시에 와도 다른 이름부터 보게 한다 */
function jitter(seed: string): number {
  let h = 7;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 9973;
  return h / 9973;
}

interface Scored {
  n: BankName;
  score: number;
  reason: string;
}

function scorer(answers: SurveyAnswers, token: string) {
  const picks = (id: string) => answers[id]?.choices || [];
  const text = (id: string) => answers[id]?.text;
  const has = (id: string, v: string) => picks(id).includes(v);
  const languages = picks('language').filter((v) => LANGUAGES[v]);
  const styles = picks('style').filter((v) => STYLES[v]);
  const priority = picks('priority');
  const tone = (word: string) => {
    const hit = picks('tone').find((v) => !v.endsWith('중간') && v.replace(/^(매우|조금) /, '') === word);
    return hit ? (hit.startsWith('매우') ? 2 : 1) : 0;
  };
  const feelings = picks('feeling').map((f) => ({ f, mood: MOODS[VALUES.findIndex((v) => v.feelings.includes(f))] }));
  const length = picks('length')[0] || '';
  const sound = picks('sound')[0] || '';

  const own = questionsFor(answers).find((q) => q.id.endsWith('_signature'))?.id || '';
  const field = questionsFor(answers).find((q) => q.id.endsWith('_field'))?.id || '';
  const wants = words(text('include'));
  const story = words(text('story'), text(own), text('about'));
  const everything = [text('about'), text('story'), text(own), text(field), text('include'), text('customer'), text('competitors'), ...picks(field), text('industry')].join(' ');

  const avoidText = text('avoid') || '';
  const avoidLanguages = [
    /영어|외국어/.test(avoidText) && '영',
    /프랑스|불어|외국어/.test(avoidText) && '프',
    /이탈리아|스페인|외국어/.test(avoidText) && '이',
    /일본|외국어/.test(avoidText) && '일',
    /한자/.test(avoidText) && '한',
  ].filter(Boolean);

  return (n: BankName, fromIndustry: boolean): Scored => {
    const size = n.name.length;
    const korean = KOREAN.includes(n.language);
    const inMeaning = (w: string) => n.name.includes(w) || n.meaning.includes(w);
    let score = jitter(token + n.name) * 0.8 + (fromIndustry ? 3 : 0);

    const language = languages.find((v) => LANGUAGES[v] === n.language);
    if (language) score += 10;
    else if (languages.length) score -= 12;
    const style = styles.find((v) => n.styles.includes(STYLES[v]));
    if (style) score += 5;
    const matched = feelings.filter((x) => x.mood && n.moods.includes(x.mood)).map((x) => x.f);
    score += Math.min(2, new Set(matched).size) * 2;

    const lengthOk =
      (length === '2~3글자' && size <= 3) || (length === '4~5글자' && size >= 4 && size <= 5) || (length === '6글자 이상' && size >= 6);
    if (lengthOk) score += 5;
    else if (length && length !== '상관없어요') score -= 2;
    score += soundScore(n.name, sound) * 2;

    // 분위기의 정도
    score += tone('한글다운') * (korean ? 1 : -1) + tone('영어다운') * (n.language === '영' ? 1 : korean ? -1 : 0);
    if (n.language === '한' || n.moods.includes('믿')) score += tone('예스러운') * 0.7;
    if (!korean || n.styles.includes('줄')) score += tone('요즘다운') * 0.7;
    if (n.moods.includes('믿')) score += tone('진지한') * 0.7;
    if (n.moods.includes('다') || n.styles.includes('말')) score += tone('재치 있는') * 0.7 - tone('진지한') * 0.7;
    if (size <= 4) score += tone('담백한') * 0.5;
    if (n.moods.includes('취')) score += tone('화려한') * 0.5;
    if (n.styles.includes('뜻')) score += tone('익숙한') * 0.5;
    if (n.language === '모' || n.styles.includes('새')) score += tone('낯선') * 0.7 - tone('익숙한') * 0.5;

    // 이름의 특징
    if (has('priority', '기억하기 쉬운 이름') && (size <= 4 || n.styles.includes('말'))) score += 1.2;
    if (has('priority', '부르기 쉬운 이름') && size <= 4 && (korean || n.language === '모')) score += 1.2;
    if (has('priority', '뜻이 깊은 이름') && (n.language === '한' || n.styles.includes('빗'))) score += 1.2;
    if (has('priority', '남다른 이름') && (n.moods.includes('다') || n.styles.includes('새'))) score += 1.2;
    if (has('priority', '글자 모양이 예쁜 이름') && n.moods.includes('취')) score += 1.2;
    if (has('priority', '오래가는 이름') && (n.moods.includes('믿') || n.moods.includes('정'))) score += 1.2;

    const wanted = wants.find(inMeaning);
    const told = wanted || story.find(inMeaning);
    if (wanted) score += 5;
    else if (told) score += 2;

    // 고객의 일과 맞지 않는 뜻, 싫다고 한 말의 느낌은 뒤로 보낸다
    if (NEEDS.some(([meaning, answer]) => meaning.test(`${n.name} ${n.meaning}`) && !answer.test(everything))) score -= 25;
    if (avoidLanguages.includes(n.language)) score -= 40;
    else if (avoidLanguages.includes('영') && ['프', '이'].includes(n.language) && !language) score -= 6;
    if (/줄임말|줄인/.test(avoidText) && n.styles.includes('줄')) score -= 40;
    if (/사람 이름/.test(avoidText) && n.styles.includes('인')) score -= 40;

    const quote = (v: string) => `‘${v}’`;
    const reason = told
      ? `적어 주신 ${quote(told)}에서 떠올린 이름이에요.`
      : language && style
      ? `${quote(language)}과 ${quote(style)}을 고르셔서 추천해요.`
      : matched.length
      ? `${quote(matched[0])} 느낌을 고르셔서 추천해요.`
      : language || style
      ? `${quote((language || style)!)}을 고르셔서 추천해요.`
      : lengthOk
      ? `${quote(length)} 길이를 고르셔서 추천해요.`
      : priority[0]
      ? `${quote(priority[0])}을 바라셔서 추천해요.`
      : '고르신 답변과 두루 어울려서 추천해요.';
    return { n, score, reason };
  };
}

/** 이미 집이나 방을 뜻하는 말로 끝나는 이름에는 뒷말을 더 붙이지 않는다 */
const CLOSED = /(재|헌|당|원|정|옥|가|실|방|룸|채|야|상회|상사|공사|장|네|리|안|관)$/;

/** 간판에 쓰일 모양. 고른 글자 표기와 뒤에 붙는 말을 따른다 */
function display(n: BankName, answers: SurveyAnswers, order: number): string {
  const script = answers.script?.choices?.[0];
  if (script === '영어 알파벳으로만') return `${n.alpha} (${n.name})`;
  const suffixes = Object.entries(answers)
    .filter(([id]) => id.endsWith('_suffix'))
    .flatMap(([, a]) => a.choices || [])
    .filter((v) => v.startsWith('○○'))
    .map((v) => v.slice(2));
  const fits = suffixes.length && n.name.length <= 4 && !n.styles.includes('말') && !CLOSED.test(n.name);
  const korean = fits ? `${n.name} ${suffixes[order % suffixes.length]}` : n.name;
  return script === '한글과 영어를 나란히' ? `${korean} ${n.alpha}` : korean;
}

const poolFor = (answers: SurveyAnswers) => INDUSTRY_NAMES.get(answers.industry?.choices?.[0] || '') || [];

/**
 * 답변에 맞는 이름을 고른다.
 * @param used 다른 고객에게 이미 보여준 이름. 절대 다시 나오지 않는다
 * @param only 있으면 이 이름들 안에서만 고른다 (답변을 여러 번 고친 고객)
 */
export function pickNames(answers: SurveyAnswers, token: string, used: string[], only?: string[]): SuggestedName[] {
  const score = scorer(answers, token);
  const mentioned = normalize(['competitors', 'favorites', 'avoid'].map((id) => answers[id]?.text || '').join(' '));
  const avoid = avoidWords(answers.avoid?.text);
  const blocked = (n: BankName) =>
    mentioned.includes(normalize(n.name)) ||
    mentioned.includes(normalize(n.alpha)) ||
    avoid.some((w) => n.name.includes(w) || (w.length >= 2 && n.alpha.toLowerCase().includes(w))) ||
    used.some((u) => overlaps(u, n.name)) ||
    (only && !only.includes(n.name));

  const rest = [
    ...poolFor(answers).filter((n) => !blocked(n)).map((n) => score(n, true)),
    ...COMMON_NAMES.filter((n) => !blocked(n)).map((n) => score(n, false)),
  ];
  const picked: Scored[] = [];
  while (picked.length < SHOW_COUNT) {
    // 비슷한 이름만 나란히 나오지 않게, 이미 고른 것과 닮을수록 점수를 깎는다
    const value = (x: Scored) =>
      x.score -
      picked.reduce(
        (sum, p) =>
          sum + (p.n.language === x.n.language ? 1.6 : 0) + (p.n.styles[0] === x.n.styles[0] ? 1 : 0) + (p.n.name.slice(-1) === x.n.name.slice(-1) ? 2 : 0),
        0
      );
    const next = rest
      .filter((x) => !picked.some((p) => overlaps(p.n.name, x.n.name)))
      .reduce<Scored | null>((best, x) => (!best || value(x) > value(best) ? x : best), null);
    if (!next) break;
    picked.push(next);
  }
  return picked.map(({ n, reason }, i) => ({ core: n.name, name: display(n, answers, i), meaning: `${n.meaning}.`, reason }));
}

/** 아직 아무에게도 보여주지 않은 이름이 얼마 남지 않은 업종 */
export function lowStock(used: string[]): { label: string; left: number }[] {
  const left = (names: BankName[]) => names.filter((n) => !used.some((u) => overlaps(u, n.name))).length;
  return [
    ...Array.from(INDUSTRY_NAMES, ([label, names]) => ({ label, left: left(names) })),
    { label: '모든 업종 공통', left: left(COMMON_NAMES) },
  ].filter((x) => x.left < LOW_STOCK);
}
