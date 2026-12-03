import { describe, expect, it } from 'vitest';
import { COMPLICATIONS } from './library';

describe('complication library', () => {
  it('has at least 14 entries with unique ids incl. preeclampsia', () => {
    expect(COMPLICATIONS.length).toBeGreaterThanOrEqual(14);
    expect(new Set(COMPLICATIONS.map((c) => c.id)).size).toBe(COMPLICATIONS.length);
    expect(COMPLICATIONS.some((c) => c.id === 'preeclampsia')).toBe(true);
  });
  it('every entry has warning signs, first actions, symptoms and summary', () => {
    for (const c of COMPLICATIONS) {
      expect(c.warningSigns.length, c.id).toBeGreaterThan(0);
      expect(c.firstActions.length, c.id).toBeGreaterThan(0);
      expect(c.symptoms.length, c.id).toBeGreaterThan(0);
      expect(c.summary.length, c.id).toBeGreaterThan(0);
    }
  });
});
