// Visit history table, BP trend chart and weight gain vs IOM guidance.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Flag, Patient, Visit } from '../../core/types';
import { bmi, bpFlag, fhrFlag, formatDate, glucoseFlag, hbFlag, proteinFlag } from '../../core/clinical';
import { useStore } from '../../core/store';
import { Button, Card, Dot, Grid, Note, Stat, Table } from '../../ui';
import { fhInfo, iomRange, symptomLabel } from './helpers';

const W = 640, H = 200, PAD = { l: 36, r: 64, t: 12, b: 28 };

export function BpChart({ visits }: { visits: Visit[] }) {
  const pts = visits.filter((v) => v.systolic != null && v.diastolic != null).sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length < 2) return <p className="muted small">The BP trend appears once two visits with BP are recorded.</p>;
  const last = pts[pts.length - 1];
  const step = Math.ceil(pts.length / 8);
  const vals = pts.flatMap((v) => [v.systolic!, v.diastolic!]);
  const yMin = Math.min(50, ...vals) - 5, yMax = Math.max(160, ...vals) + 5;
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (pts.length - 1);
  const y = (v: number) => PAD.t + ((yMax - v) * (H - PAD.t - PAD.b)) / (yMax - yMin);
  const line = (k: 'systolic' | 'diastolic') => pts.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v[k]!)}`).join(' ');
  const grid = [60, 80, 100, 120, 140, 160].filter((g) => g > yMin && g < yMax);
  return (
    <div>
      <div className="chart-scroll">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Blood pressure over ${pts.length} visits; latest ${last.systolic}/${last.diastolic} mmHg at week ${last.gaWeeks}`} style={{ width: '100%', minWidth: 480, maxWidth: W, display: 'block' }}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(g)} y2={y(g)} stroke="#e2e8f0" />
            <text x={PAD.l - 6} y={y(g) + 4} fontSize="11" textAnchor="end" fill="#475569">{g}</text>
          </g>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(140)} y2={y(140)} stroke="#b91c1c" strokeDasharray="5 4" />
        <text x={W - PAD.r + 6} y={y(140) + 4} fontSize="11" textAnchor="start" fill="#b91c1c">Limit 140</text>
        <line x1={PAD.l} x2={W - PAD.r} y1={y(90)} y2={y(90)} stroke="#a15c07" strokeDasharray="5 4" />
        <text x={W - PAD.r + 6} y={y(90) + 4} fontSize="11" textAnchor="start" fill="#a15c07">Limit 90</text>
        <path d={line('systolic')} fill="none" stroke="#0e7490" strokeWidth="2" />
        <path d={line('diastolic')} fill="none" stroke="#64748b" strokeWidth="2" />
        {pts.map((v, i) => (
          <g key={v.id}>
            <circle cx={x(i)} cy={y(v.systolic!)} r="4" fill="#0e7490"><title>{`${formatDate(v.date)}: ${v.systolic}/${v.diastolic} mmHg (week ${v.gaWeeks})`}</title></circle>
            <circle cx={x(i)} cy={y(v.diastolic!)} r="4" fill="#fff" stroke="#64748b" strokeWidth="2" />
            {(i % step === 0 || i === pts.length - 1) && <text x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" fill="#475569">wk {v.gaWeeks}</text>}
          </g>
        ))}
      </svg>
      </div>
      <div className="row gap-m small muted">
        <span className="row gap-s"><span style={{ width: 14, height: 3, background: '#0e7490', display: 'inline-block' }} />Systolic</span>
        <span className="row gap-s"><span style={{ width: 14, height: 3, background: '#64748b', display: 'inline-block' }} />Diastolic</span>
        <span>Dashed lines: limits of 140 systolic / 90 diastolic mmHg</span>
      </div>
    </div>
  );
}

