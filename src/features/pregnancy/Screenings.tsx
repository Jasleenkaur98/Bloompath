// Screening & visit schedule: status per screening, mark done / undo, next routine visit suggestion.
import { useState } from 'react';
import type { Patient } from '../../core/types';
import type { Screening, ScreeningStatus } from '../../core/clinical';
import { addDays, applicableScreenings, formatDate, patientGA, screeningStatus, todayISO, visitIntervalWeeks, daysBetween } from '../../core/clinical';
import { useStore } from '../../core/store';
import { Button, Card, Input, Note, Table, Tag } from '../../ui';

const TONE: Record<ScreeningStatus, 'green' | 'amber' | 'red' | 'neutral'> = { done: 'green', due: 'amber', overdue: 'red', upcoming: 'neutral', missed: 'neutral' };
const LABEL: Record<ScreeningStatus, string> = { done: 'Done', due: 'Due now', overdue: 'Overdue', upcoming: 'Upcoming', missed: 'Window passed (optional)' };

export function NextVisit({ patient }: { patient: Patient }) {
  const last = [...patient.pregnancy.visits].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!last) return <Note>No visits recorded yet. Suggested next step: record the booking visit.</Note>;
  const weeks = visitIntervalWeeks(last.gaWeeks);
  const next = addDays(last.date, weeks * 7);
  const late = daysBetween(next, todayISO()) > 0;
  return (
    <Note tone={late ? 'warn' : 'info'}>
      Next routine visit: <strong>{formatDate(next)}</strong> ({weeks === 1 ? 'weekly' : `every ${weeks} weeks`} at week {last.gaWeeks}; last visit {formatDate(last.date)}).
      {late && ' This date has passed: book a visit.'}
      {patient.nextAppointment && <> Booked appointment: {formatDate(patient.nextAppointment)}.</>}
    </Note>
  );
}

export function ScreeningSchedule({ patient }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const ga = patientGA(patient);
  const [marking, setMarking] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [showAll, setShowAll] = useState(false);
  const done = patient.pregnancy.screeningsDone;

  // By default show what needs doing now plus the next two coming up; finished and past ones are one click away.
  const everything = applicableScreenings(patient);
  const statusOf = (s: Screening) => screeningStatus(s, patient, ga?.weeks);
  const now = everything.filter((s) => ['due', 'overdue'].includes(statusOf(s)));
  const soon = everything.filter((s) => statusOf(s) === 'upcoming').slice(0, 2);
  const rows = showAll ? everything : [...now, ...soon];
  const hidden = everything.length - (now.length + soon.length);

  const save = (id: string) => {
    updatePatient(patient.id, (x) => ({ ...x, pregnancy: { ...x.pregnancy, screeningsDone: { ...x.pregnancy.screeningsDone, [id]: date } } }));
    setMarking(null);
  };
  const undo = (id: string) =>
    updatePatient(patient.id, (x) => {
      const { [id]: _removed, ...rest } = x.pregnancy.screeningsDone;
      return { ...x, pregnancy: { ...x.pregnancy, screeningsDone: rest } };
    });

  return (
    <Card
      title="Tests and screenings"
      subtitle="Based on the German maternity guidelines, simplified."
      actions={hidden > 0 && <Button variant="ghost" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show only what is next' : `Show all (${hidden} more)`}</Button>}
    >
      <div className="stack-s">
        <Table<Screening>
          rows={rows}
          empty="Nothing due right now."
          cols={[
            { head: 'Weeks', cell: (s) => <span className="num">{s.fromWeek}–{s.toWeek}</span> },
            { head: 'Test', cell: (s) => <div><strong>{s.name}</strong><div className="muted small">{s.detail}</div></div> },
            { head: 'Status', cell: (s) => { const st = statusOf(s); return <Tag tone={TONE[st]}>{done[s.id] ? `Done ${formatDate(done[s.id])}` : LABEL[st]}</Tag>; } },
            {
              head: '', cell: (s) => done[s.id]
                ? <Button variant="ghost" onClick={() => undo(s.id)}>Undo</Button>
                : marking === s.id
                  ? <div className="row gap-s">
                      <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} aria-label="Date done" style={{ width: 150 }} />
                      <Button onClick={() => save(s.id)} disabled={!date}>Save</Button>
                      <Button variant="ghost" onClick={() => setMarking(null)}>Cancel</Button>
                    </div>
                  : <Button onClick={() => { setDate(todayISO()); setMarking(s.id); }}>Mark done</Button>,
            },
          ]}
        />
      </div>
    </Card>
  );
}
