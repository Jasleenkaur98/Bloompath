// T2 Conceive: preconception care, natural conception, fertility workup and IVF.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ConceiveData, Patient, PreconceptionChecklist } from '../../core/types';
import { ageYears, eddFromLmp, eddFromTransfer, formatDate, todayISO } from '../../core/clinical';
import { useStore } from '../../core/store';
import { Button, Card, Checkbox, Field, FlagBadge, Grid, Input, Note, STAGE_LABEL, Segmented, TextArea, num } from '../../ui';
import { CHECKLIST, amhFlag, latestCycle, latestTransferCycle, monthsBetween, referralAdvice, spermFlag, tubalFlag } from './logic';
import type { FlagMsg } from './logic';
import { CycleSection } from './CycleSection';
import { IvfSection } from './IvfSection';

function FlagLine({ f }: { f?: FlagMsg }) {
  if (!f) return null;
  return <span className="row gap-s" style={{ alignItems: 'flex-start' }}><FlagBadge flag={f.flag} /><span>{f.text}</span></span>;
}

// ---------- 1. Status ----------
function StatusCard({ p, set, readOnly }: { p: Patient; set: (c: Partial<ConceiveData>) => void; readOnly: boolean }) {
  const today = todayISO();
  const age = ageYears(p.dob);
  const c = p.conceive;
  const advice = referralAdvice(age, c, today);
  const months = c.tryingSince ? monthsBetween(c.tryingSince, today) : undefined;
  return (
    <Card title="Trying to conceive – status" flag={advice.flag}>
      <div className="stack">
        <Grid cols={3}>
          <Field label="Trying since" help="Start of regular unprotected intercourse">
            <Input type="date" value={c.tryingSince ?? ''} max={today} disabled={readOnly} onChange={(e) => set({ tryingSince: e.target.value || undefined })} />
          </Field>
          <div className="stack-s">
            <span className="field-label">Time trying</span>
            <strong className="display" style={{ fontSize: 20 }}>{months != null ? `${months} month${months === 1 ? '' : 's'}` : '—'}</strong>
          </div>
          <div className="stack-s">
            <span className="field-label">Age</span>
            <strong className="display" style={{ fontSize: 20 }}>{age} years</strong>
          </div>
        </Grid>
        <div className="row gap-s wrap"><FlagBadge flag={advice.flag} label={advice.title} /><span>{advice.reason}</span></div>
        <Note>
          When to refer for a fertility workup: after <strong>12 months</strong> of trying if under 35; after <strong>6 months</strong> if 35 or older;
          <strong> straight away</strong> if 40+ or there is a known problem (irregular or absent periods, known tubal problem or endometriosis, known male factor).
        </Note>
      </div>
    </Card>
  );
}

