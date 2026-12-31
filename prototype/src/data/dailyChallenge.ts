/**
 * Daily Challenge (하루 한 판 도전)
 *
 * 날짜와 언어로 단어 5개를 고정해, 같은 날에는 누가 언제 들어와도 같은 문제가 나온다.
 * 서버 없이 localStorage만 쓴다. 결과는 한 줄로 복사해 공유할 수 있다.
 *
 * 규칙:
 * - 하루에 언어별 한 판. 두 번째 판은 막는다.
 * - 성공하면 연속 일수(dailyStreak)가 이어지고, 실패하면 0으로 돌아간다.
 */

import type { Language, WordEntry } from '../types.js';
import { CORPUS } from './corpus.js';
import { recordPlay, resetStreak, getStreakState } from './dailyStreak.js';

const STORAGE_KEY = 'typing-language-daily-challenge';
export const CHALLENGE_WORD_COUNT = 5;

export interface DailyChallengeResult {
  /** YYYY-MM-DD */
  date: string;
  language: Language;
  words: string[];
  /** 입력에 성공한 단어 수 */
  cleared: number;
  total: number;
  /** 0-100 */
  accuracy: number;
  wpm: number;
  livesLeft: number;
  score: number;
  /** 스테이지를 끝까지 통과했는지 */
  passed: boolean;
  /** 결과를 기록한 시각 (ISO) */
  at: string;
}

interface ChallengeStore {
  [key: string]: DailyChallengeResult;
}

function hasWorkingLocalStorage(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const testKey = '__daily_challenge_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

let memoryStore: ChallengeStore = {};

function loadStore(): ChallengeStore {
  if (hasWorkingLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as ChallengeStore;
    } catch {
      // fall through to memory
    }
  }
  return memoryStore;
}

function saveStore(store: ChallengeStore): void {
  memoryStore = store;
  if (hasWorkingLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // memory fallback already set
    }
  }
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** YYYY-MM-DD in local time */
export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function challengeKey(language: Language, dateKey: string): string {
  return `${dateKey}:${language}`;
}

/** FNV-1a 해시 → 32비트 시드 */
function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — 같은 시드면 같은 수열 */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 그날의 단어 목록. 날짜+언어 시드로 고정되므로 같은 날은 항상 같은 5개다.
 */
export function getChallengeWords(
  language: Language,
  dateKey: string,
  count: number = CHALLENGE_WORD_COUNT,
): string[] {
  const entries: WordEntry[] = (CORPUS as Record<string, WordEntry[]>)[language] ?? [];
  // 짧은 단어는 연습용으로 너무 쉽고, 긴 문장은 한 판에 5개가 부담스럽다.
  const pool = entries
    .map((e) => e.display)
    .filter((w) => w.length >= 2 && w.length <= 12);
  const source = pool.length >= count ? pool : entries.map((e) => e.display);
  if (source.length === 0) return [];

  const rng = makeRng(hashSeed(`${dateKey}:${language}`));
  const picked: string[] = [];
  const seen = new Set<string>();
  const bag = [...source];

  // 중복 없이 뽑는다. 풀이 모자라면 있는 만큼만.
  while (picked.length < count && bag.length > 0) {
    const index = Math.floor(rng() * bag.length);
    const [word] = bag.splice(index, 1);
    if (!word || seen.has(word)) continue;
    seen.add(word);
    picked.push(word);
  }
  return picked;
}

export function getTodayChallenge(language: Language, today: string = toDateKey()): string[] {
  return getChallengeWords(language, today);
}

export function getChallengeResult(
  language: Language,
  dateKey: string = toDateKey(),
): DailyChallengeResult | null {
  return loadStore()[challengeKey(language, dateKey)] ?? null;
}

export function isChallengeDone(language: Language, dateKey: string = toDateKey()): boolean {
  return getChallengeResult(language, dateKey) !== null;
}

export interface RecordChallengeOptions {
  /** 테스트용 날짜 고정 */
  today?: string;
}

/**
 * 결과를 기록한다. 하루 한 번만 기록되며, 두 번째 호출은 기존 결과를 그대로 돌려준다.
 * 성공하면 연속 일수가 이어지고, 실패하면 0으로 돌아간다.
 */
export function recordChallengeResult(
  result: Omit<DailyChallengeResult, 'date' | 'at'>,
  options: RecordChallengeOptions = {},
): { result: DailyChallengeResult; alreadyDone: boolean } {
  const today = options.today ?? toDateKey();
  const key = challengeKey(result.language, today);
  const store = loadStore();
  const existing = store[key];
  if (existing) {
    return { result: existing, alreadyDone: true };
  }

  const stored: DailyChallengeResult = {
    ...result,
    date: today,
    at: new Date().toISOString(),
  };
  store[key] = stored;
  saveStore(store);

  if (stored.passed) {
    recordPlay(today);
  } else {
    resetStreak();
  }

  return { result: stored, alreadyDone: false };
}

/** 결과 한 줄 (공유용) */
export function formatShareLine(
  result: DailyChallengeResult,
  options: { streak?: number; languageLabel?: string } = {},
): string {
  const streak = options.streak ?? getStreakState().currentStreak;
  const label = options.languageLabel ?? result.language.toUpperCase();
  const dateLabel = result.date.slice(5).replace('-', '-');
  const parts = [
    `링고타입 ${dateLabel}`,
    label,
    `${result.cleared}/${result.total}`,
    `ACC ${Math.round(result.accuracy)}%`,
    `WPM ${Math.round(result.wpm)}`,
  ];
  if (streak > 0) parts.push(`🔥${streak}일`);
  return parts.join(' · ');
}

export function resetDailyChallenge(): void {
  saveStore({});
}

/** 오늘의 도전 스테이지 설정. 고정 단어 5개로 바로 시작할 수 있게 만든다. */
export function buildChallengeStage(
  language: Language,
  dateKey: string = toDateKey(),
): {
  id: string;
  language: Language;
  name: string;
  description: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  wordCount: number;
  timeLimit: number;
  corpusFilter: Record<string, never>;
  missions: { id: string; name: string; description: string; type: 'defeat_count'; params: { count: number } }[];
  fixedWords: string[];
} {
  const words = getChallengeWords(language, dateKey);
  return {
    id: `daily-challenge-${language}-${dateKey}`,
    language,
    name: '오늘의 도전',
    description: '오늘의 단어 5개 · 하루 한 판',
    difficulty: 2,
    wordCount: words.length,
    timeLimit: 60,
    corpusFilter: {},
    missions: [
      {
        id: 'daily_clear',
        name: '5개 완주',
        description: '오늘의 단어 5개를 모두 입력',
        type: 'defeat_count',
        params: { count: words.length },
      },
    ],
    fixedWords: words,
  };
}
