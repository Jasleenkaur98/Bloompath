import { describe, expect, it } from 'vitest';
import { bpFlag, eddFromLmp, eddFromScan, eddFromTransfer, fertileWindow, gaFromEdd, glucoseFlag, apgarFlag, computeAlerts } from './clinical';
import { demoPatients } from './seed';

describe('dating', () => {
  it('Naegele: LMP + 280 days', () => expect(eddFromLmp('2026-01-01')).toBe('2026-10-08'));
  it('cycle 32 days shifts +4', () => expect(eddFromLmp('2026-01-01', 32)).toBe('2026-10-12'));
  it('IVF day-5 transfer + 261', () => expect(eddFromTransfer('2026-01-10', 5)).toBe('2026-09-28'));
  it('IVF day-3 transfer + 263', () => expect(eddFromTransfer('2026-01-10', 3)).toBe('2026-09-30'));
  it('scan at 12+0 (84 d)', () => expect(eddFromScan('2026-03-01', 84)).toBe('2026-09-13'));
  it('GA on EDD is 40+0', () => expect(gaFromEdd('2026-10-08', '2026-10-08')).toMatchObject({ weeks: 40, days: 0 }));
  it('GA 10 days before EDD is 38+4', () => expect(gaFromEdd('2026-10-08', '2026-09-28')).toMatchObject({ weeks: 38, days: 4 }));
  it('fertile window 28d cycle', () => expect(fertileWindow('2026-01-01', 28)).toMatchObject({ ovulation: '2026-01-15', start: '2026-01-10' }));
});
describe('flag boundaries', () => {
  it.each([[139, 89, 'green'], [140, 80, 'amber'], [120, 90, 'amber'], [159, 109, 'amber'], [160, 80, 'red'], [120, 110, 'red']] as const)('BP %i/%i', (s, d, f) => expect(bpFlag(s, d)).toBe(f));
  it.each([[5.0, 'green'], [5.1, 'amber'], [7.0, 'red']] as const)('glucose %f', (g, f) => expect(glucoseFlag(g)).toBe(f));
  it.each([[7, 'green'], [6, 'amber'], [3, 'red']] as const)('APGAR5 %i', (a, f) => expect(apgarFlag(a)).toBe(f));
});
describe('demo alerts', () => {
  const ps = demoPatients();
  const by = (id: string) => computeAlerts(ps.find((p) => p.id === id)!);
  it('Maria: possible preeclampsia red', () => expect(by('p-maria').some((a) => a.title === 'Possible preeclampsia' && a.level === 'red')).toBe(true));
  it('Nora: GDM + anaemia amber', () => expect(by('p-nora').map((a) => a.title)).toEqual(expect.arrayContaining(['Gestational diabetes threshold', 'Anaemia'])));
  it('Julia: post-dates', () => expect(by('p-julia').some((a) => a.title.startsWith('Post-dates'))).toBe(true));
  it('Elena: mood concern', () => expect(by('p-elena').some((a) => a.title === 'Mood concern')).toBe(true));
  it('Sofia: no alerts', () => expect(by('p-sofia')).toEqual([]));
});
