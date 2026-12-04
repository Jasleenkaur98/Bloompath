// Patient portal: own data only, results only once released.
import { Navigate, Route, Routes } from 'react-router-dom';
import { patientView } from '../auth/access';
import type { Account } from '../auth/access';
import { usePortal } from '../auth/portal';
import { formatDate, todayISO } from '../core/clinical';
import { uid, usePatient } from '../core/store';
import { EducationTab } from '../features/education';
import { Button, Card, Empty, PageHeader, Table, Tag } from '../ui';
import { PortalLayout } from './PortalLayout';

export function PatientPortal({ user }: { user: Account }) {
  const { data, act } = usePortal();
  const patient = usePatient(user.patientId);
  const view = patientView(data, user);
  const today = todayISO();

  const take = (medicationId: string) =>
    act('Logged medication intake', (d) => ({ ...d, intakes: [...d.intakes, { id: uid(), medicationId, patientId: user.patientId!, date: today }] }), user.patientId);

  const results = (
    <Table
      rows={[...view.labs].sort((a, b) => b.date.localeCompare(a.date))}
      empty="No results shared with you yet. Your care team releases them after review."
      cols={[
        { head: 'Date', cell: (l) => formatDate(l.date) },
        { head: 'Test', cell: (l) => l.test },
        { head: 'Result', cell: (l) => <strong>{l.value} {l.unit}</strong> },
      ]}
    />
  );

  const home = (
    <div className="stack">
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} subtitle={patient?.nextAppointment ? `Next appointment: ${formatDate(patient.nextAppointment)}` : 'No appointment booked.'} />
      <Card title="Today’s medication">
        {view.medications.length === 0 ? <p className="muted">No medication planned.</p> : (
          <div className="stack">
            {view.medications.map((m) => {
              const done = view.intakes.some((i) => i.medicationId === m.id && i.date === today);
              return (
                <div key={m.id} className="row gap-m wrap">
                  <div><strong>{m.drug} {m.dose}</strong><div className="muted small">{m.instructions}</div></div>
                  <span className="spacer" />
                  {done ? <Tag tone="green">Taken today</Tag> : <Button onClick={() => take(m.id)} aria-label={`Mark ${m.drug} as taken`}>Mark as taken</Button>}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <Card title="Latest results">{results}</Card>
    </div>
  );

  const treatment = (
    <div className="stack">
      <PageHeader title="My treatment" />
      {view.therapies.length === 0 && <Empty title="No treatment recorded.">Your care team adds your treatment here.</Empty>}
      {view.therapies.map((t) => (
        <Card key={t.id} title={t.type} subtitle={`Started ${formatDate(t.startDate)}`} actions={<Tag tone="brand">{t.status}</Tag>}>
          {t.outcome && <p><strong>Outcome:</strong> {t.outcome}</p>}
          <Table
            rows={view.events.filter((e) => e.therapyId === t.id).sort((a, b) => b.date.localeCompare(a.date))}
            empty="No updates shared yet."
            cols={[{ head: 'Date', cell: (e) => formatDate(e.date) }, { head: 'Step', cell: (e) => e.title }]}
          />
        </Card>
      ))}
    </div>
  );

  return (
    <PortalLayout
      nav={[{ to: '/patient', label: 'Home', end: true }, { to: '/patient/treatment', label: 'Treatment' }, { to: '/patient/results', label: 'Results' }, { to: '/patient/guide', label: 'Guide' }]}
      footer="Questions about your results or medication? Contact your clinic. In an emergency call 112."
    >
      <Routes>
        <Route index element={home} />
        <Route path="treatment" element={treatment} />
        <Route path="results" element={<div className="stack"><PageHeader title="My results" /><Card>{results}</Card></div>} />
        <Route path="guide" element={patient ? <div className="stack"><PageHeader title="Guide" /><EducationTab patient={patient} /></div> : <Empty title="No guide available." />} />
        <Route path="*" element={<Navigate to="/patient" replace />} />
      </Routes>
    </PortalLayout>
  );
}
