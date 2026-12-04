// Fictional demo accounts and therapy data.
import { addDays, todayISO } from '../core/clinical';
import type { PortalData } from './access';

// Public demo value, filled in from the login screen. It protects nothing: never reuse it for real accounts.
export const DEMO_PASSWORD = 'demo-only';

export function demoPortalData(): PortalData {
  const day = (n: number) => addDays(todayISO(), n);
  const team = (staffId: string, ids: string[]) => ids.map((patientId) => ({ patientId, staffId }));
  return {
    accounts: [
      { id: 'u-admin', role: 'admin', name: 'Sabine Roth', title: 'Practice manager', email: 'admin@bloompath.test', active: true },
      { id: 'u-doctor', role: 'staff', name: 'Dr. Lena Hartmann', title: 'Fertility specialist', email: 'doctor@bloompath.test', active: true },
      { id: 'u-nurse', role: 'staff', name: 'Kim Braun', title: 'Midwife', email: 'nurse@bloompath.test', active: true },
      { id: 'u-anna', role: 'patient', name: 'Anna Weber', title: 'Patient', email: 'anna.weber@example.com', patientId: 'p-anna', active: true },
      { id: 'u-priya', role: 'patient', name: 'Priya Sharma', title: 'Patient', email: 'priya.s@example.com', patientId: 'p-priya', active: true },
    ],
    careTeam: [
      ...team('u-doctor', ['p-anna', 'p-priya', 'p-maria', 'p-nora', 'p-elena']),
      ...team('u-nurse', ['p-anna', 'p-sofia', 'p-leila', 'p-julia', 'p-maria']),
    ],
    therapies: [
      { id: 't-anna', patientId: 'p-anna', type: 'ICSI', status: 'active', startDate: day(-12), outcomeReleased: false },
      { id: 't-priya', patientId: 'p-priya', type: 'Ovulation induction', status: 'completed', startDate: day(-45), outcome: 'Negative', outcomeReleased: false },
    ],
    events: [
      { id: 'e1', therapyId: 't-anna', patientId: 'p-anna', date: day(-12), title: 'Stimulation started', released: true },
      { id: 'e2', therapyId: 't-anna', patientId: 'p-anna', date: day(-2), title: 'Monitoring scan: 9 follicles', released: true },
      { id: 'e3', therapyId: 't-anna', patientId: 'p-anna', date: day(0), title: 'Follicle measurements, awaiting review', released: false },
      { id: 'e4', therapyId: 't-priya', patientId: 'p-priya', date: day(-45), title: 'Letrozole cycle started', released: true },
    ],
    labs: [
      { id: 'l1', patientId: 'p-anna', test: 'Estradiol', value: '1450', unit: 'pg/mL', date: day(-2), released: true },
      { id: 'l2', patientId: 'p-anna', test: 'Progesterone', value: '0.8', unit: 'ng/mL', date: day(0), released: false },
      { id: 'l3', patientId: 'p-priya', test: 'Beta-hCG', value: '< 2', unit: 'IU/L', date: day(-17), released: false },
    ],
    medications: [
      { id: 'm1', patientId: 'p-anna', drug: 'Follitropin alfa', dose: '150 IU', instructions: 'Injection every evening at about 8 pm.' },
      { id: 'm2', patientId: 'p-anna', drug: 'Folic acid', dose: '400 µg', instructions: 'One tablet every morning.' },
    ],
    intakes: [],
    notes: [{ id: 'n1', patientId: 'p-anna', authorId: 'u-doctor', date: day(-2), text: 'Watch for ovarian hyperstimulation before trigger.' }],
    audit: [],
  };
}