// ---------- 2. Checklist ----------
function ChecklistCard({ p, set, readOnly }: { p: Patient; set: (c: Partial<ConceiveData>) => void; readOnly: boolean }) {
  const cl = p.conceive.checklist;
  const done = CHECKLIST.filter((i) => cl[i.key]).length;
  const pct = Math.round((done / CHECKLIST.length) * 100);
  const toggle = (k: keyof PreconceptionChecklist, v: boolean) => set({ checklist: { ...cl, [k]: v } });
  return (
    <Card title="Preconception checklist" subtitle={`${done} of ${CHECKLIST.length} done. Tick each item once checked with the patient.`} flag={done === CHECKLIST.length ? 'green' : undefined} collapsible defaultOpen={false}>
      <div className="stack-s">
        <div className="row gap-m">
          <strong>{done} of {CHECKLIST.length} done</strong>
          <div style={{ flex: 1, height: 10, background: 'var(--surface-2)', borderRadius: 6, overflow: 'hidden' }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${pct}%`, height: '100%', background: done === CHECKLIST.length ? 'var(--green)' : 'var(--brand)' }} />
          </div>
        </div>
        <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <Grid cols={2}>
            {CHECKLIST.map((i) => <Checkbox key={i.key} checked={cl[i.key]} onChange={(v) => toggle(i.key, v)} label={i.label} help={i.help} />)}
          </Grid>
        </fieldset>
      </div>
    </Card>
  );
}

// ---------- 4. Workup ----------
function WorkupCard({ p, set, readOnly }: { p: Patient; set: (c: Partial<ConceiveData>) => void; readOnly: boolean }) {
  const w = p.conceive.workup;
  const upd = (patch: Partial<ConceiveData['workup']>) => set({ workup: { ...w, ...patch } });
  const flags = [amhFlag(w.amh), spermFlag(w.spermConcentration), tubalFlag(w.tubalPatency)];
  const worstFlag = flags.some((f) => f?.flag === 'red') ? 'red' : flags.some((f) => f?.flag === 'amber') ? 'amber' : flags.some(Boolean) ? 'green' : undefined;
  return (
    <Card title="Fertility workup" subtitle="Key tests for both partners. Enter results; the app flags them." flag={worstFlag} collapsible defaultOpen={flags.some(Boolean)}>
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <div className="stack">
          <Grid cols={3}>
            <Field label="Egg reserve (AMH), ng/mL" help={<>Low (below 1.1) suggests reduced ovarian reserve. <FlagLine f={amhFlag(w.amh)} /></>}>
              <Input type="number" step="0.1" min={0} value={w.amh ?? ''} onChange={(e) => upd({ amh: num(e.target.value) })} />
            </Field>
            <Field label="Sperm concentration, million/mL" help={<>WHO 2021 lower reference limit: 16. <FlagLine f={spermFlag(w.spermConcentration)} /></>}>
              <Input type="number" step="0.1" min={0} value={w.spermConcentration ?? ''} onChange={(e) => upd({ spermConcentration: num(e.target.value) })} />
            </Field>
            <Field label="Fallopian tubes open (tubal patency)" help={<>Tested by HyCoSy, HSG or laparoscopy. <FlagLine f={tubalFlag(w.tubalPatency)} /></>}>
              <Segmented value={w.tubalPatency ?? 'unknown'} options={[{ value: 'open', label: 'Open' }, { value: 'blocked', label: 'Blocked' }, { value: 'unknown', label: 'Not tested' }]} onChange={(v) => upd({ tubalPatency: v })} />
            </Field>
          </Grid>
          <Field label="Workup notes" wide>
            <TextArea value={w.notes} onChange={(e) => upd({ notes: e.target.value })} placeholder="Other results (e.g. progesterone, TSH, prolactin, ultrasound) and plan" />
          </Field>
        </div>
      </fieldset>
    </Card>
  );
}

// ---------- 6. Hand-off ----------
function HandOffCard({ p }: { p: Patient }) {
  const { updatePatient } = useStore();
  const navigate = useNavigate();
  const ivf = latestTransferCycle(p.conceive.ivfCycles);
  const latest = latestCycle(p.conceive.cycles);
  const [open, setOpen] = useState(false);
  const [lmp, setLmp] = useState(latest?.periodStart ?? '');
  const cycleLength = latest?.cycleLength ?? 28;
  const ivfEddDate = ivf?.steps.transfer ? eddFromTransfer(ivf.steps.transfer, ivf.embryoDay ?? 5) : undefined;
  const lmpEdd = lmp ? eddFromLmp(lmp, cycleLength) : undefined;

  const confirm = () => {
    updatePatient(p.id, (x) => {
      if (ivf && ivf.steps.transfer) {
        const day = ivf.embryoDay ?? 5;
        return {
          ...x,
          stage: 'pregnancy',
          risk: { ...x.risk, ivfConception: true },
          conceive: { ...x.conceive, ivfCycles: x.conceive.ivfCycles.map((c) => (c.id === ivf.id ? { ...c, outcome: 'positive' } : c)) },
          pregnancy: { ...x.pregnancy, datingMethod: 'ivf', ivfTransferDate: ivf.steps.transfer, ivfEmbryoDay: day, edd: eddFromTransfer(ivf.steps.transfer, day) },
        };
      }
      return {
        ...x,
        stage: 'pregnancy',
        pregnancy: { ...x.pregnancy, datingMethod: 'lmp', lmp, cycleLength, edd: eddFromLmp(lmp, cycleLength) },
      };
    });
    navigate(`/patients/${p.id}/pregnancy`);
  };

  return (
    <Card title="Pregnancy confirmed?" subtitle="Move the patient to pregnancy care. The due date is calculated for you.">
      {!open ? (
        <Button variant="primary" onClick={() => setOpen(true)}>Positive pregnancy – start pregnancy care</Button>
      ) : (
        <div className="stack">
          {ivf && ivf.steps.transfer ? (
            <Note>
              Dating by embryo transfer ({ivf.treatment}, cycle started {formatDate(ivf.steps.consultation)}): transfer on <strong>{formatDate(ivf.steps.transfer)}</strong>,
              day-{ivf.embryoDay ?? 5} embryo. Due date (EDD): <strong>{formatDate(ivfEddDate)}</strong>. The pregnancy will be marked as IVF conception (higher-risk factor).
            </Note>
          ) : (
            <Grid cols={2}>
              <Field label="First day of last period (LMP)" help={`Prefilled from the cycle tracker. Cycle length used: ${cycleLength} days.`}>
                <Input type="date" value={lmp} max={todayISO()} onChange={(e) => setLmp(e.target.value)} />
              </Field>
              <div className="stack-s">
                <span className="field-label">Due date (EDD)</span>
                <strong className="display" style={{ fontSize: 20 }}>{lmpEdd ? formatDate(lmpEdd) : 'Enter LMP'}</strong>
                <span className="field-help">Naegele's rule, adjusted for cycle length. Can be corrected by early scan later.</span>
              </div>
            </Grid>
          )}
          <div className="row gap-s">
            <Button variant="primary" onClick={confirm} disabled={!(ivf?.steps.transfer || lmp)}>Confirm and open pregnancy care</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ---------- 7. Advice ----------
function AdviceCard() {
  return (
    <Card title="Advice for patients on conceiving" subtitle="Share or print for the patient." collapsible defaultOpen={false}>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
        <li><strong>Timing:</strong> intercourse every 2–3 days through the whole cycle covers the fertile window; no need to time it exactly or use ovulation tests.</li>
        <li><strong>Folic acid:</strong> 400 µg daily, from at least 4 weeks before conception until the end of week 12.</li>
        <li><strong>Healthy weight:</strong> aim for BMI 18.5–24.9; being under- or overweight can delay pregnancy.</li>
        <li><strong>Stop smoking and alcohol</strong> (both partners); avoid recreational drugs.</li>
        <li><strong>Caffeine:</strong> no more than 200 mg a day (about 2 cups of coffee).</li>
        <li><strong>Medicines:</strong> check all regular medicines with a doctor before trying; do not stop them without advice.</li>
        <li><strong>When to seek help:</strong> not pregnant after 12 months (6 months if 35+), or sooner with irregular or absent periods, painful periods, known tubal or sperm problems, or age 40+.</li>
      </ul>
    </Card>
  );
}

// ---------- Tab ----------
export function ConceiveTab({ patient: p }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const [editAnyway, setEditAnyway] = useState(false);
  const inStage = p.stage === 'conceive';
  const readOnly = !inStage && !editAnyway;
  const set = (patch: Partial<ConceiveData>) => updatePatient(p.id, (x) => ({ ...x, conceive: { ...x.conceive, ...patch } }));

  return (
    <div className="stack">
      {!inStage && (
        <Note>
          <span className="row gap-s wrap">
            <span>{p.firstName} is now in stage <strong>{STAGE_LABEL[p.stage]}</strong>. This page shows her conception and fertility treatment history.</span>
            <span className="spacer" />
            <Button variant="ghost" onClick={() => setEditAnyway((v) => !v)}>{editAnyway ? 'Done editing' : 'Edit history'}</Button>
          </span>
        </Note>
      )}
      {inStage && <StatusCard p={p} set={set} readOnly={readOnly} />}
      {inStage && <HandOffCard p={p} />}
      <ChecklistCard p={p} set={set} readOnly={readOnly} />
      <CycleSection data={p.conceive} readOnly={readOnly} onChange={(cycles) => set({ cycles })} />
      <WorkupCard p={p} set={set} readOnly={readOnly} />
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <IvfSection cycles={p.conceive.ivfCycles} readOnly={readOnly} onChange={(ivfCycles) => set({ ivfCycles })} />
      </fieldset>
      {inStage && <AdviceCard />}
    </div>
  );
}
