import { describe, it, expect } from 'vitest';
import {
  abilityForCharacter,
  nextCharFor,
  ABILITY_USES,
} from '../../src/data/characterAbilities.js';

describe('character abilities', () => {
  it('maps each language family to hint / revive / combo', () => {
    expect(abilityForCharacter('en-emily')).toBe('hint');
    expect(abilityForCharacter('en-oliver')).toBe('revive');
    expect(abilityForCharacter('en-sophia')).toBe('combo');
    expect(abilityForCharacter('kr-hana')).toBe('hint');
    expect(abilityForCharacter('kr-jiwoo')).toBe('combo');
  });

  it('falls back to hint for unknown or missing characters', () => {
    expect(abilityForCharacter(null)).toBe('hint');
    expect(abilityForCharacter('xx-nobody')).toBe('hint');
  });

  it('gives the hint ability three uses', () => {
    expect(ABILITY_USES.hint).toBe(3);
  });
});

describe('nextCharFor', () => {
  it('returns the next latin character from the buffer position', () => {
    expect(nextCharFor({ text: 'hello', acceptedInputs: ['hello'] }, '')).toBe('h');
    expect(nextCharFor({ text: 'hello', acceptedInputs: ['hello'] }, 'he')).toBe('l');
  });

  it('uses romaji for japanese targets', () => {
    expect(nextCharFor({ text: 'こんにちは', acceptedInputs: ['konnichiwa'] }, 'ko')).toBe('n');
  });

  it('returns empty when the word is finished or missing', () => {
    expect(nextCharFor({ text: 'no', acceptedInputs: ['no'] }, 'no')).toBe('');
    expect(nextCharFor(null, '')).toBe('');
  });
});
