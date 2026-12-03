import { describe, expect, it } from 'vitest';
import { calendarStrip, pregnancyTestDue, referralAdvice, spermFlag, stepStates } from './logic';
import type { ConceiveData } from '../../core/types';

const base = (): ConceiveData => ({ checklist: {} as ConceiveData['checklist'], cycles: [], workup: { notes: '' }, ivfCycles: [] });

describe('conceive logic', () => {
  it('referral thresholds by age', () => {
    expect(referralAdvice(30, { ...base(), tryingSince: '2025-10-01' }, '2026-11-30').flag).toBe('red');
    expect(referralAdvice(30, { ...base(), tryingSince: '2026-06-01' }, '2026-11-30').flag).toBe('green');
    expect(referralAdvice(36, { ...base(), tryingSince: '2026-05-01' }, '2026-11-30').flag).toBe('red');
    expect(referralAdvice(28, { ...base(), cycles: [{ id: 'a', periodStart: '2026-11-01', cycleLength: 40 }] }, '2026-11-30').flag).toBe('red');
  });
  it('pregnancy test timing', () => {
    expect(pregnancyTestDue('2026-01-01', 5)).toBe('2026-01-10');
    expect(pregnancyTestDue('2026-01-01', 3)).toBe('2026-01-12');
  });
  it('calendar marks ovulation cycle day 15 of 28', () => {
    const s = calendarStrip('2026-01-01', 28);
    expect(s[14].kind).toBe('ovulation');
    expect(s[9].kind).toBe('fertile');
    expect(s[28].kind).toBe('nextPeriod');
  });
  it('sperm flag', () => {
    expect(spermFlag(9)?.flag).toBe('amber');
    expect(spermFlag(20)?.flag).toBe('green');
  });
  it('step states', () => {
    const st = stepStates({ id: 'x', protocol: 'antagonist', treatment: 'IVF', steps: { consultation: '2026-01-01', trigger: '2026-02-01', transfer: '2026-02-10' }, outcome: 'ongoing', notes: '' }, '2026-01-15');
    expect(st.consultation).toBe('done');
    expect(st.trigger).toBe('next');
    expect(st.transfer).toBe('upcoming');
    expect(st.retrieval).toBe('unset');
  });
});
