/**
 * 고정 단어 스테이지 (하루 한 판 도전) 테스트
 *
 * 계약:
 * - fixedWords가 있으면 코퍼스 필터·셔플 없이 그 순서대로 문제가 나온다
 * - 같은 날 두 번 만들어도 순서까지 같다
 * - 코퍼스에 없는 단어도 판이 열린다
 */

import { describe, it, expect } from 'vitest';
import { createStageState } from '../../src/stage/StageSystem.js';
import { buildChallengeStage, getChallengeWords } from '../../src/data/dailyChallenge.js';
import { CORPUS } from '../../src/data/corpus.js';
import type { StageConfig } from '../../src/types.js';

describe('fixed word stage', () => {
  it('keeps the given order instead of shuffling', () => {
    const words = getChallengeWords('en', '2026-12-30');
    const stage = buildChallengeStage('en', '2026-12-30') as unknown as StageConfig;
    const state = createStageState(stage, CORPUS.en);
    expect(state.enemies.map((e) => e.target.text)).toEqual(words);
  });

  it('produces the same word order twice on the same day', () => {
    const stage = buildChallengeStage('kr', '2026-12-30') as unknown as StageConfig;
    const a = createStageState(stage, CORPUS.kr).enemies.map((e) => e.target.text);
    const b = createStageState(stage, CORPUS.kr).enemies.map((e) => e.target.text);
    expect(a).toEqual(b);
  });

  it('still opens the stage when a word is missing from the corpus', () => {
    const stage = {
      id: 'daily-challenge-test',
      language: 'en',
      name: 'test',
      description: 'test',
      difficulty: 1,
      wordCount: 2,
      corpusFilter: {},
      missions: [],
      fixedWords: ['not-in-corpus-xyz', 'alpha'],
    } as unknown as StageConfig;
    const state = createStageState(stage, CORPUS.en);
    expect(state.enemies.map((e) => e.target.text)).toEqual(['not-in-corpus-xyz', 'alpha']);
  });
});
