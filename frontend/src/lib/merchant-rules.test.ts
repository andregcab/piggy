import { describe, expect, it } from 'vitest';
import { rememberPrompt, rememberResult } from './merchant-rules';

describe('rememberPrompt', () => {
  it('asks about the readable merchant name', () => {
    expect(rememberPrompt('SQ *NORTHSIDE COFFEE', 'Dining Out')).toBe(
      'Always file Northside Coffee as Dining Out?',
    );
  });
});

describe('rememberResult', () => {
  it('says what else was filed', () => {
    expect(rememberResult(2, 'Dining Out')).toBe(
      'Remembered. Also filed 2 similar transactions as Dining Out.',
    );
    expect(rememberResult(1, 'Dining Out')).toBe(
      'Remembered. Also filed 1 similar transaction as Dining Out.',
    );
    expect(rememberResult(0, 'Dining Out')).toBe('Remembered for next time.');
  });
});
