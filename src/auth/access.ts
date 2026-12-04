// Roles, portal data and the access rules. Pure functions so they can be tested.
// DEMO ONLY: these checks run in the browser and are not security. See docs/system-design.md.
import type { ISODate } from '../core/types';

export type Role = 'admin' | 'staff' | 'patient';

export interface Account {
  id: string;
  role: Role;
  name: string;
  title: string;
  email: string;
  patientId?: string; // patient accounts only
  active: boolean;
}

export type TherapyType = 'Ovulation induction' | 'IUI' | 'IVF' | 'ICSI' | 'Frozen embryo transfer' | 'Egg freezing';

export interface Therapy {
  id: string;
  patientId: string;
  type: TherapyType;
  status: 'planned' | 'active' | 'completed' | 'cancelled';
  startDate: ISODate;
  outcome?: string;
  outcomeReleased: boolean;
}

export interface TherapyEvent { id: string; therapyId: string; patientId: string; date: ISODate; title: string; released: boolean }
export interface Lab { id: string; patientId: string; test: string; value: string; unit: string; date: ISODate; released: boolean }
export interface Medication { id: string; patientId: string; drug: string; dose: string; instructions: string }
export interface Intake { id: string; medicationId: string; patientId: string; date: ISODate }
export interface InternalNote { id: string; patientId: string; authorId: string; date: ISODate; text: string }
export interface AuditEntry { id: string; at: string; actor: string; action: string; patientId?: string }

export interface PortalData {
  accounts: Account[];
  careTeam: { patientId: string; staffId: string }[];
  therapies: Therapy[];
  events: TherapyEvent[];
  labs: Lab[];
  medications: Medication[];
  intakes: Intake[];
  notes: InternalNote[];
  audit: AuditEntry[];
}

export const HOME: Record<Role, string> = { admin: '/admin', staff: '/', patient: '/patient' };
export const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', staff: 'Medical staff', patient: 'Patient' };

/** The account for these details, only if it is active and belongs to the portal being used. */
export function findAccount(accounts: Account[], role: Role, email: string): Account | undefined {
  const e = email.trim().toLowerCase();
  return accounts.find((a) => a.active && a.role === role && a.email.toLowerCase() === e);
}

/** Patients whose clinical record this account may open. Admins get none. */
export function clinicalPatientIds(data: PortalData, account: Account): string[] {
  if (!account.active) return [];
  if (account.role === 'patient') return account.patientId ? [account.patientId] : [];
  if (account.role === 'staff') return data.careTeam.filter((c) => c.staffId === account.id).map((c) => c.patientId);
  return [];
}

/** Everything a patient may see: own rows, and results only once released. No internal notes. */
export function patientView(data: PortalData, account: Account) {
  const own = <T extends { patientId: string }>(rows: T[]) => rows.filter((r) => account.active && account.role === 'patient' && r.patientId === account.patientId);
  return {
    therapies: own(data.therapies).map((t) => ({ ...t, outcome: t.outcomeReleased ? t.outcome : undefined })),
    events: own(data.events).filter((e) => e.released),
    labs: own(data.labs).filter((l) => l.released),
    medications: own(data.medications),
    intakes: own(data.intakes),
  };
}

/** Adds an audit entry, skipping an identical one logged within the last minute. */
export function withAudit(data: PortalData, entry: AuditEntry): PortalData {
  const last = data.audit[0];
  if (last && last.actor === entry.actor && last.action === entry.action && last.patientId === entry.patientId
    && Date.parse(entry.at) - Date.parse(last.at) < 60_000) return data;
  return { ...data, audit: [entry, ...data.audit].slice(0, 200) };
}
