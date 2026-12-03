// T4 Risk and complications: patient Risk tab + complication library page.
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Complication, Flag, Patient, RiskFactors } from '../../core/types';
import { useStore, uid } from '../../core/store';
import { ageYears, bmi, computeAlerts, formatDate, riskScore, todayISO } from '../../core/clinical';
import { Button, Card, Checkbox, Empty, Field, FlagBadge, Grid, Input, Note, PageHeader, Segmented, Select, Tag, TextArea } from '../../ui';
import { COMPLICATIONS, LIBRARY_STAGES, findComplication } from './library';
import type { ComplicationInfo, LibraryStage } from './library';

// ---------- Shared bits ----------
const redBox: CSSProperties = { borderLeft: '4px solid var(--red)', background: 'var(--red-tint)', padding: '8px 12px', borderRadius: 'var(--r-md)' };
const listStyle: CSSProperties = { margin: '4px 0 0', paddingLeft: 20 };

function Section({ title, items, danger }: { title: string; items: string[]; danger?: boolean }) {
  if (!items.length) return null;
  const body = (
    <>
      <h4 style={{ margin: 0, color: danger ? 'var(--red)' : undefined }}>{title}</h4>
      <ul style={listStyle}>{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </>
  );
  return danger ? <div style={redBox}>{body}</div> : <div>{body}</div>;
}

const STAGE_TEXT: Record<LibraryStage, string> = Object.fromEntries(LIBRARY_STAGES.map((s) => [s.value, s.label])) as Record<LibraryStage, string>;

function ComplicationDetails({ c }: { c: ComplicationInfo }) {
  return (
    <div className="stack">
      <p className="small"><strong>Typical timing:</strong> {c.typicalTiming}</p>
      <Section title="Symptoms" items={c.symptoms} />
      <Section title="Warning signs → act now" items={c.warningSigns} danger />
      <Section title="First actions (suggested next steps)" items={c.firstActions} />
      <Section title="Risk factors" items={c.riskFactors} />
      <div>
        <h4 style={{ margin: 0 }}>Prevention</h4>
        <p style={{ margin: '4px 0 0' }}>{c.prevention ?? 'No specific prevention. Early recognition of warning signs is key.'}</p>
      </div>
    </div>
  );
}

// ---------- Complication library page (/library) ----------
type StageFilter = 'all' | LibraryStage;

export function ComplicationLibrary() {
  const [params] = useSearchParams();
  const initial = params.get('open') ?? '';
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState<StageFilter>('all');
  const [open, setOpen] = useState<Set<string>>(() => new Set(initial ? [initial] : []));

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPLICATIONS.filter((c) => {
      if (stage !== 'all' && c.stage !== stage) return false;
      if (!q) return true;
      return [c.name, ...c.alsoKnownAs, c.summary, ...c.symptoms].some((t) => t.toLowerCase().includes(q));
    });
  }, [query, stage]);

  const toggle = (id: string) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  return (
    <div className="stack">
      <PageHeader title="Complications library" subtitle="Symptoms, warning signs and first actions for common pregnancy complications." />
      <Note tone="warn">Quick reference for clinic staff. It does not replace clinical judgement: always follow your local protocols and escalate when in doubt.</Note>
      <div className="row gap-m wrap">
        <div style={{ flex: '1 1 260px' }}>
          <Field label="Search" help="Name, German term or symptom, e.g. “itching”, “Präeklampsie”.">
            <Input type="search" value={query} placeholder="Search complications…" onChange={(e) => setQuery(e.target.value)} />
          </Field>
        </div>
        <Field label="Stage">
          <Segmented<StageFilter> value={stage} onChange={setStage} options={[{ value: 'all', label: 'All' }, ...LIBRARY_STAGES]} />
        </Field>
      </div>
      <p className="muted small">{list.length} of {COMPLICATIONS.length} shown. Click a card to see full details.</p>
      {!list.length && <Empty title="No matching complications.">Try a different word or choose “All” stages.</Empty>}
      {list.map((c) => {
        const isOpen = open.has(c.id);
        return (
          <Card
            key={c.id}
            title={<span role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => toggle(c.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(c.id); } }}>{c.name}</span>}
            subtitle={c.alsoKnownAs.join(' · ')}
            actions={<><Tag tone="brand">{STAGE_TEXT[c.stage]}</Tag><Button variant="ghost" aria-expanded={isOpen} onClick={() => toggle(c.id)}>{isOpen ? 'Hide details' : 'Show details'}</Button></>}
          >
            <p style={{ margin: 0, cursor: 'pointer' }} onClick={() => toggle(c.id)}>{c.summary}</p>
            {isOpen && <div style={{ marginTop: 12 }}><ComplicationDetails c={c} /></div>}
          </Card>
        );
      })}
    </div>
  );
}

