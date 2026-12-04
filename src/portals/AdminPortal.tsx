// Admin portal: accounts, patient registration, care teams, activity log. No clinical content.
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLE_LABEL } from '../auth/access';
import type { Account } from '../auth/access';
import { usePortal } from '../auth/portal';
import { formatDate } from '../core/clinical';
import { uid, useStore } from '../core/store';
import { Button, Card, Checkbox, Field, Input, Note, PageHeader, Table, Tag } from '../ui';
import { PortalLayout } from './PortalLayout';
import { AdminPatients } from './AdminPatients';

function Users({ me }: { me: Account }) {
  const { data, act } = usePortal();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const setActive = (a: Account, active: boolean) =>
    act(`${active ? 'Reactivated' : 'Deactivated'} account: ${a.name}`, (d) => ({ ...d, accounts: d.accounts.map((x) => (x.id === a.id ? { ...x, active } : x)) }));

  const add = (e: FormEvent) => {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!name.trim() || !mail.includes('@')) return setError('Enter a name and an email address.');
    if (data.accounts.some((a) => a.email.toLowerCase() === mail)) return setError('That email is already in use.');
    act(`Created staff account: ${name.trim()}`, (d) => ({ ...d, accounts: [...d.accounts, { id: uid(), role: 'staff', name: name.trim(), title: 'Medical staff', email: mail, active: true }] }));
    setName(''); setEmail(''); setError('');
  };

  return (
    <div className="stack">
      <PageHeader title="Accounts" subtitle="Deactivating an account blocks it immediately." />
      <Card>
        <Table
          rows={data.accounts}
          cols={[
            { head: 'Name', cell: (a) => <div><strong>{a.name}</strong><div className="muted small">{a.email}</div></div> },
            { head: 'Role', cell: (a) => ROLE_LABEL[a.role] },
            { head: 'Status', cell: (a) => <Tag tone={a.active ? 'green' : 'neutral'}>{a.active ? 'Active' : 'Deactivated'}</Tag> },
            { head: '', cell: (a) => a.id !== me.id && <Button onClick={() => setActive(a, !a.active)} aria-label={`${a.active ? 'Deactivate' : 'Reactivate'} ${a.name}`}>{a.active ? 'Deactivate' : 'Reactivate'}</Button> },
          ]}
        />
      </Card>
      <Card title="Add a staff member" collapsible defaultOpen={false}>
        <form className="stack" onSubmit={add} noValidate>
          <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Clinic email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {error && <div role="alert"><Note tone="warn">{error}</Note></div>}
          <div><Button variant="primary" type="submit">Create account</Button></div>
        </form>
      </Card>
    </div>
  );
}

function CareTeams() {
  const { data, act } = usePortal();
  const { patients } = useStore();
  const staff = data.accounts.filter((a) => a.role === 'staff' && a.active);
  const toggle = (patientId: string, s: Account, on: boolean) =>
    act(`${on ? 'Assigned' : 'Removed'} ${s.name}`, (d) => ({
      ...d,
      careTeam: [...d.careTeam.filter((c) => !(c.patientId === patientId && c.staffId === s.id)), ...(on ? [{ patientId, staffId: s.id }] : [])],
    }), patientId);

  return (
    <div className="stack">
      <PageHeader title="Care teams" subtitle="Staff see only the patients assigned to them. Admins see contact details, not medical records." />
      <Card>
        <Table
          rows={patients}
          empty="No patients."
          cols={[
            { head: 'Patient', cell: (p) => <div><strong>{p.firstName} {p.lastName}</strong><div className="muted small">Born {formatDate(p.dob)} · {p.phone || 'no phone'}</div></div> },
            { head: 'Next visit', cell: (p) => formatDate(p.nextAppointment) },
            {
              head: 'Assigned staff',
              cell: (p) => staff.map((s) => (
                <Checkbox key={s.id} label={s.name} checked={data.careTeam.some((c) => c.patientId === p.id && c.staffId === s.id)} onChange={(on) => toggle(p.id, s, on)} />
              )),
            },
          ]}
        />
      </Card>
    </div>
  );
}

function ActivityLog() {
  const { data } = usePortal();
  const { patients } = useStore();
  const nameOf = (id?: string) => {
    const p = patients.find((x) => x.id === id);
    return p ? `${p.firstName} ${p.lastName}` : '—';
  };
  return (
    <div className="stack">
      <PageHeader title="Activity log" subtitle="Who did what, and when. Clinical values are never shown here." />
      <Card>
        <Table
          rows={data.audit}
          empty="No activity yet."
          cols={[
            { head: 'When', cell: (a) => new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) },
            { head: 'Who', cell: (a) => a.actor },
            { head: 'Action', cell: (a) => a.action },
            { head: 'Patient', cell: (a) => nameOf(a.patientId) },
          ]}
        />
      </Card>
    </div>
  );
}

export function AdminPortal({ user }: { user: Account }) {
  return (
    <PortalLayout
      nav={[{ to: '/admin', label: 'Accounts', end: true }, { to: '/admin/patients', label: 'Patients' }, { to: '/admin/teams', label: 'Care teams' }, { to: '/admin/log', label: 'Activity log' }]}
      footer="Administration only. Medical records are not available in this portal."
    >
      <Routes>
        <Route index element={<Users me={user} />} />
        <Route path="patients" element={<AdminPatients />} />
        <Route path="teams" element={<CareTeams />} />
        <Route path="log" element={<ActivityLog />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </PortalLayout>
  );
}
