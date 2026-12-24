import { INDUSTRIES } from '../naming-industries';
import { COMMON } from './common';
import { BEAUTY, CAFE, FASHION, FOOD, LIVING, PRODUCT } from './shops';
import { EDU, HEALTH, IT, PRO, STAY, WEDDING } from './services';

/**
 * 미리 지어 둔 추천 이름 모음.
 * 한 줄에 하나씩 `이름/알파벳 표기|말의 느낌+짓는 방식|분위기|뜻` 으로 적는다. 이름을 늘릴 때는 줄만 더하면 된다.
 * - 말의 느낌(첫 글자): 순우리말, 한자어, 영어, 프랑스어, 이탈리아어·스페인어, 일본어, 모(어느 나라 말인지 모를)
 * - 짓는 방식: 뜻이 보이는, 빗댄, 합친, 줄인, 말을 거는, 새로 만든, 사람 이름을 딴 (인)
 * - 분위기: 정성, 편안함, 깨끗함, 취향, 다른 개성, 쉬움, 믿음
 */
export interface BankName {
  name: string;
  alpha: string;
  language: string;
  styles: string[];
  moods: string[];
  meaning: string;
}

const parse = (block: string): BankName[] =>
  block
    .trim()
    .split('\n')
    .map((line) => {
      const [names, kind, moods, meaning] = line.split('|');
      const [name, alpha] = names.split('/');
      return { name, alpha, language: kind[0], styles: Array.from(kind.slice(1)), moods: Array.from(moods), meaning };
    });

const BY_KEY: Record<string, string> = {
  cafe: CAFE, food: FOOD, beauty: BEAUTY, fashion: FASHION, living: LIVING, product: PRODUCT,
  stay: STAY, health: HEALTH, edu: EDU, wedding: WEDDING, it: IT, pro: PRO,
};

export const COMMON_NAMES = parse(COMMON);
/** 업종 이름(설문에서 고르는 값) → 그 업종의 이름들 */
export const INDUSTRY_NAMES = new Map(INDUSTRIES.map((p) => [p.name, parse(BY_KEY[p.key])]));
