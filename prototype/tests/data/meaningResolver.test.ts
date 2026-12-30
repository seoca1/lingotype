import { describe, it, expect } from 'vitest';
import { createEnemy } from '../../src/combat/CombatSystem.js';
import { getMeaning } from '../../src/data/meaningResolver.js';
import type { WordEntry } from '../../src/types.js';

describe('enemy targets carry multilingual meanings', () => {
  const word: WordEntry = {
    id: 'en_001',
    display: 'hello',
    meanings: { en: 'hello (greeting)', ko: '안녕', ja: 'こんにちは', es: 'hola' },
    meaningLang: 'ko',
    level: 1,
    category: 'greeting',
  };

  it('resolves the native-language meaning instead of echoing the word', () => {
    const enemy = createEnemy(word, 'en');
    expect(enemy.target.meanings).toEqual(word.meanings);
    expect(getMeaning(enemy.target, 'ko')).toBe('안녕');
    expect(getMeaning(enemy.target, 'en')).toBe('hello (greeting)');
  });

  it('falls back to the word only when no meaning exists', () => {
    const bare: WordEntry = { id: 'x', display: 'zzz', level: 1 };
    const enemy = createEnemy(bare, 'en');
    expect(getMeaning(enemy.target, 'ko')).toBe('zzz');
  });
});