// ---------- Risk tab ----------
const LEVEL_TEXT: Record<Flag, string> = { green: 'Low risk', amber: 'Moderate risk', red: 'High risk' };

type RiskKey = Exclude<keyof RiskFactors, 'notes'>;
const RISK_ITEMS: { key: RiskKey; label: string; help?: string }[] = [
  { key: 'ageOver35', label: 'Age 35 or over', help: 'Also detected automatically from date of birth.' },
  { key: 'bmiOver30', label: 'Body mass index (BMI) 30 or over', help: 'Pre-pregnancy BMI; also detected from height and weight.' },
  { key: 'previousPreeclampsia', label: 'Previous preeclampsia or high BP in pregnancy', help: 'Includes HELLP and gestational hypertension.' },
  { key: 'previousGdm', label: 'Previous gestational diabetes (GDM)' },
  { key: 'previousPreterm', label: 'Previous preterm birth or late miscarriage', help: 'Birth before 37 weeks or loss from 16 weeks.' },
  { key: 'previousCesarean', label: 'Previous caesarean section' },
  { key: 'chronicHypertension', label: 'High blood pressure before pregnancy (chronic hypertension)' },
  { key: 'diabetesPreexisting', label: 'Diabetes before pregnancy (type 1 or 2)' },
  { key: 'multiplePregnancy', label: 'Twins or more (multiple pregnancy)' },
  { key: 'ivfConception', label: 'Conceived with IVF / ICSI' },
  { key: 'smoker', label: 'Smokes', help: 'Any smoking in pregnancy, including e-cigarettes reported.' },
  { key: 'autoimmune', label: 'Autoimmune disease', help: 'e.g. lupus (SLE), antiphospholipid syndrome.' },
  { key: 'kidneyDisease', label: 'Chronic kidney disease' },
];

const isRhNegative = (bg?: string) => /-|neg/i.test(bg ?? '');

/** Local helper: recommendations derived from booking risk factors (NICE/DGGG-style, simplified). */
function riskRecommendations(p: Patient): { text: string; why: string }[] {
  const r = p.risk;
  const age = ageYears(p.dob);
  const b = bmi(p.heightCm, p.weightKg);
  const recs: { text: string; why: string }[] = [];

  // Preeclampsia: NICE high-risk and moderate-risk factors.
  const peHigh = [
    r.previousPreeclampsia && 'previous hypertensive disease in pregnancy',
    r.chronicHypertension && 'chronic hypertension',
    r.kidneyDisease && 'chronic kidney disease',
    r.autoimmune && 'autoimmune disease',
    r.diabetesPreexisting && 'pre-existing diabetes',
  ].filter(Boolean) as string[];
  const peModerate = [
    p.pregnancy.para === 0 && 'first pregnancy',
    age >= 40 && 'age 40 or over',
    b != null && b >= 35 && 'BMI 35 or over',
    (r.multiplePregnancy || p.pregnancy.fetuses > 1) && 'multiple pregnancy',
  ].filter(Boolean) as string[];
  if (peHigh.length || peModerate.length >= 2) {
    recs.push({
      text: 'Consider low-dose aspirin (150 mg nightly) from week 12 to 36 to lower preeclampsia risk.',
      why: peHigh.length ? `High-risk factor: ${peHigh.join(', ')}.` : `Two or more moderate-risk factors: ${peModerate.join(', ')}.`,
    });
  }
  if (r.previousGdm || r.bmiOver30 || (b != null && b >= 30)) {
    recs.push({ text: 'Early glucose testing (OGTT soon after booking, repeat at 24–28 weeks if normal).', why: r.previousGdm ? 'Previous gestational diabetes.' : 'BMI 30 or over.' });
  }
  if (r.diabetesPreexisting) recs.push({ text: 'Joint care with diabetes team: HbA1c, retinal and kidney checks, high-dose folic acid if early.', why: 'Diabetes before pregnancy.' });
  if (r.previousPreterm) recs.push({ text: 'Cervical length scan (transvaginal) and specialist review for preterm birth prevention.', why: 'Previous preterm birth or late miscarriage.' });
  if (isRhNegative(p.pregnancy.bloodGroup)) recs.push({ text: 'Anti-D at 28 weeks and after birth if baby is Rh-positive; also within 72 h of any bleeding or trauma.', why: `Blood group ${p.pregnancy.bloodGroup}.` });
  if (r.previousCesarean) recs.push({ text: 'Check placenta position at the anomaly scan; discuss birth options (vaginal birth after caesarean or repeat caesarean).', why: 'Previous caesarean.' });
  if (r.multiplePregnancy || p.pregnancy.fetuses > 1) recs.push({ text: 'Refer to specialist multiple-pregnancy care; determine chorionicity at the first scan.', why: 'Multiple pregnancy.' });
  if (r.smoker) recs.push({ text: 'Offer stop-smoking support (CO test, referral); consider serial growth scans.', why: 'Smoking.' });
  return recs;
}