export function WeightGain({ patient }: { patient: Patient }) {
  const ws = patient.pregnancy.visits.filter((v) => v.weightKg != null).sort((a, b) => a.date.localeCompare(b.date));
  const b = bmi(patient.heightCm, patient.weightKg);
  const iom = iomRange(b);
  const first = ws[0], last = ws[ws.length - 1];
  const sinceFirst = first && last && first !== last ? last.weightKg! - first.weightKg! : undefined;
  const sincePre = last && patient.weightKg ? last.weightKg! - patient.weightKg : undefined;
  const fmt = (n?: number) => (n == null ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(1)} kg`);
  return (
    <div className="stack-s">
      <Grid cols={3}>
        <Stat label="Gain since first visit" value={fmt(sinceFirst)} hint={first && sinceFirst != null ? `from ${first.weightKg} kg (week ${first.gaWeeks}) to ${last.weightKg} kg (week ${last.gaWeeks})` : 'Needs two visits with weight.'} />
        <Stat label="Gain since pre-pregnancy" value={fmt(sincePre)} hint={patient.weightKg ? `Pre-pregnancy ${patient.weightKg} kg` : 'Add pre-pregnancy weight in patient details.'} />
        <Stat label="Recommended total gain (IOM)" value={iom ? `${iom.min}–${iom.max} kg` : '—'} hint={iom ? `Pre-pregnancy BMI ${b} (${iom.label})` : 'Needs height and pre-pregnancy weight.'} />
      </Grid>
      {patient.pregnancy.fetuses > 1 && <Note tone="warn">These ranges are for a single baby; recommended gain is higher for twins.</Note>}
      {iom && sincePre != null && sincePre > iom.max && <Note tone="warn">Gain is already above the recommended total for the whole pregnancy. Suggested next step: discuss diet and activity.</Note>}
    </div>
  );
}

function Line({ label, value, flag }: { label: string; value: ReactNode; flag?: Flag }) {
  return (
    <div className="row gap-s small" style={{ whiteSpace: 'nowrap' }}>
      {flag && flag !== 'green' && <Dot flag={flag} />}
      <span className="muted">{label}</span> {value}
    </div>
  );
}

const SHOWN = 3;

export function VisitHistory({ patient }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const [all, setAll] = useState(false);
  const visits = [...patient.pregnancy.visits].sort((a, b) => b.date.localeCompare(a.date));
  const shown = all ? visits : visits.slice(0, SHOWN);
  const del = (v: Visit) => {
    if (!window.confirm(`Delete the visit on ${formatDate(v.date)}? This cannot be undone.`)) return;
    updatePatient(patient.id, (x) => ({ ...x, pregnancy: { ...x.pregnancy, visits: x.pregnancy.visits.filter((y) => y.id !== v.id) } }));
  };
  const none = <span className="muted">—</span>;
  return (
    <Card
      title="Past visits"
      subtitle={`${visits.length} visit${visits.length === 1 ? '' : 's'}, newest first`}
      actions={visits.length > SHOWN && <Button variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show latest 3' : `Show all ${visits.length}`}</Button>}
    >
      <div className="stack">
        <Table<Visit>
          rows={shown}
          empty="No visits recorded yet. Use “Record a visit” above."
          cols={[
            { head: 'Visit', cell: (v) => <div><strong style={{ whiteSpace: 'nowrap' }}>{formatDate(v.date)}</strong><div className="muted small">Week {v.gaWeeks}{v.by ? ` · ${v.by}` : ''}</div></div> },
            { head: 'Blood pressure', cell: (v) => v.systolic != null && v.diastolic != null ? <span className="row gap-s" style={{ whiteSpace: 'nowrap' }}><Dot flag={bpFlag(v.systolic, v.diastolic)} />{v.systolic}/{v.diastolic}</span> : none },
            { head: 'Weight', cell: (v) => (v.weightKg != null ? `${v.weightKg} kg` : none) },
            {
              head: 'Baby',
              cell: (v) => {
                const lines = [
                  v.fundalHeightCm != null && <Line key="fh" label="Fundal height" value={`${v.fundalHeightCm} cm`} flag={fhInfo(v.fundalHeightCm, v.gaWeeks)?.flag} />,
                  v.fetalHeartRate != null && <Line key="fhr" label="Heart rate" value={`${v.fetalHeartRate} bpm`} flag={fhrFlag(v.fetalHeartRate)} />,
                  v.fetalMovement && <Line key="mv" label="Movements" value={v.fetalMovement} flag={v.fetalMovement === 'reduced' ? (v.gaWeeks >= 24 ? 'red' : 'amber') : undefined} />,
                ].filter(Boolean);
                return lines.length ? <div>{lines}</div> : none;
              },
            },
            {
              head: 'Tests',
              cell: (v) => {
                const lines = [
                  v.urineProtein && <Line key="pr" label="Protein" value={v.urineProtein} flag={proteinFlag(v.urineProtein)} />,
                  v.glucoseFasting != null && <Line key="gl" label="Glucose" value={`${v.glucoseFasting} mmol/L`} flag={glucoseFlag(v.glucoseFasting)} />,
                  v.hb != null && <Line key="hb" label="Hb" value={`${v.hb} g/dL`} flag={hbFlag(v.hb)} />,
                ].filter(Boolean);
                return lines.length ? <div>{lines}</div> : none;
              },
            },
            {
              head: 'Notes',
              cell: (v) => (v.symptoms.length || v.notes
                ? <div className="small">{v.symptoms.length > 0 && <div>{v.symptoms.map(symptomLabel).join(', ')}</div>}{v.notes && <div className="muted">{v.notes}</div>}</div>
                : none),
            },
            { head: '', cell: (v) => <Button variant="ghost" onClick={() => del(v)} aria-label={`Delete visit ${v.date}`}>Delete</Button> },
          ]}
        />
        {visits.length > 0 && (
          <>
            <div>
              <h3 style={{ marginBottom: 8 }}>Blood pressure over time</h3>
              <BpChart visits={visits} />
            </div>
            <div>
              <h3 style={{ marginBottom: 8 }}>Weight gain</h3>
              <WeightGain patient={patient} />
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
