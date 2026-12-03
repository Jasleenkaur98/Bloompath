// Dating card: GA, trimester, EDD, 40-week progress bar, and inline "Change dating" editor.
import { useState } from 'react';
import type { DatingMethod, Patient, PregnancyData } from '../../core/types';
import { useStore } from '../../core/store';
import {
  applicableScreenings, computeEdd, daysBetween, eddFromLmp, eddFromScan, formatDate, formatGA, gaFromEdd, todayISO, trimester,
} from '../../core/clinical';
import { Button, Card, Field, Grid, Input, Note, Segmented, Tag } from '../../ui';
import { DATING_LABEL } from './helpers';

const TOTAL_DAYS = 294; // bar runs to 42+0

export function ProgressBar({ patient, totalDays }: { patient: Patient; totalDays: number }) {
  const pct = (d: number) => `${Math.max(0, Math.min(100, (d / TOTAL_DAYS) * 100))}%`;
  const segs = [
    { from: 0, to: 98, label: 'Trimester 1 (to 13+6)', bg: 'var(--brand-tint)' },
    { from: 98, to: 196, label: 'Trimester 2 (14–27+6)', bg: 'var(--brand-tint-2)' },
    { from: 196, to: 280, label: 'Trimester 3 (28–40)', bg: 'var(--brand-tint-3)' },
    { from: 280, to: 294, label: 'Post-dates', bg: 'var(--surface-2)' },
  ];
  const ticks = applicableScreenings(patient);
  return (
    <div aria-label="Pregnancy progress" style={{ margin: '14px 0 4px' }}>
      <div style={{ position: 'relative', height: 22, borderRadius: 6, overflow: 'hidden', display: 'flex' }}>
        {segs.map((s) => (
          <div key={s.label} title={s.label} style={{ width: pct(s.to - s.from), background: s.bg }} />
        ))}
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct(totalDays), background: 'rgba(14,116,144,.3)' }} />
        <div style={{ position: 'absolute', left: pct(totalDays), top: 0, bottom: 0, width: 3, marginLeft: -1, background: 'var(--ink)' }} />
      </div>
      <div style={{ position: 'relative', height: 14 }}>
        {ticks.map((s) => (
          <span key={s.id} title={`${s.name} (weeks ${s.fromWeek}–${s.toWeek})`}
            style={{ position: 'absolute', left: pct(s.fromWeek * 7), top: 0, width: 2, height: 8, background: 'var(--brand)', opacity: 0.6 }} />
        ))}
      </div>
      <div className="row small muted" style={{ position: 'relative', height: 16 }}>
        {[0, 14, 28, 40].map((w) => (
          <span key={w} style={{ position: 'absolute', left: pct(w * 7), transform: w ? 'translateX(-50%)' : undefined }}>{w}w</span>
        ))}
      </div>
      <p className="muted small" style={{ marginTop: 4 }}>Dark line = today. Small ticks mark when screenings start (hover for details).</p>
    </div>
  );
}

interface Draft { method: DatingMethod; lmp: string; cycle: string; scanDate: string; scanW: string; scanD: string; transfer: string; embryoDay: '3' | '5' }

const toDraft = (p: PregnancyData): Draft => ({
  method: p.datingMethod,
  lmp: p.lmp ?? '',
  cycle: String(p.cycleLength || 28),
  scanDate: p.scanDate ?? '',
  scanW: p.scanGaDays != null ? String(Math.floor(p.scanGaDays / 7)) : '',
  scanD: p.scanGaDays != null ? String(p.scanGaDays % 7) : '0',
  transfer: p.ivfTransferDate ?? '',
  embryoDay: String(p.ivfEmbryoDay ?? 5) as '3' | '5',
});

const fromDraft = (p: PregnancyData, d: Draft): PregnancyData => {
  const scanGaDays = d.scanW === '' ? undefined : Number(d.scanW) * 7 + Number(d.scanD || 0);
  return {
    ...p,
    datingMethod: d.method,
    lmp: d.lmp || undefined,
    cycleLength: Number(d.cycle) || 28,
    scanDate: d.scanDate || undefined,
    scanGaDays,
    ivfTransferDate: d.transfer || undefined,
    ivfEmbryoDay: d.embryoDay === '3' ? 3 : 5,
  };
};

