// Local helpers for the home module (not shared core).
import type { Flag, Patient } from '../../core/types';
import { daysBetween, formatGA, patientGA, todayISO } from '../../core/clinical';

export const fullName = (p: Patient) => `${p.firstName} ${p.lastName}`.trim() || 'Unnamed patient';

/** Day after birth (day 0 = birth day), if a birth date is recorded. */
export const dayPostpartum = (p: Patient): number | undefined =>
  p.birth.date ? daysBetween(p.birth.date, todayISO()) : undefined;

/** Short "where is she now" text: GA for pregnancy, day after birth for postpartum. */
export const stageDetail = (p: Patient): string => {
  if (p.stage === 'pregnancy') {
    const ga = patientGA(p);
    return ga ? `Week ${formatGA(ga)}` : 'Dates not set';
  }
  if (p.stage === 'postpartum' || p.stage === 'birth') {
    const d = dayPostpartum(p);
    return d != null && d >= 0 ? `Day ${d} after birth` : '';
  }
  return '';
};

export const flagRank = (f: Flag) => (f === 'red' ? 0 : f === 'amber' ? 1 : 2);
