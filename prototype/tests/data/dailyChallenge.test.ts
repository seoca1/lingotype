/**
 * Daily Challenge 테스트
 *
 * 핵심 계약:
 * - 같은 날 같은 언어는 항상 같은 단어 5개 (날짜 시드)
 * - 날짜가 다르면 다른 단어가 나온다
 * - 하루 한 판만 기록되고, 두 번째 기록은 기존 결과를 그대로 돌려준다
 * - 성공하면 연속 일수가 이어지고, 실패하면 0이 된다
 * - 결과 한 줄 형식
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  CHALLENGE_WORD_COUNT,
  challengeKey,
  formatShareLine,
  getChallengeResult,
  getChallengeWords,
  isChallengeDone,
  recordChallengeResult,
  resetDailyChallenge,
  toDateKey,
} from '../../src/data/dailyChallenge.js';
import { getChallengeStreak } from '../../src/data/dailyChallenge.js';
import { getStreakState, resetStreak } from '../../src/data/dailyStreak.js';

const base = {
  language: 'en' as const,
  words: ['alpha', 'bravo', 'charlie', 'delta', 'echo'],
  cleared: 5,
  total: 5,
  accuracy: 96,
  wpm: 42,
  livesLeft: 2,
  score: 1200,
  passed: true,
};

describe('daily challenge', () => {
  beforeEach(() => {
    resetDailyChallenge();
    resetStreak();
  });

  describe('seeded words', () => {
    it('gives the same words for the same date and language', () => {
      const a = getChallengeWords('en', '2026-12-30');
      const b = getChallengeWords('en', '2026-12-30');
      expect(a).toEqual(b);
    });

    it('gives a fixed number of distinct words', () => {
      const words = getChallengeWords('kr', '2026-12-30');
      expect(words).toHaveLength(CHALLENGE_WORD_COUNT);
      expect(new Set(words).size).toBe(words.length);
    });

    it('changes the words when the date changes', () => {
      const today = getChallengeWords('en', '2026-12-30');
      const tomorrow = getChallengeWords('en', '2026-12-31');
      expect(today).not.toEqual(tomorrow);
    });

    it('picks per language', () => {
      const en = getChallengeWords('en', '2026-12-30');
      const kr = getChallengeWords('kr', '2026-12-30');
      expect(en).not.toEqual(kr);
    });
  });

  describe('once per day', () => {
    it('is not done before playing', () => {
      expect(isChallengeDone('en', '2026-12-30')).toBe(false);
      expect(getChallengeResult('en', '2026-12-30')).toBeNull();
    });

    it('records the first result and blocks the second', () => {
      const first = recordChallengeResult(base, { today: '2026-12-30' });
      expect(first.alreadyDone).toBe(false);

      const second = recordChallengeResult(
        { ...base, cleared: 1, passed: false },
        { today: '2026-12-30' },
      );
      expect(second.alreadyDone).toBe(true);
      expect(second.result.cleared).toBe(5);
      expect(isChallengeDone('en', '2026-12-30')).toBe(true);
    });

    it('keeps languages independent on the same day', () => {
      recordChallengeResult(base, { today: '2026-12-30' });
      expect(isChallengeDone('en', '2026-12-30')).toBe(true);
      expect(isChallengeDone('kr', '2026-12-30')).toBe(false);
    });

    it('uses a date-and-language storage key', () => {
      expect(challengeKey('en', '2026-12-30')).toBe('2026-12-30:en');
    });
  });

  describe('streak', () => {
    it('starts the streak at 1 on a pass', () => {
      recordChallengeResult(base, { today: '2026-12-30' });
      const streak = getChallengeStreak('en');
      expect(streak.current).toBe(1);
      expect(streak.lastDate).toBe('2026-12-30');
      expect(streak.total).toBe(1);
    });

    it('continues the streak on the next day', () => {
      recordChallengeResult(base, { today: '2026-12-29' });
      recordChallengeResult(base, { today: '2026-12-30' });
      expect(getChallengeStreak('en').current).toBe(2);
    });

    it('starts over after a skipped day', () => {
      recordChallengeResult(base, { today: '2026-12-28' });
      recordChallengeResult(base, { today: '2026-12-30' });
      expect(getChallengeStreak('en').current).toBe(1);
    });

    it('breaks only the current streak on a fail, keeping the best record and total', () => {
      recordChallengeResult(base, { today: '2026-12-28' });
      recordChallengeResult(base, { today: '2026-12-29' });
      const before = getChallengeStreak('en');
      expect(before.current).toBe(2);
      expect(before.longest).toBe(2);

      recordChallengeResult({ ...base, passed: false, cleared: 2 }, { today: '2026-12-30' });
      const after = getChallengeStreak('en');
      expect(after.current).toBe(0);
      // 최고 기록과 총 일수는 지우지 않는다.
      expect(after.longest).toBe(2);
      expect(after.total).toBe(2);
    });

    it('keeps streaks separate per language', () => {
      recordChallengeResult(base, { today: '2026-12-30' });
      recordChallengeResult({ ...base, language: 'kr', passed: false }, { today: '2026-12-30' });
      expect(getChallengeStreak('en').current).toBe(1);
      expect(getChallengeStreak('kr').current).toBe(0);
    });

    it('does not touch the general stage streak', () => {
      recordChallengeResult(base, { today: '2026-12-30' });
      expect(getStreakState().currentStreak).toBe(0);
    });
  });

  describe('share line', () => {
    it('formats a readable one-liner', () => {
      const { result } = recordChallengeResult(base, { today: '2026-12-30' });
      const line = formatShareLine(result, { streak: 3 });
      expect(line).toBe('링고타입 12-30 · EN · 5/5 · ACC 96% · WPM 42 · 🔥3일');
    });

    it('marks a failed run', () => {
      const { result } = recordChallengeResult(
        { ...base, passed: false, cleared: 2 },
        { today: '2026-12-30' },
      );
      const line = formatShareLine(result, { streak: 0 });
      expect(line).toContain('2/5');
      expect(line).toContain('실패');
    });

    it('omits the streak when there is none', () => {
      const { result } = recordChallengeResult({ ...base, passed: false }, { today: '2026-12-30' });
      const line = formatShareLine(result, { streak: 0 });
      expect(line).not.toContain('🔥');
      expect(line).toContain('5/5');
    });
  });

  describe('date key', () => {
    it('formats as YYYY-MM-DD', () => {
      expect(toDateKey(new Date(2026, 11, 30))).toBe('2026-12-30');
      expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    });
  });
});
