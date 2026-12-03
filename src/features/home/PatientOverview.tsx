import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../core/store';
import type { Flag, Patient, Stage } from '../../core/types';
import {
  applicableScreenings, bmi, bmiCategory, bpFlag, computeAlerts, daysBetween, fhrFlag, formatDate, formatGA,
  glucoseFlag, hbFlag, patientGA, proteinFlag, screeningStatus, todayISO, trimester, visitIntervalWeeks,
} from '../../core/clinical';
import { Button, Card, Empty, FlagBadge, Grid, Note, STAGE_LABEL, StageBadge, Tag, TextArea } from '../../ui';
import { dayPostpartum } from './helpers';

const NEXT_STAGE: Partial<Record<Stage, Stage>> = { conceive: 'pregnancy', pregnancy: 'birth', birth: 'postpartum', postpartum: 'closed' };

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="row gap-s" style={{ justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid var(--line-soft)' }}>
    <span className="muted small">{label}</span>
    <span style={{ textAlign: 'right' }}>{children}</span>
  </div>
);

const VitalRow = ({ label, value, flag, reason }: { label: string; value: string; flag: Flag; reason: string }) => (
  <div style={{ padding: '6px 0', borderBottom: '1px solid var(--line-soft)' }}>
    <div className="row gap-s">
      <span className="muted small" style={{ minWidth: 150 }}>{label}</span>
      <strong>{value}</strong>
      <div className="spacer" />
      <FlagBadge flag={flag} />
    </div>
    {reason && <div className="muted small">{reason}</div>}
  </div>
);

export function PatientOverview({ patient: p }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const today = todayISO();
  const alerts = computeAlerts(p, today);
  const b = bmi(p.heightCm, p.weightKg);
  const ga = p.stage === 'pregnancy' ? patientGA(p, today) : undefined;
  const edd = p.pregnancy.edd;
  const next = NEXT_STAGE[p.stage];

  const [notes, setNotes] = useState(p.notes);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const dirty = notes !== p.notes;
  const saveNotes = () => {
    updatePatient(p.id, (x) => ({ ...x, notes }));
    setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
  };

  const moveStage = () => {
    if (!next) return;
    const extra =
      next === 'pregnancy' ? '\n\nNext: open "Edit details" to enter the dating (LMP, scan or IVF transfer) so the due date can be calculated.'
      : next === 'postpartum' ? '\n\nMake sure the birth record (date, mode, blood loss) is complete.'
      : next === 'closed' ? '\n\nUse this after the 6-week review is done.'
      : '';
    if (confirm(`Move ${p.firstName} from ${STAGE_LABEL[p.stage]} to ${STAGE_LABEL[next]}?${extra}`)) {
      updatePatient(p.id, (x) => ({ ...x, stage: next }));
    }
  };

  const screenings = ga
    ? applicableScreenings(p)
        .map((s) => ({ s, status: screeningStatus(s, p, ga.weeks) }))
        .filter((x) => x.status === 'due' || x.status === 'overdue')
        .sort((a, c) => (a.status === c.status ? a.s.fromWeek - c.s.fromWeek : a.status === 'overdue' ? -1 : 1))
    : [];

  const visit = [...p.pregnancy.visits].sort((a, c) => c.date.localeCompare(a.date))[0];
  const ppDay = dayPostpartum(p);

  return (
    <div className="stack">
      {alerts.length === 0 ? (
        <Note>No alerts. Everything recorded so far is within normal limits.</Note>
      ) : (
        <Card title="Needs attention" flag={alerts[0].level} actions={alerts.length > 3 ? <Link className="small" to={`/patients/${p.id}/risk`}>See all {alerts.length}</Link> : undefined}>
          <div className="stack-s">
            {alerts.slice(0, 3).map((a) => (
              <div key={a.id}>
                <div className="row gap-s"><FlagBadge flag={a.level} /><Link to={`/patients/${p.id}/risk`}><strong>{a.title}</strong></Link></div>
                <div className="muted small">{a.reason}</div>
                <div className="small"><strong>Next step:</strong> {a.action}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Grid cols={2}>
        <Card title="Where she is now" actions={next && <Button onClick={moveStage}>Move to {STAGE_LABEL[next]}</Button>}>
          {p.stage === 'pregnancy' && (
            ga ? (
              <>
                <Row label="Week"><strong>{formatGA(ga)}</strong> (trimester {trimester(ga.weeks)})</Row>
                <Row label="Due date">{formatDate(edd)}</Row>
                <Row label="Days to go">{edd ? (daysBetween(today, edd) >= 0 ? daysBetween(today, edd) : `${-daysBetween(today, edd)} days past due date`) : '—'}</Row>
                <Row label="Routine visits">every {visitIntervalWeeks(ga.weeks)} week{visitIntervalWeeks(ga.weeks) > 1 ? 's' : ''}</Row>
              </>
            ) : (
              <Note tone="warn">No dating yet. <Link to={`/patients/${p.id}/edit`}>Add LMP, scan or IVF date</Link> to calculate the due date.</Note>
            )
          )}
          {(p.stage === 'birth' || p.stage === 'postpartum') && (
            <>
              <Row label="Birth date">{formatDate(p.birth.date)}</Row>
              {ppDay != null && ppDay >= 0 && <Row label="Day after birth">{ppDay}</Row>}
              <Row label="Babies">{p.babies.length || '—'}</Row>
            </>
          )}
          {p.stage === 'conceive' && <Row label="Trying since">{formatDate(p.conceive.tryingSince)}</Row>}
          <Row label="Next appointment">{formatDate(p.nextAppointment)}</Row>
        </Card>

        <Card title="Latest visit" subtitle={visit ? `${formatDate(visit.date)} · week ${visit.gaWeeks}${visit.by ? ` · ${visit.by}` : ''}` : undefined}>
          {!visit ? (
            <p className="muted">No pregnancy visits recorded yet.</p>
          ) : (
            <>
              {visit.systolic != null && visit.diastolic != null && (() => {
                const f = bpFlag(visit.systolic, visit.diastolic);
                return <VitalRow label="Blood pressure" value={`${visit.systolic}/${visit.diastolic} mmHg`} flag={f} reason={f === 'red' ? 'Severe range (160/110 or higher).' : f === 'amber' ? 'Raised (140/90 or higher).' : ''} />;
              })()}
              {visit.urineProtein && (() => {
                const f = proteinFlag(visit.urineProtein);
                return <VitalRow label="Urine protein" value={visit.urineProtein} flag={f} reason={f === 'amber' ? '2+ or more: check protein:creatinine ratio and BP.' : ''} />;
              })()}
              {visit.glucoseFasting != null && (() => {
                const f = glucoseFlag(visit.glucoseFasting);
                return <VitalRow label="Fasting glucose" value={`${visit.glucoseFasting} mmol/L`} flag={f} reason={f === 'red' ? '7.0 or higher.' : f === 'amber' ? 'At or above the 5.1 threshold for gestational diabetes.' : ''} />;
              })()}
              {visit.hb != null && (() => {
                const f = hbFlag(visit.hb);
                return <VitalRow label="Haemoglobin" value={`${visit.hb} g/dL`} flag={f} reason={f === 'red' ? 'Below 9: significant anaemia.' : f === 'amber' ? 'Below 11: anaemia.' : ''} />;
              })()}
              {visit.fetalHeartRate != null && (() => {
                const f = fhrFlag(visit.fetalHeartRate);
                return <VitalRow label="Baby heart rate" value={`${visit.fetalHeartRate} bpm`} flag={f} reason={f === 'green' ? '' : 'Outside 110–160 bpm.'} />;
              })()}
              {visit.weightKg != null && <Row label="Weight">{visit.weightKg} kg</Row>}
              {visit.fundalHeightCm != null && <Row label="Fundal height">{visit.fundalHeightCm} cm</Row>}
              {visit.symptoms.length > 0 && <Row label="Symptoms">{visit.symptoms.join(', ')}</Row>}
            </>
          )}
        </Card>

        {p.stage === 'pregnancy' && (
          <Card title="Tests due now" subtitle={ga ? `At week ${formatGA(ga)}` : undefined}>
            {!ga ? (
              <p className="muted">Add the pregnancy dating to see which tests are due.</p>
            ) : screenings.length === 0 ? (
              <p className="muted">Nothing due right now.</p>
            ) : (
              <div className="stack-s">
                {screenings.map(({ s, status }) => (
                  <div key={s.id}>
                    <div className="row gap-s"><Tag tone={status === 'overdue' ? 'amber' : 'brand'}>{status === 'overdue' ? 'Overdue' : 'Due'}</Tag><strong>{s.name}</strong></div>
                    <div className="muted small">Weeks {s.fromWeek}–{s.toWeek}</div>
                  </div>
                ))}
                <Link className="small" to={`/patients/${p.id}/pregnancy`}>Record results →</Link>
              </div>
            )}
          </Card>
        )}

        <Card title="About her">
          <Row label="Body mass index">{b != null ? `${b} · ${bmiCategory(b)}` : '—'}</Row>
          <Row label="Pregnancies / births">G{p.pregnancy.gravida} P{p.pregnancy.para}</Row>
          <Row label="Blood group">{p.pregnancy.bloodGroup || 'Not known yet'}</Row>
          <Row label="Insurance">{p.insurance || '—'}</Row>
          <Row label="Partner">{p.partnerName || '—'}</Row>
          <Row label="Phone">{p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : '—'}</Row>
        </Card>
      </Grid>

      <Card title="Notes" subtitle="Free-text notes for the care team.">
        <TextArea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. prefers morning appointments, needs interpreter" />
        <div className="row gap-s" style={{ marginTop: 8 }}>
          <Button onClick={saveNotes} disabled={!dirty}>Save notes</Button>
          {dirty ? <span className="muted small">Unsaved changes</span> : savedAt && <span className="muted small">Saved at {savedAt}</span>}
        </div>
      </Card>
      {alerts.length === 0 && p.stage === 'closed' && <Empty title="Care episode closed.">Reopen by editing the patient's stage.</Empty>}
    </div>
  );
}
