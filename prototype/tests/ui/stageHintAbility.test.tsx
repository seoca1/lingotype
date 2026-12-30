/**
 * 캐릭터 능력 1호: 힌트. 캐릭터가 힌트형이면 스테이지에서 3회까지 다음 글자를 보여준다.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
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

  it('hides the hint button for characters without the hint ability', () => {
    setCharacter('en-oliver');
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });
    act(() => {
      root.render(
        <StageScreen canvasRef={{ current: null }} state={state} stage={stage} languageLabel="EN" />
      );
    });
    const button = [...container.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('힌트')
    );
    expect(button).toBeUndefined();
  });
});
