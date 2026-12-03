import { describe, it, expect } from 'vitest';
import { WEEK_GUIDE, guideForWeek } from './weeks';
describe('WEEK_GUIDE', () => {
  it('covers every week 4–42 exactly once', () => {
    for (let w = 4; w <= 42; w++) expect(WEEK_GUIDE.filter((g) => w >= g.from && w <= g.to)).toHaveLength(1);
    expect(guideForWeek(2).from).toBe(4);
    expect(guideForWeek(45).to).toBe(42);
  });
});