export function DatingEditor({ patient, onDone, primary }: { patient: Patient; onDone?: () => void; primary?: boolean }) {
  const { updatePatient } = useStore();
  const [d, setD] = useState<Draft>(() => toDraft(patient.pregnancy));
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const next = fromDraft(patient.pregnancy, d);
  // Only use the method the user chose (no fallback to an old stored EDD).
  const preview = d.method === 'lmp' && !next.lmp ? undefined : computeEdd({ ...next, edd: undefined, ...(d.method !== 'lmp' ? { lmp: undefined } : {}) });
  const today = todayISO();
  const previewGa = preview ? gaFromEdd(preview, today) : undefined;

  // Re-dating check: first-trimester scan vs LMP.
  let discrepancy: number | undefined;
  if (d.method === 'scan' && next.lmp && next.scanDate && next.scanGaDays != null && next.scanGaDays < 14 * 7) {
    discrepancy = Math.abs(daysBetween(eddFromLmp(next.lmp, next.cycleLength), eddFromScan(next.scanDate, next.scanGaDays)));
  }

  const save = () => {
    if (!preview) return;
    updatePatient(patient.id, (x) => ({ ...x, pregnancy: { ...fromDraft(x.pregnancy, d), edd: preview } }));
    onDone?.();
  };

  return (
    <div className="stack-s">
      <Field label="How is this pregnancy dated?">
        <Segmented value={d.method} onChange={(v) => setD({ ...d, method: v })}
          options={[{ value: 'lmp', label: 'Last period (LMP)' }, { value: 'scan', label: 'Ultrasound' }, { value: 'ivf', label: 'IVF transfer' }]} />
      </Field>
      {d.method === 'lmp' && (
        <Grid cols={3}>
          <Field label="First day of last period (LMP)"><Input type="date" value={d.lmp} max={today} onChange={set('lmp')} /></Field>
          <Field label="Usual cycle length (days)" help="Due date moves by (cycle length − 28) days."><Input type="number" min={21} max={45} value={d.cycle} onChange={set('cycle')} /></Field>
        </Grid>
      )}
      {d.method === 'scan' && (
        <Grid cols={3}>
          <Field label="Scan date"><Input type="date" value={d.scanDate} max={today} onChange={set('scanDate')} /></Field>
          <Field label="Gestational age at scan (GA)" help="From crown–rump length (CRL), best between 10+0 and 13+6 weeks.">
            <div className="row gap-s">
              <Input type="number" min={5} max={42} placeholder="weeks" value={d.scanW} onChange={set('scanW')} aria-label="weeks" />
              <span>+</span>
              <Input type="number" min={0} max={6} placeholder="days" value={d.scanD} onChange={set('scanD')} aria-label="days" />
            </div>
          </Field>
          <Field label="Last period (LMP), optional" help="Used only to compare with the scan."><Input type="date" value={d.lmp} max={today} onChange={set('lmp')} /></Field>
        </Grid>
      )}
      {d.method === 'ivf' && (
        <Grid cols={3}>
          <Field label="Embryo transfer date"><Input type="date" value={d.transfer} onChange={set('transfer')} /></Field>
          <Field label="Embryo age at transfer">
            <Segmented value={d.embryoDay} onChange={(v) => setD({ ...d, embryoDay: v })} options={[{ value: '3', label: 'Day 3' }, { value: '5', label: 'Day 5 (blastocyst)' }]} />
          </Field>
        </Grid>
      )}
      <Note>
        {d.method === 'ivf'
          ? 'IVF dating from the transfer date is the most accurate; do not re-date by scan.'
          : 'Common practice: if a first-trimester scan differs from LMP dating by more than 5–7 days, re-date the pregnancy by the scan.'}
      </Note>
      {discrepancy != null && (
        discrepancy > 7
          ? <Note tone="warn">Scan and LMP differ by {discrepancy} days: re-dating by scan is appropriate (scan dating selected).</Note>
          : discrepancy > 5
            ? <Note tone="warn">Scan and LMP differ by {discrepancy} days (borderline 5–7 days): follow local policy.</Note>
            : <Note>Scan and LMP differ by {discrepancy} day{discrepancy === 1 ? '' : 's'}: within range, LMP dating would also be acceptable.</Note>
      )}
      <div className="row gap-s wrap">
        <span>Due date (EDD) preview:</span>
        {preview ? <><strong>{formatDate(preview)}</strong>{previewGa && <Tag tone="brand">Today {formatGA(previewGa)}</Tag>}</> : <span className="muted">enter the dates above</span>}
        <span className="spacer" />
        {onDone && <Button variant="ghost" onClick={onDone}>Cancel</Button>}
        <Button variant={primary ? 'primary' : 'secondary'} disabled={!preview} onClick={save}>Save dating</Button>
      </div>
    </div>
  );
}

export function DatingCard({ patient }: { patient: Patient }) {
  const [editing, setEditing] = useState(false);
  const p = patient.pregnancy;
  const edd = p.edd ?? computeEdd(p);
  if (!edd) return null;
  const today = todayISO();
  const ga = gaFromEdd(edd, today);
  const toGo = daysBetween(today, edd);
  const tri = trimester(ga.weeks);
  return (
    <Card title="Pregnancy dating" subtitle={`Dated by ${DATING_LABEL[p.datingMethod]}`}
      actions={!editing && <Button variant="ghost" onClick={() => setEditing(true)}>Change dating</Button>}>
      <div className="row gap-m wrap" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="muted small">Gestational age (GA)</div>
          <div style={{ fontSize: 31, fontWeight: 700, color: 'var(--brand)', lineHeight: 1.15, fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>Week {formatGA(ga)}</div>
        </div>
        <Tag tone="brand">Trimester {tri}</Tag>
        <div className="spacer" />
        <div>
          <div className="muted small">Due date (EDD)</div>
          <strong className="display" style={{ fontSize: 20 }}>{formatDate(edd)}</strong>
        </div>
        <div>
          <div className="muted small">{toGo >= 0 ? 'Days to go' : 'Days past due'}</div>
          <strong className="display" style={{ fontSize: 20 }}>{Math.abs(toGo)}</strong>
        </div>
      </div>
      <ProgressBar patient={patient} totalDays={ga.totalDays} />
      {editing && (
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, marginTop: 8 }}>
          <DatingEditor patient={patient} onDone={() => setEditing(false)} />
        </div>
      )}
    </Card>
  );
}
