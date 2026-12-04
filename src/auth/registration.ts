// Patient registration by an admin: contact and appointment details only, no medical data.
// The same checks are used for the single form and for spreadsheet imports.
import { addDays, ageYears, todayISO } from '../core/clinical';
import { emptyPatient } from '../core/seed';
import type { ISODate, Patient } from '../core/types';
import type { Account, PortalData } from './access';
import type { Sheet } from './spreadsheet';

export const FIELDS = ['firstName', 'lastName', 'dob', 'phone', 'email', 'insurance', 'partnerName', 'language', 'nextAppointment', 'staffEmail'] as const;
export type FieldName = (typeof FIELDS)[number];
export type Entry = Record<FieldName, string>;

export const LABELS: Entry = {
  firstName: 'First name', lastName: 'Last name', dob: 'Date of birth', phone: 'Phone', email: 'Email', insurance: 'Insurance',
  partnerName: 'Partner name', language: 'Language', nextAppointment: 'Next appointment', staffEmail: 'Staff email',
};

// Other column headings we accept, including common German ones.
const ALIASES: Record<FieldName, string[]> = {
  firstName: ['firstname', 'vorname'],
  lastName: ['lastname', 'surname', 'nachname', 'name'],
  dob: ['dateofbirth', 'dob', 'birthdate', 'geburtsdatum'],
  phone: ['phone', 'phonenumber', 'telefon', 'mobile'],
  email: ['email', 'emailaddress'],
  insurance: ['insurance', 'versicherung', 'krankenkasse'],
  partnerName: ['partnername', 'partner'],
  language: ['language', 'sprache'],
  nextAppointment: ['nextappointment', 'appointment', 'nchstertermin', 'termin'],
  staffEmail: ['staffemail', 'doctoremail', 'assignedstaff'],
};

export const emptyEntry = (): Entry => Object.fromEntries(FIELDS.map((f) => [f, ''])) as Entry;
const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** Accepts 1992-03-14, 14.03.1992, 14/03/1992 or an Excel date number. */
export function parseDate(value: string, date1904 = false): ISODate | undefined {
  const v = value.trim();
  if (/^\d{4,5}(\.\d+)?$/.test(v)) return addDays(date1904 ? '1904-01-01' : '1899-12-30', Math.floor(Number(v)));
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  const eu = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(v);
  const parts = iso ? [iso[1], iso[2], iso[3]] : eu ? [eu[3], eu[2], eu[1]] : undefined;
  if (!parts) return undefined;
  const [y, m, d] = parts.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  return date.toISOString().slice(0, 10);
}

export interface Checked { entry: Entry; patient?: Patient; staffId?: string; errors: string[] }

export function checkEntry(entry: Entry, patients: Patient[], accounts: Account[], date1904 = false): Checked {
  const e = Object.fromEntries(FIELDS.map((f) => [f, entry[f].trim()])) as Entry;
  const errors: string[] = [];
  if (!e.firstName) errors.push('First name is missing.');
  if (!e.lastName) errors.push('Last name is missing.');

  const dob = parseDate(e.dob, date1904);
  if (!e.dob) errors.push('Date of birth is missing.');
  else if (!dob) errors.push('Date of birth is not a valid date.');
  else if (dob > todayISO() || ageYears(dob) < 10 || ageYears(dob) > 65) errors.push('Please check the date of birth.');

  const next = e.nextAppointment ? parseDate(e.nextAppointment, date1904) : undefined;
  if (e.nextAppointment && !next) errors.push('Next appointment is not a valid date.');

  const mail = e.email.toLowerCase();
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) errors.push('Email address is not valid.');
  else if (mail && (patients.some((p) => p.email.toLowerCase() === mail) || accounts.some((a) => a.email.toLowerCase() === mail))) errors.push('Email is already in use.');
  if (dob && patients.some((p) => p.dob === dob && key(p.firstName + p.lastName) === key(e.firstName + e.lastName))) errors.push('This patient already exists.');

  const staff = accounts.find((a) => a.role === 'staff' && a.active && a.email.toLowerCase() === e.staffEmail.toLowerCase());
  if (e.staffEmail && !staff) errors.push('No active staff member has this staff email.');

  const lang = key(e.language);
  const language: Patient['language'] = ['', 'de', 'german', 'deutsch'].includes(lang) ? 'de' : ['en', 'english', 'englisch'].includes(lang) ? 'en' : 'other';

  const shown: Entry = { ...e, dob: dob ?? e.dob, nextAppointment: next ?? e.nextAppointment };
  if (errors.length) return { entry: shown, errors };
  const patient: Patient = {
    ...emptyPatient(), firstName: e.firstName, lastName: e.lastName, dob: dob!, phone: e.phone, email: e.email,
    insurance: e.insurance, partnerName: e.partnerName, language, nextAppointment: next,
  };
  return { entry: shown, patient, staffId: staff?.id, errors };
}

/** Turns a sheet with a heading row into checked rows. Rows are also checked against each other. */
export function checkSheet(sheet: Sheet, patients: Patient[], accounts: Account[]) {
  const filled = sheet.rows.map((cells, i) => ({ cells, line: i + 1 })).filter((r) => r.cells.some((c) => c?.trim()));
  if (filled.length < 2) throw new Error('The file needs a heading row and at least one patient row.');
  if (filled.length > 501) throw new Error('Import at most 500 patients at a time.');
  const headings = filled[0].cells.map((h) => h ?? '');
  const columns = headings.map((h) => FIELDS.find((f) => ALIASES[f].includes(key(h))));
  const missing = (['firstName', 'lastName', 'dob'] as const).filter((f) => !columns.includes(f));
  if (missing.length) throw new Error(`Missing column: ${missing.map((f) => LABELS[f]).join(', ')}.`);

  const seen = [...patients];
  const rows = filled.slice(1).map(({ cells, line }) => {
    const entry = emptyEntry();
    columns.forEach((f, i) => { if (f) entry[f] = cells[i] ?? ''; });
    const result = checkEntry(entry, seen, accounts, sheet.date1904);
    if (result.patient) seen.push(result.patient);
    return { line, ...result };
  });
  return { rows, ignored: headings.filter((h, i) => h.trim() && !columns[i]) };
}

/** Portal changes for new patients: care-team assignment and, if wanted, a patient login. */
export function addToPortal(data: PortalData, added: Checked[], createLogins: boolean, newId: () => string): PortalData {
  const ok = added.filter((c): c is Checked & { patient: Patient } => Boolean(c.patient));
  return {
    ...data,
    careTeam: [...data.careTeam, ...ok.filter((c) => c.staffId).map((c) => ({ patientId: c.patient.id, staffId: c.staffId! }))],
    accounts: [...data.accounts, ...(createLogins ? ok.filter((c) => c.patient.email) : []).map((c): Account => ({
      id: newId(), role: 'patient', name: `${c.patient.firstName} ${c.patient.lastName}`, title: 'Patient', email: c.patient.email, patientId: c.patient.id, active: true,
    }))],
  };
}

export const TEMPLATE_CSV = `﻿${FIELDS.map((f) => LABELS[f]).join(';')}\r\nErika;Muster;14.03.1992;+49 941 000000;erika.muster@example.com;TK;;German;;doctor@bloompath.test\r\n`;
