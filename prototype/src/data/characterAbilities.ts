/**
 * 캐릭터 능력 — 캐릭터 선택이 플레이 방식의 차이를 만들기 위한 첫 조각.
 *
 * 지금 구현된 것은 힌트형 하나다. 부활형·콤보형은 같은 표에 자리만 잡아 두고
 * 다음 사이클에서 붙인다(문서: Notion '캐릭터 능력 설계').
 */

export type CharacterAbility = 'hint' | 'revive' | 'combo';

export const ABILITY_LABEL: Record<CharacterAbility, { ko: string; en: string }> = {
  hint: { ko: '힌트', en: 'Hint' },
  revive: { ko: '부활', en: 'Revive' },
  combo: { ko: '콤보', en: 'Combo' },
};

/** 스테이지당 사용 횟수 */
export const ABILITY_USES: Record<CharacterAbility, number> = {
  hint: 3,
  revive: 1,
  combo: 0,
};

/** 언어별 첫 캐릭터는 힌트, 둘째는 부활, 셋째는 콤보 */
const ABILITIES: Record<string, CharacterAbility> = {
  'en-emily': 'hint',
  'en-oliver': 'revive',
  'en-sophia': 'combo',
  'jp-sakura': 'hint',
  'jp-yuki': 'revive',
  'jp-kaito': 'combo',
  'es-isabella': 'hint',
  'es-carlos': 'revive',
  'es-luna': 'combo',
  'kr-hana': 'hint',
  'kr-minho': 'revive',
  'kr-jiwoo': 'combo',
};

export function abilityForCharacter(characterId: string | null | undefined): CharacterAbility {
  if (!characterId) return 'hint';
  return ABILITIES[characterId] ?? 'hint';
}

/**
 * 지금 입력해야 할 다음 글자. 로마자로 입력하는 언어(일본어)는 로마자를 쓴다.
 */
export function nextCharFor(
  target: { text: string; acceptedInputs?: string[] } | null | undefined,
  buffer: string
): string {
  if (!target) return '';
  const source = target.acceptedInputs?.[0] || target.text;
  return source[buffer.length] ?? '';
}
