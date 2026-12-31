/**
 * 캐릭터 능력 1호: 힌트. 캐릭터가 힌트형이면 스테이지에서 3회까지 다음 글자를 보여준다.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { loadOptions, saveOptions } from '../../src/state/optionsStorage.js';
import { StageScreen } from '../../src/ui/StageScreen.js';
import { setCharacter, resetCharacterSelector } from '../../src/character/CharacterSelector.js';
import { gameReducer, initialState } from '../../src/state/gameReducer.js';
import type { Enemy, StageConfig } from '../../src/types.js';

const enemy: Enemy = {
  id: 'e1',
  target: { text: 'hello', acceptedInputs: ['hello'], level: 1 },
  hp: 5,
  maxHp: 5,
  spawnTime: 0,
};

const stage = {
  id: 'en_1_1',
  language: 'en',
  name: 'Test',
  description: '',
  wordCount: 5,
  missions: [],
} as unknown as StageConfig;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  resetCharacterSelector();
});

describe('hint ability', () => {
  it('shows a hint button for a hint-type character and reveals the next letter', () => {
    setCharacter('en-emily');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });

    const button = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('힌트')
    );
    expect(button, 'hint button').toBeTruthy();
    expect(container.querySelector('[data-testid="ability-hint"]')).toBeNull();

    act(() => {
      button!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const hint = container.querySelector('[data-testid="ability-hint"]');
    expect(hint?.textContent).toContain('h');
    expect(button!.textContent).toContain('2');
  });

  it('disables the button after the uses run out', () => {
    setCharacter('en-emily');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });
    const button = () =>
      [...container.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('힌트')) as
        | HTMLButtonElement
        | undefined;
    for (let i = 0; i < 3; i += 1) {
      act(() => {
        button()!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    }
    expect(button()!.disabled).toBe(true);
  });

  it('opens with the saved sound setting, not the audio manager default', () => {
    const before = loadOptions();
    saveOptions({ ...before, sound: true });
    setCharacter('en-emily');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });
    const soundBtn = [...container.querySelectorAll('button')].find((b) =>
      (b.getAttribute('aria-label') ?? '').includes('sound effects')
    );
    // sound=true로 저장돼 있으면 "음소거하기" 버튼이 보인다(현재 켜짐).
    expect(soundBtn?.getAttribute('aria-label')).toBe('Mute sound effects');
    saveOptions({ ...before, sound: false });
  });

  it('clears the hint as soon as typing continues', () => {
    setCharacter('en-emily');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });
    const button = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('힌트')
    );
    act(() => {
      button!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.querySelector('[data-testid="ability-hint"]')).not.toBeNull();

    act(() => {
      root.render(
        <StageScreen
          canvasRef={{ current: null }}
          state={{ ...state, buffer: 'h' }}
          stage={stage}
          languageLabel="EN"
        />
      );
    });
    expect(container.querySelector('[data-testid="ability-hint"]')).toBeNull();
  });

  it('shows no ability button at all for characters whose ability is not implemented yet', () => {
    // 부활형(올리버)은 아직 구현 전이다. 예전에는 ABILITY_USES.revive = 1 때문에
    // "💡 부활 1" 버튼이 떴고, 누르면 힌트 로직이 돌아갔다.
    setCharacter('en-oliver');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });
    const abilityButtons = [...container.querySelectorAll('button')].filter((b) =>
      /힌트|부활|콤보/.test(b.textContent ?? '')
    );
    expect(abilityButtons).toHaveLength(0);
  });

  it('uses the language-aware expected character (Korean jamo, not the whole syllable)', () => {
    // 한국어는 자모 단위로 입력한다. 완성형 음절을 보여주면 다음 자모를 놓친다.
    setCharacter('kr-hana');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen
          canvasRef={{ current: null }}
          state={state}
          stage={stage}
          languageLabel="KR"
          getExpectedChar={() => 'ㅇ'}
        />
      );
    });
    const button = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('힌트')
    );
    expect(button, 'hint button').toBeTruthy();
    act(() => {
      button!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.querySelector('[data-testid="ability-hint"]')?.textContent).toContain('ㅇ');
  });

  it('drops a stale hint when the word changes', () => {
    setCharacter('en-emily');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });
    const button = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('힌트')
    );
    act(() => {
      button!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.querySelector('[data-testid="ability-hint"]')).not.toBeNull();

    const nextWord = { ...enemy, id: 'e2', target: { ...enemy.target, text: 'world', acceptedInputs: ['world'] } };
    const nextState = { ...state, currentEnemy: nextWord, buffer: '' };
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={nextState} stage={stage} languageLabel="EN" />
      );
    });
    expect(container.querySelector('[data-testid="ability-hint"]')).toBeNull();
    // 사용 횟수는 스테이지 단위다. 단어가 바뀌어도 다시 채워지지 않는다.
    const after = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('힌트')
    );
    expect(after!.textContent).toContain('2');
  });
});
