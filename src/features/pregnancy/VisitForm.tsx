// Record a visit: inline form with live traffic-light flags and an alert preview.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Patient, Visit } from '../../core/types';
import { bmi, formatGA, gaFromEdd, todayISO } from '../../core/clinical';
import { uid, useStore } from '../../core/store';
import { Button, Card, Checkbox, FlagBadge, Field, Grid, Input, Note, Segmented, TextArea, Tag, num } from '../../ui';
import type { FlagInfo } from './helpers';
import { SYMPTOMS, bpInfo, fhInfo, fhrInfo, glucoseInfo, hbInfo, movementInfo, previewAlerts, proteinInfo } from './helpers';

type Protein = NonNullable<Visit['urineProtein']>;
type Movement = NonNullable<Visit['fetalMovement']>;

export function LiveFlag({ info }: { info?: FlagInfo }) {
  if (!info) return null;
  return (
    <span className="row gap-s small" style={{ alignItems: 'flex-start' }}>
      <FlagBadge flag={info.flag} />
      <span className="muted">{info.reason}</span>
    </span>
  );
}

const FieldWithFlag = ({ label, help, info, children }: { label: string; help?: ReactNode; info?: FlagInfo; children: ReactNode }) => (
  <div className="stack-s" style={{ gap: 4 }}>
    <Field label={label} help={help}>{children}</Field>
    <LiveFlag info={info} />
  </div>
);

export function VisitForm({ patient, edd, onClose }: { patient: Patient; edd: string; onClose: () => void }) {
  const { updatePatient } = useStore();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const [weight, setWeight] = useState('');
  const [protein, setProtein] = useState<Protein>('neg');
  const [fh, setFh] = useState('');
  const [fhr, setFhr] = useState('');
  const [move, setMove] = useState<Movement>('n/a');
  const [glucose, setGlucose] = useState('');
  const [hb, setHb] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [by, setBy] = useState('');

  const ga = date ? gaFromEdd(edd, date) : undefined;
  const gaWeeks = ga ? Math.max(0, ga.weeks) : 0;

  const visit: Visit = {
    id: uid(),
    date,
    gaWeeks,
    systolic: num(sys),
    diastolic: num(dia),
    weightKg: num(weight),
    urineProtein: protein,
    fundalHeightCm: num(fh),
    fetalHeartRate: num(fhr),
    fetalMovement: move,
    glucoseFasting: num(glucose),
    hb: num(hb),
    symptoms,
    notes: notes.trim(),
    by: by.trim(),
  };
  const raised = date ? previewAlerts(patient, visit) : [];
  const bpOnlyOne = (sys === '') !== (dia === '');
  const preWeight = patient.weightKg;
  const b = bmi(patient.heightCm, patient.weightKg);

  const save = () => {
    updatePatient(patient.id, (x) => ({ ...x, pregnancy: { ...x.pregnancy, visits: [...x.pregnancy.visits, visit] } }));
    onClose();
  };
  const toggle = (id: string, on: boolean) => setSymptoms((s) => (on ? [...s, id] : s.filter((x) => x !== id)));

  return (
    <Card title="Record a visit" subtitle="Leave fields empty if not measured. Flags update as you type.">
      <div className="stack">
        <Grid cols={3}>
          <Field label="Visit date"><Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Gestational age (GA)" help="Calculated from the due date (EDD).">
            <div style={{ paddingTop: 6 }}>{ga ? <Tag tone="brand">Week {formatGA(ga)}</Tag> : <span className="muted">Pick a date</span>}</div>
          </Field>
          <Field label="Recorded by"><Input value={by} placeholder="e.g. Midwife K. Braun" onChange={(e) => setBy(e.target.value)} /></Field>
        </Grid>

        <Grid cols={3}>
          <FieldWithFlag label="Blood pressure (BP), mmHg" info={bpInfo(num(sys), num(dia))} help={bpOnlyOne ? 'Enter both systolic and diastolic.' : undefined}>
            <div className="row gap-s">
              <Input type="number" inputMode="numeric" placeholder="systolic" aria-label="Systolic" value={sys} onChange={(e) => setSys(e.target.value)} />
              <span>/</span>
              <Input type="number" inputMode="numeric" placeholder="diastolic" aria-label="Diastolic" value={dia} onChange={(e) => setDia(e.target.value)} />
            </div>
          </FieldWithFlag>
          <FieldWithFlag label="Weight (kg)"
            help={num(weight) != null && preWeight ? `${num(weight)! - preWeight >= 0 ? '+' : ''}${(num(weight)! - preWeight).toFixed(1)} kg since pre-pregnancy (${preWeight} kg${b ? `, BMI ${b}` : ''}).` : undefined}>
            <Input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </FieldWithFlag>
          <FieldWithFlag label="Urine protein (dipstick)" info={proteinInfo(protein)}>
            <Segmented value={protein} onChange={setProtein}
              options={[{ value: 'neg', label: 'neg' }, { value: 'trace', label: 'trace' }, { value: '1+', label: '1+' }, { value: '2+', label: '2+' }, { value: '3+', label: '3+' }]} />
          </FieldWithFlag>
          <FieldWithFlag label="Fundal height (cm)" help="After 24 weeks usually ≈ weeks ±2 cm." info={fhInfo(num(fh), gaWeeks)}>
            <Input type="number" step="0.5" value={fh} onChange={(e) => setFh(e.target.value)} />
          </FieldWithFlag>
          <FieldWithFlag label="Fetal heart rate (FHR), bpm" help="Normal 110–160 bpm." info={fhrInfo(num(fhr))}>
            <Input type="number" value={fhr} onChange={(e) => setFhr(e.target.value)} />
          </FieldWithFlag>
          <FieldWithFlag label="Fetal movements" help="Usually felt from 16–24 weeks." info={movementInfo(move, gaWeeks)}>
            <Segmented value={move} onChange={setMove} options={[{ value: 'normal', label: 'Normal' }, { value: 'reduced', label: 'Reduced' }, { value: 'n/a', label: 'n/a' }]} />
          </FieldWithFlag>
          <FieldWithFlag label="Fasting glucose (mmol/L), optional" info={glucoseInfo(num(glucose))}>
            <Input type="number" step="0.1" value={glucose} onChange={(e) => setGlucose(e.target.value)} />
          </FieldWithFlag>
          <FieldWithFlag label="Haemoglobin (Hb, g/dL), optional" info={hbInfo(num(hb))}>
            <Input type="number" step="0.1" value={hb} onChange={(e) => setHb(e.target.value)} />
          </FieldWithFlag>
        </Grid>

        <div>
          <div className="field-label">Symptoms reported</div>
          <Grid cols={3}>
            {SYMPTOMS.map((s) => <Checkbox key={s.id} label={s.label} checked={symptoms.includes(s.id)} onChange={(v) => toggle(s.id, v)} />)}
          </Grid>
        </div>

        <Field label="Notes" wide><TextArea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything else worth handing over." /></Field>

        {raised.length > 0 ? (
          <Note tone="warn">
            <strong>This visit will raise:</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {raised.map((a, i) => (
                <li key={i}><FlagBadge flag={a.level} /> <strong>{a.title}</strong>: {a.reason} <em>Suggested next step: {a.action}</em></li>
              ))}
            </ul>
          </Note>
        ) : (
          <Note>This visit will raise no alerts.</Note>
        )}

        <div className="row gap-s">
          <span className="spacer" />
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!date || bpOnlyOne || !ga || ga.totalDays < 0}>Save visit</Button>
        </div>
      </div>
    </Card>
  );
}