function AlertsSection({ patient }: { patient: Patient }) {
  const alerts = computeAlerts(patient);
  return (
    <div className="stack-s">
      <h2 style={{ margin: 0 }}>Alerts</h2>
      {!alerts.length && <Empty title="No alerts. All recorded values are in the normal range.">Alerts appear here automatically when a visit or check needs attention.</Empty>}
      {alerts.map((a) => (
        <Card key={a.id} flag={a.level} title={<span className="row gap-s"><FlagBadge flag={a.level} />{a.title}</span>}>
          <p style={{ margin: 0 }}>{a.reason}</p>
          <p style={{ margin: '6px 0 0' }}><strong>Next step:</strong> {a.action}</p>
        </Card>
      ))}
    </div>
  );
}

function RiskAssessment({ patient }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const score = riskScore(patient);
  const recs = riskRecommendations(patient);
  const [editing, setEditing] = useState(false);
  const setRisk = (patch: Partial<RiskFactors>) => updatePatient(patient.id, (x) => ({ ...x, risk: { ...x.risk, ...patch } }));

  return (
    <Card
      title="Risk factors"
      subtitle={editing ? 'Tick everything that applies. Changes are saved immediately.' : 'Set at booking. Used to suggest extra checks.'}
      actions={<Button onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit risk factors'}</Button>}
    >
      <div className="stack">
        <Card flag={score.level}>
          <div className="row gap-s wrap">
            <FlagBadge flag={score.level} label={LEVEL_TEXT[score.level]} />
            <span>{score.factors.length ? score.factors.join(' · ') : 'No risk factors recorded.'}</span>
          </div>
          {editing && <p className="muted small" style={{ margin: '6px 0 0' }}>High = one major factor or two or more moderate factors. Calculated automatically.</p>}
        </Card>
        {editing && (
          <Grid cols={2}>
            {RISK_ITEMS.map((i) => (
              <Checkbox key={i.key} checked={patient.risk[i.key]} onChange={(v) => setRisk({ [i.key]: v })} label={i.label} help={i.help} />
            ))}
          </Grid>
        )}
        <div>
          <h4 style={{ margin: '0 0 6px' }}>Suggested next steps from risk factors</h4>
          {recs.length ? (
            <ul style={listStyle}>{recs.map((r) => <li key={r.text}>{r.text} <span className="muted small">({r.why})</span></li>)}</ul>
          ) : <p className="muted" style={{ margin: 0 }}>No extra steps: routine care schedule applies.</p>}
        </div>
        {editing ? (
          <Field label="Risk notes" help="Other relevant history, e.g. family history of preeclampsia, previous stillbirth." wide>
            <TextArea value={patient.risk.notes} onChange={(e) => setRisk({ notes: e.target.value })} />
          </Field>
        ) : patient.risk.notes && <p className="small" style={{ margin: 0 }}><strong>Notes:</strong> {patient.risk.notes}</p>}
      </div>
    </Card>
  );
}

const SEVERITY_OPTS: { value: Complication['severity']; label: string }[] = [
  { value: 'mild', label: 'Mild' }, { value: 'moderate', label: 'Moderate' }, { value: 'severe', label: 'Severe' },
];
const STATUS_OPTS: { value: Complication['status']; label: string }[] = [
  { value: 'suspected', label: 'Suspected' }, { value: 'confirmed', label: 'Confirmed' }, { value: 'monitoring', label: 'Monitoring' }, { value: 'resolved', label: 'Resolved' },
];
const SEVERITY_TONE: Record<Complication['severity'], 'green' | 'amber' | 'red'> = { mild: 'green', moderate: 'amber', severe: 'red' };

const planFrom = (id: string) => findComplication(id)?.firstActions.join('\n') ?? '';
const libraryLink = (id: string) => `/library?open=${encodeURIComponent(id)}`;

function AddComplicationForm({ onSave, onCancel }: { onSave: (c: Complication) => void; onCancel: () => void }) {
  const first = COMPLICATIONS[0].id;
  const [libraryId, setLibraryId] = useState(first);
  const [diagnosedOn, setDate] = useState(todayISO());
  const [severity, setSeverity] = useState<Complication['severity']>('mild');
  const [status, setStatus] = useState<Complication['status']>('suspected');
  const [plan, setPlan] = useState(planFrom(first));

  const choose = (id: string) => { setLibraryId(id); setPlan(planFrom(id)); };
  const save = () => {
    const info = findComplication(libraryId);
    if (!info) return;
    onSave({ id: uid(), libraryId, name: info.name, diagnosedOn, severity, status, plan });
  };

  return (
    <Card title="Add complication" subtitle="The plan is pre-filled with the library's first actions: edit it to fit this patient.">
      <div className="stack">
        <Grid cols={2}>
          <Field label="Complication" help={<Link to={libraryLink(libraryId)}>View in library</Link>}>
            <Select value={libraryId} onChange={(e) => choose(e.target.value)}>
              {LIBRARY_STAGES.map((s) => (
                <optgroup key={s.value} label={s.label}>
                  {COMPLICATIONS.filter((c) => c.stage === s.value).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Date noted">
            <Input type="date" value={diagnosedOn} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Severity"><Segmented value={severity} options={SEVERITY_OPTS} onChange={setSeverity} /></Field>
          <Field label="Status" help="Use “Suspected” until confirmed by the doctor."><Segmented value={status} options={STATUS_OPTS} onChange={setStatus} /></Field>
        </Grid>
        <Field label="Plan" wide><TextArea rows={5} value={plan} onChange={(e) => setPlan(e.target.value)} /></Field>
        <div className="row gap-s">
          <Button variant="primary" onClick={save} disabled={!diagnosedOn}>Save complication</Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </Card>
  );
}

function ComplicationCases({ patient }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const [adding, setAdding] = useState(false);
  const list = [...patient.complications].sort((a, b) => b.diagnosedOn.localeCompare(a.diagnosedOn));

  const setComplications = (fn: (cs: Complication[]) => Complication[]) => updatePatient(patient.id, (x) => ({ ...x, complications: fn(x.complications) }));
  const patch = (id: string, ch: Partial<Complication>) => setComplications((cs) => cs.map((c) => (c.id === id ? { ...c, ...ch } : c)));
  const remove = (c: Complication) => {
    if (window.confirm(`Delete "${c.name}" from this patient's record?`)) setComplications((cs) => cs.filter((x) => x.id !== c.id));
  };

  return (
    <div className="stack-s">
      <div className="row gap-s">
        <h2 style={{ margin: 0 }}>Complications</h2>
        <span className="spacer" />
        {!adding && <Button variant="primary" onClick={() => setAdding(true)}>Add complication</Button>}
      </div>
      {adding && (
        <AddComplicationForm
          onCancel={() => setAdding(false)}
          onSave={(c) => { setComplications((cs) => [...cs, c]); setAdding(false); }}
        />
      )}
      {!list.length && !adding && (
        <Empty title="No complications recorded.">Use “Add complication” when a problem is suspected or confirmed. The plan is pre-filled from the library.</Empty>
      )}
      {list.map((c) => (
        <Card
          key={c.id}
          flag={c.status === 'resolved' ? undefined : c.severity === 'severe' ? 'red' : c.severity === 'moderate' ? 'amber' : undefined}
          title={<span className="row gap-s wrap">{c.name}<Tag tone={SEVERITY_TONE[c.severity]}>{c.severity}</Tag></span>}
          subtitle={`Noted ${formatDate(c.diagnosedOn)}`}
          actions={<>
            {findComplication(c.libraryId) && <Link className="small" to={libraryLink(c.libraryId)}>View in library</Link>}
            <Button variant="ghost" onClick={() => remove(c)}>Delete</Button>
          </>}
        >
          <div className="stack-s">
            <Field label="Status"><Segmented value={c.status} options={STATUS_OPTS} onChange={(v) => patch(c.id, { status: v })} /></Field>
            <Field label="Plan" help="Saved as you type." wide>
              <TextArea value={c.plan} onChange={(e) => patch(c.id, { plan: e.target.value })} />
            </Field>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function RiskTab({ patient }: { patient: Patient }) {
  return (
    <div className="stack">
      <AlertsSection patient={patient} />
      <ComplicationCases patient={patient} />
      <RiskAssessment patient={patient} />
    </div>
  );
}
