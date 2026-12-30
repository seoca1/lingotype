/**
 * 실패 비용: 단어별 제한 시간을 넘기면 목숨을 하나 잃고, 다 잃으면 스테이지가 실패로 끝난다.
 */
import { describe, it, expect } from 'vitest';
import { gameReducer, initialState, STAGE_LIVES, type GameState } from '../../src/state/gameReducer.js';
import { wordTimeLimitMs } from '../../src/ui/StageScreen.js';
import type { Enemy, StageConfig } from '../../src/types.js';

function enemy(text: string, id = `e_${text}`): Enemy {
  return {
    id,
    target: { text, acceptedInputs: [text], level: 1 },
    hp: text.length,
    maxHp: text.length,
    spawnTime: Date.now(),
  };
}

const stage = {
  id: 'en_1_1',
  language: 'en',
  name: 'Test',
  description: '',
  wordCount: 5,
  missions: [{ id: 'm1', name: '5개 처치', description: '', type: 'defeat', target: 5 }],
} as unknown as StageConfig;

function started(): GameState {
  return gameReducer(initialState, { type: 'START_STAGE', stage, enemy: enemy('hello') });
}

describe('WORD_TIMEOUT — 단어별 실패 비용', () => {
  it('starts a stage with full lives and no failure', () => {
    const s = started();
    expect(s.lives).toBe(STAGE_LIVES);
    expect(s.stageFailed).toBe(false);
  });

  it('costs one life, resets the combo, and moves to the next word', () => {
    const s = gameReducer(started(), {
      type: 'WORD_TIMEOUT',
      nextEnemy: enemy('world'),
    });
    expect(s.lives).toBe(STAGE_LIVES - 1);
    expect(s.combo).toBe(0);
    expect(s.totalErrors).toBe(1);
    expect(s.currentEnemy?.target.text).toBe('world');
    expect(s.phase).toBe('stage');
  });

  it('ends the stage as failed when the last life is gone', () => {
    let s = started();
    for (let i = 0; i < STAGE_LIVES; i++) {
      s = gameReducer(s, { type: 'WORD_TIMEOUT', nextEnemy: enemy(`w${i}`) });
    }
    expect(s.lives).toBe(0);
    expect(s.stageFailed).toBe(true);
    expect(s.phase).toBe('result');
    expect(s.missionResults).toEqual([{ missionId: 'm1', cleared: false }]);
  });
});

describe('wordTimeLimitMs', () => {
  it('gives short words the 5s floor and long words more', () => {
    expect(wordTimeLimitMs({ text: 'a', acceptedInputs: ['a'], level: 1 })).toBe(5000);
    expect(wordTimeLimitMs({ text: 'no', acceptedInputs: ['no'], level: 1 })).toBe(5600);
    const long = wordTimeLimitMs({ text: 'characteristically', acceptedInputs: [], level: 1 });
    expect(long).toBeGreaterThan(5000);
    expect(long).toBeLessThanOrEqual(15000);
  });

  it('gives slow learners more time on easy and less on hard', () => {
    const t = { text: 'hello', acceptedInputs: ['hello'], level: 1 };
    const normal = wordTimeLimitMs(t, 'normal');
    expect(wordTimeLimitMs(t, 'easy')).toBeGreaterThan(normal);
    expect(wordTimeLimitMs(t, 'hard')).toBeLessThan(normal);
  });

  it('counts romaji length for japanese targets', () => {
    const jp = wordTimeLimitMs({ text: 'こんにちは', acceptedInputs: ['konnichiwa'], level: 1 });
    expect(jp).toBeGreaterThan(wordTimeLimitMs({ text: 'こんにちは', acceptedInputs: [], level: 1 }));
  });
});
