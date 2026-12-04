// Staff view of a patient's fertility therapies: courses, results release, medication and internal notes.
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { PortalData, TherapyType } from '../auth/access';
import { usePortal } from '../auth/portal';
import { formatDate, todayISO } from '../core/clinical';
import { uid } from '../core/store';
import type { Patient } from '../core/types';
import { Button, Card, Field, Grid, Input, Select, Table, Tag, TextArea } from '../ui';

const TYPES: TherapyType[] = ['Ovulation induction', 'IUI', 'IVF', 'ICSI', 'Frozen embryo transfer', 'Egg freezing'];

export function TherapyTab({ patient: p }: { patient: Patient }) {
  const { data, user, act } = usePortal();
  const [type, setType] = useState<TherapyType>('IVF');
  const [lab, setLab] = useState({ test: '', value: '', unit: '' });
  const [note, setNote] = useState('');
  const own = <T extends { patientId: string }>(rows: T[]) => rows.filter((r) => r.patientId === p.id);
  const change = (action: string, fn: (d: PortalData) => PortalData) => act(action, fn, p.id);

  const status = (released: boolean, release: () => void, label: string) =>
    released ? <Tag tone="green">Shared with patient</Tag> : <Button onClick={release} aria-label={`Release ${label} to patient`}>Release to patient</Button>;

  const addTherapy = () =>
    change(`Started therapy: ${type}`, (d) => ({ ...d, therapies: [...d.therapies, { id: uid(), patientId: p.id, type, status: 'active', startDate: todayISO(), outcomeReleased: false }] }));
  const addLab = (e: FormEvent) => {
    e.preventDefault();
    if (!lab.test.trim() || !lab.value.trim()) return;
    change('Added lab result', (d) => ({ ...d, labs: [...d.labs, { id: uid(), patientId: p.id, ...lab, date: todayISO(), released: false }] }));
    setLab({ test: '', value: '', unit: '' });
  };
  const addNote = () => {
    change('Added internal note', (d) => ({ ...d, notes: [{ id: uid(), patientId: p.id, authorId: user!.id, date: todayISO(), text: note.trim() }, ...d.notes] }));
    setNote('');
  };

  return (
    <div className="stack">
      <Card title="Therapy courses">
        <div className="stack">
          {own(data.therapies).length === 0 && <p className="muted">No therapy recorded.</p>}
          {own(data.therapies).map((t) => (
            <div key={t.id} className="subsection">
              <div className="subsection-head wrap">
                <h4>{t.type}</h4><Tag tone="brand">{t.status}</Tag><span className="muted small">from {formatDate(t.startDate)}</span>
              </div>
              {t.outcome && (
                <div className="row gap-m wrap" style={{ marginBottom: 8 }}>
                  <span>Outcome: <strong>{t.outcome}</strong></span>
                  {status(t.outcomeReleased, () => change('Released therapy outcome', (d) => ({ ...d, therapies: d.therapies.map((x) => (x.id === t.id ? { ...x, outcomeReleased: true } : x)) })), 'outcome')}
                </div>
              )}
              <Table
                rows={data.events.filter((e) => e.therapyId === t.id)}
                empty="No steps recorded."
                cols={[
                  { head: 'Date', cell: (e) => formatDate(e.date) },
                  { head: 'Step', cell: (e) => e.title },
                  { head: 'Patient access', cell: (e) => status(e.released, () => change('Released therapy step', (d) => ({ ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, released: true } : x)) })), e.title) },
                ]}
              />
            </div>
          ))}
          <div className="row gap-s wrap">
            <Select aria-label="Therapy type" value={type} onChange={(e) => setType(e.target.value as TherapyType)} style={{ width: 'auto' }}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </Select>
            <Button onClick={addTherapy}>Start therapy course</Button>
          </div>
        </div>
      </Card>

      <Card title="Lab results" subtitle="The patient sees a result only after you release it.">
        <div className="stack">
          <Table
            rows={own(data.labs)}
            empty="No results yet."
            cols={[
              { head: 'Date', cell: (l) => formatDate(l.date) },
              { head: 'Test', cell: (l) => l.test },
              { head: 'Result', cell: (l) => <strong>{l.value} {l.unit}</strong> },
              { head: 'Patient access', cell: (l) => status(l.released, () => change('Released lab result', (d) => ({ ...d, labs: d.labs.map((x) => (x.id === l.id ? { ...x, released: true } : x)) })), l.test) },
            ]}
          />
          <form onSubmit={addLab} className="stack-s">
            <Grid cols={3}>
              <Field label="Test"><Input value={lab.test} onChange={(e) => setLab({ ...lab, test: e.target.value })} /></Field>
              <Field label="Value"><Input value={lab.value} onChange={(e) => setLab({ ...lab, value: e.target.value })} /></Field>
              <Field label="Unit"><Input value={lab.unit} onChange={(e) => setLab({ ...lab, unit: e.target.value })} /></Field>
            </Grid>
            <div><Button type="submit" disabled={!lab.test.trim() || !lab.value.trim()}>Add result</Button></div>
          </form>
        </div>
      </Card>

      <Card title="Medication">
        <Table
          rows={own(data.medications)}
          empty="No medication planned."
          cols={[
            { head: 'Drug', cell: (m) => <div><strong>{m.drug} {m.dose}</strong><div className="muted small">{m.instructions}</div></div> },
            { head: 'Taken today', cell: (m) => (data.intakes.some((i) => i.medicationId === m.id && i.date === todayISO()) ? <Tag tone="green">Yes</Tag> : <span className="muted">Not logged</span>) },
          ]}
        />
      </Card>

      <Card title="Internal notes" subtitle="Staff only. Never shown to the patient.">
        <div className="stack-s">
          {own(data.notes).map((n) => (
            <div key={n.id}><div>{n.text}</div><div className="muted small">{data.accounts.find((a) => a.id === n.authorId)?.name} · {formatDate(n.date)}</div></div>
          ))}
          <TextArea aria-label="New internal note" value={note} onChange={(e) => setNote(e.target.value)} />
          <div><Button onClick={addNote} disabled={!note.trim()}>Add note</Button></div>
        </div>
      </Card>
    </div>
  );
}
