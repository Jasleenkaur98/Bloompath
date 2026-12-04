import { describe, expect, it } from 'vitest';
import { clinicalPatientIds, findAccount, patientView, withAudit } from './access';
import { demoPortalData } from './seed';

const data = demoPortalData();
const by = (id: string) => data.accounts.find((a) => a.id === id)!;

describe('demo access rules', () => {
  it('refuses an account on another role’s login', () => {
    expect(findAccount(data.accounts, 'patient', 'anna.weber@example.com')?.id).toBe('u-anna');
    expect(findAccount(data.accounts, 'staff', 'anna.weber@example.com')).toBeUndefined();
    expect(findAccount(data.accounts, 'admin', 'doctor@bloompath.test')).toBeUndefined();
  });
  it('refuses a deactivated account and gives it no data', () => {
    const off = { ...by('u-anna'), active: false };
    expect(findAccount([off], 'patient', off.email)).toBeUndefined();
    expect(clinicalPatientIds(data, off)).toEqual([]);
    expect(patientView(data, off).labs).toEqual([]);
  });
  it('limits patients to their own released data', () => {
    const v = patientView(data, by('u-anna'));
    expect(v.labs.map((l) => l.id)).toEqual(['l1']);
    expect(v.events.every((e) => e.patientId === 'p-anna' && e.released)).toBe(true);
    expect(v).not.toHaveProperty('notes');
  });
  it('hides an unreleased therapy outcome', () => {
    expect(patientView(data, by('u-priya')).therapies[0].outcome).toBeUndefined();
  });
  it('limits staff to assigned patients and gives admins no clinical records', () => {
    expect(clinicalPatientIds(data, by('u-nurse'))).not.toContain('p-priya');
    expect(clinicalPatientIds(data, by('u-doctor'))).toContain('p-priya');
    expect(clinicalPatientIds(data, by('u-admin'))).toEqual([]);
  });
  it('does not repeat an identical audit entry within a minute', () => {
    const entry = { id: 'a', at: '2026-12-04T10:00:00Z', actor: 'X', action: 'Viewed record', patientId: 'p-anna' };
    const once = withAudit(data, entry);
    expect(withAudit(once, { ...entry, id: 'b', at: '2026-12-04T10:00:30Z' }).audit).toHaveLength(1);
    expect(withAudit(once, { ...entry, id: 'c', at: '2026-12-04T10:02:00Z' }).audit).toHaveLength(2);
  });
});
