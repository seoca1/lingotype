/**
 * 단어 제한 시간이 화면에서 실제로 흐르고, 0이 되면 onWordTimeout을 한 번만 부르는지.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { StageScreen, wordTimeLimitMs } from '../../src/ui/StageScreen.js';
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
  vi.useRealTimers();
});

describe('StageScreen word timer', () => {
  it('shows lives and calls onWordTimeout once when time runs out', () => {
    vi.useFakeTimers();
    const onWordTimeout = vi.fn();
    const state = gameReducer(initialState, { type: 'START_STAGE', stage, enemy });

    act(() => {
      root.render(
        <StageScreen
          canvasRef={{ current: null }}
          state={state}
          stage={stage}
          languageLabel="EN"
          onWordTimeout={onWordTimeout}
        />
      );
    });

    expect(container.textContent).toContain('Lives');
    expect(onWordTimeout).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(wordTimeLimitMs(enemy.target) + 500);
    });
    expect(onWordTimeout).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onWordTimeout).toHaveBeenCalledTimes(1);
  });
});
