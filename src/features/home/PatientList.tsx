import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../../core/store';
import type { Stage } from '../../core/types';
import { computeAlerts, formatDate, formatGA, patientGA, worst } from '../../core/clinical';
import { Button, Card, Dot, Empty, Input, PageHeader, Segmented, StageBadge, Table, Tag } from '../../ui';
import { dayPostpartum, flagRank, fullName } from './helpers';

type StageFilter = 'all' | Exclude<Stage, 'closed'>;

export function PatientList() {
  const { patients } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<StageFilter>('all');

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    return patients
      .filter((p) => stage === 'all' || p.stage === stage)
      .filter((p) => {
        if (!term) return true;
        const text = `${p.firstName} ${p.lastName} ${p.lastName} ${p.firstName} ${p.email}`.toLowerCase();
        return text.includes(term) || (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits));
      })
      .map((p) => {
        const alerts = computeAlerts(p);
        return { p, alerts, flag: worst(...alerts.map((a) => a.level)) };
      })
      .sort((a, b) => flagRank(a.flag) - flagRank(b.flag) || fullName(a.p).localeCompare(fullName(b.p)));
  }, [patients, q, stage]);

  return (
    <div className="stack">
      <PageHeader
        title="Patients"
        subtitle={`${patients.length} patient${patients.length === 1 ? '' : 's'} · most urgent first`}
        actions={<Button variant="primary" onClick={() => navigate('/patients/new')}>New patient</Button>}
      />
      <Card>
        <div className="row gap-m wrap" style={{ marginBottom: 12 }}>
          <div style={{ flex: '1 1 260px', maxWidth: 380 }}>
            <Input type="search" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search patients" />
          </div>
          <Segmented<StageFilter>
            value={stage}
            onChange={setStage}
            options={[
              { value: 'all', label: 'All' },
              { value: 'conceive', label: 'Conceive' },
              { value: 'pregnancy', label: 'Pregnancy' },
              { value: 'birth', label: 'Birth' },
              { value: 'postpartum', label: 'Postpartum' },
            ]}
          />
        </div>
        {rows.length === 0 ? (
          patients.length === 0 ? (
            <Empty title="No patients yet." action={<Button onClick={() => navigate("/patients/new")}>Add the first patient</Button>}>
              Add a patient to start tracking her care.
            </Empty>
          ) : (
            <Empty title="No patients match." action={<Button onClick={() => { setQ(''); setStage('all'); }}>Clear search and filter</Button>}>
              Try another spelling, or check the stage filter.
            </Empty>
          )
        ) : (
          <Table
            rows={rows}
            cols={[
              { head: '', cell: (r) => <Dot flag={r.flag} /> },
              { head: 'Name', cell: (r) => <Link to={`/patients/${r.p.id}`}><strong>{fullName(r.p)}</strong></Link> },
              { head: 'Stage', cell: (r) => <StageBadge stage={r.p.stage} /> },
              {
                head: 'Progress',
                cell: (r) => {
                  if (r.p.stage === 'pregnancy') {
                    const ga = patientGA(r.p);
                    return ga ? `Week ${formatGA(ga)}` : '—';
                  }
                  if (r.p.stage === 'postpartum' || r.p.stage === 'birth') {
                    const d = dayPostpartum(r.p);
                    return d != null && d >= 0 ? `Day ${d} after birth` : '—';
                  }
                  return '—';
                },
              },
              { head: 'Next visit', cell: (r) => formatDate(r.p.nextAppointment) },
              {
                head: 'Alerts',
                cell: (r) => (r.alerts.length ? <Tag tone={r.flag === 'red' ? 'red' : 'amber'}>{r.alerts.length}</Tag> : <span className="muted">None</span>),
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
