import { describe, expect, it } from 'vitest';
import { demoPatients } from '../../core/seed';
import { fhInfo, iomRange, previewAlerts } from './helpers';

describe('pregnancy helpers', () => {
  const p = demoPatients().find((x) => x.stage === 'pregnancy')!;
  it('previews red alerts for severe BP and red symptoms', () => {
    const a = previewAlerts(p, { id: 'x', date: '2026-11-30', gaWeeks: 30, systolic: 165, diastolic: 100, urineProtein: '2+', symptoms: ['bleeding', 'itching'], notes: '', by: '' });
    expect(a.some((x) => x.title === 'Possible preeclampsia' && x.level === 'red')).toBe(true);
    expect(a.some((x) => x.title === 'Vaginal bleeding')).toBe(true);
    expect(a.some((x) => x.title.startsWith('Itching'))).toBe(true);
  });
  it('no alerts for normal visit', () => {
    expect(previewAlerts(p, { id: 'x', date: '2026-11-30', gaWeeks: 20, systolic: 110, diastolic: 70, symptoms: [], notes: '', by: '' })).toEqual([]);
  });
  it('fundal height and IOM', () => {
    expect(fhInfo(30, 25)?.flag).toBe('amber');
    expect(fhInfo(27, 25)?.flag).toBe('green');
    expect(iomRange(22)?.min).toBe(11.5);
    expect(iomRange(31)?.max).toBe(9);
  });
});
