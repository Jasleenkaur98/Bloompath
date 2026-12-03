// Birth & postpartum module: birth plan, birth record, babies, postpartum checks, 6–8 week review.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Baby, BirthPlan, BirthRecord, Flag, Patient, PostpartumCheck } from '../../core/types';
import { useStore, uid } from '../../core/store';
import { apgarFlag, bpFlag, computeEdd, daysBetween, formatDate, formatGA, gaFromEdd, todayISO, worst } from '../../core/clinical';
import type { GA } from '../../core/clinical';
import { Button, Card, Checkbox, Empty, Field, FlagBadge, Grid, Input, Note, Segmented, Select, Table, Tag, TextArea, num } from '../../ui';

// ---------- local helpers ----------
export const bloodLossFlag = (ml?: number): Flag => (ml == null ? 'green' : ml >= 1000 ? 'red' : ml >= 500 ? 'amber' : 'green');
export const birthWeightFlag = (g?: number): Flag => (g == null ? 'green' : g < 2500 || g > 4500 ? 'amber' : 'green');
const eddOf = (p: Patient) => p.pregnancy.edd ?? computeEdd(p.pregnancy);
const gaAtBirth = (p: Patient, date?: string): GA | undefined => {
  const edd = eddOf(p);
  return edd && date ? gaFromEdd(edd, date) : undefined;
};

function FlagLine({ flag, reason }: { flag: Flag; reason: string }) {
  return (
    <div className="row gap-s small" style={{ marginTop: 4 }}>
      <FlagBadge flag={flag} />
      <span className="muted">{reason}</span>
    </div>
  );
}

const PAIN_RELIEF = [
  { id: 'breathing/water', label: 'Breathing, massage, water (birth pool)' },
  { id: 'TENS', label: 'TENS machine' },
  { id: 'gas and air', label: 'Gas and air (nitrous oxide)' },
  { id: 'opioid injection', label: 'Opioid injection (e.g. pethidine)' },
  { id: 'epidural', label: 'Epidural' },
];

// =====================================================================
// BIRTH TAB
// =====================================================================
export function BirthTab({ patient: p }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const setPlan = (patch: Partial<BirthPlan>) => updatePatient(p.id, (x) => ({ ...x, birthPlan: { ...x.birthPlan, ...patch } }));
  const setBirth = (patch: Partial<BirthRecord>) =>
    updatePatient(p.id, (x) => {
      const birth = { ...x.birth, ...patch };
      const ga = gaAtBirth(x, birth.date);
      return { ...x, birth: { ...birth, gaWeeks: ga?.weeks } };
    });
  const setBabies = (fn: (b: Baby[]) => Baby[]) => updatePatient(p.id, (x) => ({ ...x, babies: fn(x.babies) }));

  const plan = p.birthPlan;
  const b = p.birth;
  const ga = gaAtBirth(p, b.date);
  const preterm = ga != null && ga.weeks < 37;
  const blFlag = bloodLossFlag(b.bloodLossMl);

  const recordBirth = () => {
    if (!b.date || !b.mode) {
      setError('Please enter the date of birth and the mode of birth first.');
      return;
    }
    setError('');
    if (!confirm('Record the birth and move this patient to postpartum care?')) return;
    updatePatient(p.id, (x) => ({ ...x, stage: 'postpartum' }));
    navigate(`/patients/${p.id}/postpartum`);
  };

  const addBaby = () =>
    setBabies((bs) => [...bs, { id: uid(), name: '', sex: 'unknown', nicu: false, notes: '' }]);

  return (
    <div className="stack">
      {/* 1. Birth plan */}
      <Card
        title="Birth plan"
        subtitle={b.date ? [plan.place || 'Place not decided', `feeding: ${plan.feeding}`, `${plan.painRelief.length} pain-relief choice(s)`].join(' · ') : 'Saved automatically. Discuss around weeks 34–37.'}
        collapsible
        defaultOpen={!b.date}
      >
        <div className="stack">
          <Grid cols={2}>
            <Field label="Place of birth">
              <Segmented<BirthPlan['place']>
                value={plan.place}
                options={[{ value: 'hospital', label: 'Hospital' }, { value: 'birth centre', label: 'Birth centre' }, { value: 'home', label: 'Home' }, { value: '', label: 'Not decided' }]}
                onChange={(v) => setPlan({ place: v })}
              />
            </Field>
            <Field label="Feeding plan">
              <Segmented<BirthPlan['feeding']>
                value={plan.feeding}
                options={[{ value: 'breast', label: 'Breast' }, { value: 'formula', label: 'Formula' }, { value: 'mixed', label: 'Mixed' }, { value: 'undecided', label: 'Undecided' }]}
                onChange={(v) => setPlan({ feeding: v })}
              />
            </Field>
          </Grid>
          <Field label="Pain relief wishes" help="Tick all she would like to consider. Plans can change in labour.">
            <div className="stack-s">
              {PAIN_RELIEF.map((o) => (
                <Checkbox
                  key={o.id}
                  label={o.label}
                  checked={plan.painRelief.includes(o.id)}
                  onChange={(on) => setPlan({ painRelief: on ? [...plan.painRelief, o.id] : plan.painRelief.filter((x) => x !== o.id) })}
                />
              ))}
            </div>
          </Field>
          <Grid cols={2}>
            <Field label="Birth companion">
              <Input value={plan.companion} placeholder="e.g. partner, mother, doula" onChange={(e) => setPlan({ companion: e.target.value })} />
            </Field>
            <Field label="Other wishes">
              <TextArea value={plan.wishes} placeholder="e.g. skin-to-skin straight after birth, delayed cord clamping, music, partner to cut the cord" onChange={(e) => setPlan({ wishes: e.target.value })} />
            </Field>
          </Grid>
        </div>
      </Card>

      {/* 2. Birth record */}
      <Card title="Birth record" subtitle="Fill in after the birth." flag={blFlag !== 'green' ? blFlag : undefined}>
        <div className="stack">
          <Grid cols={3}>
            <Field label="Date of birth *">
              <Input type="date" value={b.date ?? ''} max={todayISO()} onChange={(e) => setBirth({ date: e.target.value || undefined })} />
            </Field>
            <Field label="Time">
              <Input type="time" value={b.time ?? ''} onChange={(e) => setBirth({ time: e.target.value || undefined })} />
            </Field>
            <Field label="Mode of birth *">
              <Select value={b.mode} onChange={(e) => setBirth({ mode: e.target.value as BirthRecord['mode'] })}>
                <option value="">Choose…</option>
                <option value="vaginal">Vaginal birth</option>
                <option value="assisted (vacuum/forceps)">Assisted (vacuum / forceps)</option>
                <option value="planned caesarean">Planned caesarean</option>
                <option value="emergency caesarean">Emergency caesarean</option>
              </Select>
            </Field>
          </Grid>
          <p className="small row gap-s wrap" style={{ margin: 0 }}>
            <span>Gestational age at birth: <strong>{ga ? `${formatGA(ga)} weeks` : '—'}</strong></span>
            {preterm && <Tag tone="amber">Preterm (&lt;37 weeks)</Tag>}
            {ga && ga.weeks >= 42 && <Tag tone="amber">Post-term (≥42 weeks)</Tag>}
            <span className="muted">{eddOf(p) ? `Calculated from due date (EDD) ${formatDate(eddOf(p))}.` : 'No due date (EDD) recorded: set it in the Pregnancy tab.'}</span>
          </p>
          <Grid cols={2}>
            <Field label="Onset of labour">
              <Segmented<BirthRecord['onset']>
                value={b.onset}
                options={[{ value: 'spontaneous', label: 'Spontaneous' }, { value: 'induced', label: 'Induced' }, { value: 'pre-labour caesarean', label: 'Pre-labour caesarean' }]}
                onChange={(v) => setBirth({ onset: v })}
              />
            </Field>
            <Field label="Blood loss (ml)" help="Estimated or measured total blood loss.">
              <Input type="number" min={0} step={50} value={b.bloodLossMl ?? ''} onChange={(e) => setBirth({ bloodLossMl: num(e.target.value) })} />
              {b.bloodLossMl != null && (
                <FlagLine
                  flag={blFlag}
                  reason={blFlag === 'red' ? `${b.bloodLossMl} ml: major postpartum haemorrhage (PPH, ≥1000 ml).` : blFlag === 'amber' ? `${b.bloodLossMl} ml: postpartum haemorrhage (PPH, ≥500 ml) – check Hb.` : `${b.bloodLossMl} ml: within normal range (<500 ml).`}
                />
              )}
            </Field>
          </Grid>
          <Grid cols={2}>
            <Field label="Perineum">
              <Select value={b.perineum} onChange={(e) => setBirth({ perineum: e.target.value as BirthRecord['perineum'] })}>
                <option value="">Choose…</option>
                <option value="intact">Intact</option>
                <option value="1st degree">1st degree tear (skin only)</option>
                <option value="2nd degree">2nd degree tear (muscle)</option>
                <option value="3rd degree">3rd degree tear (anal sphincter)</option>
                <option value="4th degree">4th degree tear (anal lining)</option>
                <option value="episiotomy">Episiotomy</option>
                <option value="n/a">Not applicable (caesarean)</option>
              </Select>
            </Field>
            <Field label="Complications during birth" help="e.g. shoulder dystocia, retained placenta, fever in labour. Leave empty if none.">
              <TextArea value={b.complications} onChange={(e) => setBirth({ complications: e.target.value })} />
            </Field>
          </Grid>
        </div>
      </Card>

      {/* 3. Babies */}
      <Card title={p.babies.length > 1 ? 'Babies' : 'Baby'} subtitle="Add one record per baby (twins: add two)." actions={p.babies.length > 0 && <Button onClick={addBaby}>Add another baby</Button>}>
        {p.babies.length === 0 ? (
          <Empty title="No baby recorded yet." action={<Button onClick={addBaby}>Add baby</Button>}>
            After the birth, add the baby's weight and APGAR scores here.
          </Empty>
        ) : (
          <div className="stack">
            {p.babies.map((baby, i) => (
              <BabyForm
                key={baby.id}
                baby={baby}
                index={i}
                onChange={(patch) => setBabies((bs) => bs.map((x) => (x.id === baby.id ? { ...x, ...patch } : x)))}
                onDelete={() => { if (confirm(`Delete the record for ${baby.name || `baby ${i + 1}`}?`)) setBabies((bs) => bs.filter((x) => x.id !== baby.id)); }}
              />
            ))}
          </div>
        )}
        <div style={{ marginTop: 12 }}><ApgarHelp /></div>
      </Card>

      {/* 4. Primary action */}
      {p.stage !== 'postpartum' && p.stage !== 'closed' ? (
        <div className="form-actions">
          <div className="row gap-m wrap">
            <span className="muted small">Fields marked * are needed to start postpartum care.</span>
            <div className="spacer" />
            <Button variant="primary" onClick={recordBirth}>Record birth &amp; start postpartum care</Button>
          </div>
          {error && <div role="alert" style={{ marginTop: 8 }}><Note tone="warn">{error}</Note></div>}
        </div>
      ) : (
        <Note>Birth recorded. This patient is in {p.stage === 'closed' ? 'a closed care episode' : 'postpartum care'}.</Note>
      )}
    </div>
  );
}

function BabyForm({ baby, index, onChange, onDelete }: { baby: Baby; index: number; onChange: (p: Partial<Baby>) => void; onDelete: () => void }) {
  const wFlag = birthWeightFlag(baby.weightG);
  const aFlag = apgarFlag(baby.apgar5);
  const flag = worst(wFlag, aFlag, baby.nicu ? 'amber' : 'green');
  const apgarInput = (k: 'apgar1' | 'apgar5' | 'apgar10') => (
    <Input type="number" min={0} max={10} value={baby[k] ?? ''} onChange={(e) => onChange({ [k]: num(e.target.value) })} />
  );
  return (
    <div className="subsection">
      <div className="subsection-head">
        <h4>{baby.name || `Baby ${index + 1}`}</h4>
        <FlagBadge flag={flag} />
        <span className="spacer" />
        <Button variant="ghost" onClick={onDelete}>Delete baby</Button>
      </div>
      <div className="stack">
        <Grid cols={2}>
          <Field label="Name">
            <Input value={baby.name} placeholder="Optional" onChange={(e) => onChange({ name: e.target.value })} />
          </Field>
          <Field label="Sex">
            <Segmented<Baby['sex']>
              value={baby.sex}
              options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'unknown', label: 'Not stated' }]}
              onChange={(v) => onChange({ sex: v })}
            />
          </Field>
        </Grid>
        <Grid cols={2}>
          <Field label="Birth weight (g)">
            <Input type="number" min={200} max={7000} step={10} value={baby.weightG ?? ''} onChange={(e) => onChange({ weightG: num(e.target.value) })} />
            {baby.weightG != null && (
              <FlagLine
                flag={wFlag}
                reason={baby.weightG < 2500 ? `${baby.weightG} g: low birth weight (<2500 g) – monitor feeding, temperature and blood sugar.` : baby.weightG > 4500 ? `${baby.weightG} g: large baby (>4500 g) – monitor blood sugar.` : `${baby.weightG} g: normal range (2500–4500 g).`}
              />
            )}
          </Field>
          <Field label="Length (cm)">
            <Input type="number" min={20} max={70} step={0.5} value={baby.lengthCm ?? ''} onChange={(e) => onChange({ lengthCm: num(e.target.value) })} />
          </Field>
        </Grid>
        <Grid cols={3}>
          <Field label="APGAR at 1 min">{apgarInput('apgar1')}</Field>
          <Field label="APGAR at 5 min" help="7–10 normal, 4–6 moderately low, 0–3 low.">
            {apgarInput('apgar5')}
            {baby.apgar5 != null && (
              <FlagLine flag={aFlag} reason={aFlag === 'red' ? `${baby.apgar5} at 5 min: low – paediatric review.` : aFlag === 'amber' ? `${baby.apgar5} at 5 min: moderately low – paediatric review, repeat at 10 min.` : `${baby.apgar5} at 5 min: normal.`} />
            )}
          </Field>
          <Field label="APGAR at 10 min" help="Record if the 5-minute score was below 7.">{apgarInput('apgar10')}</Field>
        </Grid>
        <Checkbox checked={baby.nicu} onChange={(v) => onChange({ nicu: v })} label="Admitted to neonatal unit (NICU)" />
        <Field label="Notes">
          <TextArea value={baby.notes} placeholder="e.g. vitamin K given, first feed, skin-to-skin" onChange={(e) => onChange({ notes: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}

function ApgarHelp() {
  const rows = [
    { c: 'Appearance (skin colour)', z: 'Blue or pale all over', o: 'Body pink, hands/feet blue', t: 'Pink all over' },
    { c: 'Pulse (heart rate)', z: 'Absent', o: 'Below 100 bpm', t: '100 bpm or more' },
    { c: 'Grimace (reflex response)', z: 'No response', o: 'Grimace', t: 'Cry, cough or sneeze' },
    { c: 'Activity (muscle tone)', z: 'Floppy', o: 'Some flexion', t: 'Active movement' },
    { c: 'Respiration (breathing)', z: 'Absent', o: 'Slow, irregular, weak cry', t: 'Good, strong cry' },
  ];
  return (
    <details>
      <summary className="small" style={{ cursor: 'pointer' }}>How to score APGAR (5 criteria, 0–2 points each, total 0–10)</summary>
      <Table rows={rows} cols={[{ head: 'Criterion', cell: (r) => r.c }, { head: '0', cell: (r) => r.z }, { head: '1', cell: (r) => r.o }, { head: '2', cell: (r) => r.t }]} />
    </details>
  );
}

// =====================================================================
// POSTPARTUM TAB
// =====================================================================
type NewCheck = Omit<PostpartumCheck, 'id' | 'dayPostpartum'>;

const MOTHER_REVIEW = [
  { id: 'm-bp', label: 'Blood pressure (BP) checked' },
  { id: 'm-mood', label: 'Mood screen done (e.g. EPDS)' },
  { id: 'm-wound', label: 'Wound / perineum healing checked' },
  { id: 'm-bleeding', label: 'Bleeding (lochia) has stopped or is settling' },
  { id: 'm-pelvic', label: 'Pelvic floor & continence (bladder and bowel) discussed' },
  { id: 'm-contraception', label: 'Contraception discussed' },
  { id: 'm-cervical', label: 'Cervical screening: checked if due' },
  { id: 'm-feeding', label: 'Feeding support offered' },
  { id: 'm-exercise', label: 'Return-to-exercise advice given' },
];
const BABY_REVIEW = (hasBoy: boolean) => [
  { id: 'b-weight', label: 'Weight & growth checked' },
  { id: 'b-hips', label: 'Hips examined' },
  { id: 'b-eyes', label: 'Eyes examined (red reflex)' },
  { id: 'b-heart', label: 'Heart examined' },
  ...(hasBoy ? [{ id: 'b-testes', label: 'Testes descended (boys)' }] : []),
  { id: 'b-screening', label: 'Newborn hearing and metabolic (heel-prick) screening done' },
  { id: 'b-uexams', label: 'Child health checks done (U2 at 3–10 days, U3 at 4–5 weeks)' },
  { id: 'b-vaccines', label: 'Vaccinations planned (first from 6–8 weeks)' },
];

export function PostpartumTab({ patient: p }: { patient: Patient }) {
  const { updatePatient } = useStore();
  const today = todayISO();
  const blankCheck = (): NewCheck => ({
    date: today,
    bleeding: 'normal',
    woundOk: true,
    feeding: p.postpartum.length ? [...p.postpartum].sort((a, b) => b.date.localeCompare(a.date))[0].feeding : p.birthPlan.feeding === 'formula' || p.birthPlan.feeding === 'mixed' ? p.birthPlan.feeding : 'breast',
    moodConcern: false,
    fever: false,
    notes: '',
  });
  const [form, setForm] = useState<NewCheck>(blankCheck);
  const set = (patch: Partial<NewCheck>) => setForm((f) => ({ ...f, ...patch }));
  const [recording, setRecording] = useState(false);
  const [allChecks, setAllChecks] = useState(false);

  if (!p.birth.date) {
    return (
      <Card>
        <Empty title="No birth recorded yet.">Record the birth in the Birth tab first; postpartum checks start from the date of birth.</Empty>
      </Card>
    );
  }

  const birthDate = p.birth.date;
  const dayNow = daysBetween(birthDate, today);
  const dayOfCheck = daysBetween(birthDate, form.date);
  const latest = [...p.postpartum].sort((a, b) => b.date.localeCompare(a.date))[0];
  const feeding = latest?.feeding ?? p.birthPlan.feeding;

  const bp = bpFlag(form.systolic, form.diastolic, true);
  const bleedFlag: Flag = form.bleeding === 'very heavy / clots' ? 'red' : form.bleeding === 'heavy' ? 'amber' : 'green';
  const liveFlags: { flag: Flag; reason: string }[] = [];
  if (form.systolic != null && form.diastolic != null && bp !== 'green')
    liveFlags.push({ flag: bp, reason: `BP ${form.systolic}/${form.diastolic} mmHg after birth: postpartum preeclampsia possible – repeat BP, check symptoms.` });
  if (bleedFlag !== 'green') liveFlags.push({ flag: bleedFlag, reason: `Bleeding "${form.bleeding}": assess for retained tissue or infection.` });
  if (form.fever) liveFlags.push({ flag: 'red', reason: 'Fever: assess for sepsis (uterus, wound, breast, urine).' });
  if (form.moodConcern) liveFlags.push({ flag: 'amber', reason: 'Mood concern: use a validated screen (e.g. EPDS) and offer support.' });
  if (!form.woundOk) liveFlags.push({ flag: 'amber', reason: 'Wound / perineum not healing well: inspect, swab if signs of infection.' });
  const formFlag = worst(...liveFlags.map((f) => f.flag));

  const saveCheck = () => {
    if (dayOfCheck < 0) return;
    const c: PostpartumCheck = { ...form, id: uid(), dayPostpartum: dayOfCheck };
    updatePatient(p.id, (x) => ({ ...x, postpartum: [...x.postpartum, c] }));
    setForm(blankCheck());
    setRecording(false);
  };
  const cancelCheck = () => {
    setForm(blankCheck());
    setRecording(false);
  };

  const history = [...p.postpartum].sort((a, b) => b.date.localeCompare(a.date));
  const checkFlag = (c: PostpartumCheck): Flag =>
    worst(bpFlag(c.systolic, c.diastolic, true), c.bleeding === 'very heavy / clots' ? 'red' : c.bleeding === 'heavy' ? 'amber' : 'green', c.fever ? 'red' : 'green', c.moodConcern || !c.woundOk ? 'amber' : 'green');

  // 6–8 week review
  const hasBoy = p.babies.some((b) => b.sex === 'male');
  const items = [...MOTHER_REVIEW, ...BABY_REVIEW(hasBoy)];
  const done = items.filter((i) => p.sixWeekReview[i.id]).length;
  const pct = Math.round((done / items.length) * 100);
  const toggle = (id: string, v: boolean) => updatePatient(p.id, (x) => ({ ...x, sixWeekReview: { ...x.sixWeekReview, [id]: v } }));
  const closeEpisode = () => {
    const msg = done < items.length ? `${items.length - done} review item(s) are not ticked. Close the care episode anyway?` : 'Close this care episode?';
    if (confirm(msg)) updatePatient(p.id, (x) => ({ ...x, stage: 'closed' }));
  };

  return (
    <div className="stack">
      <Card>
        <p className="summary-line">
          <strong>Day {dayNow} after birth</strong>
          <span className="muted">
            {' '}· Born {formatDate(birthDate)}{p.birth.time ? ` at ${p.birth.time}` : ''} · {p.birth.mode || 'Mode not recorded'}{p.birth.gaWeeks != null ? ` at ${p.birth.gaWeeks} weeks` : ''} ·{' '}
            {p.babies.length ? `${p.babies.length} ${p.babies.length > 1 ? 'babies' : 'baby'} (${p.babies.map((x) => x.name || 'unnamed').join(', ')})` : <Link to={`/patients/${p.id}/birth`}>Add baby in Birth tab</Link>} · Feeding: {feeding}
          </span>
        </p>
      </Card>

      {/* Record a check */}
      {p.stage !== 'closed' && !recording && (
        <div className="row gap-m wrap">
          <span className="muted small">Record a check after each postpartum visit.</span>
          <div className="spacer" />
          <Button variant="primary" onClick={() => setRecording(true)}>Record a check</Button>
        </div>
      )}
      {p.stage !== 'closed' && recording && (
        <Card title="Record a postpartum check" subtitle={dayOfCheck >= 0 ? `Day ${dayOfCheck} after birth` : 'Date is before the birth date.'} flag={formFlag !== 'green' ? formFlag : undefined}>
          <div className="stack">
            <Grid cols={2}>
              <Field label="Date of check">
                <Input type="date" value={form.date} min={birthDate} max={today} onChange={(e) => set({ date: e.target.value || today })} />
              </Field>
              <Field label="Blood pressure (mmHg)">
                <div className="row gap-s">
                  <Input type="number" min={60} max={250} placeholder="Systolic" aria-label="Systolic" value={form.systolic ?? ''} onChange={(e) => set({ systolic: num(e.target.value) })} />
                  <span>/</span>
                  <Input type="number" min={30} max={160} placeholder="Diastolic" aria-label="Diastolic" value={form.diastolic ?? ''} onChange={(e) => set({ diastolic: num(e.target.value) })} />
                </div>
                {form.systolic != null && form.diastolic != null && (
                  <FlagLine flag={bp} reason={bp === 'green' ? `BP ${form.systolic}/${form.diastolic} mmHg: normal after birth (<150/100).` : bp === 'red' ? `BP ${form.systolic}/${form.diastolic} mmHg: severe (≥160/110) – urgent review.` : `BP ${form.systolic}/${form.diastolic} mmHg: raised after birth (≥150/100).`} />
                )}
              </Field>
            </Grid>
            <Grid cols={2}>
              <Field label="Bleeding (lochia)" help="Heavy = soaking a pad in 1–2 hours; very heavy = a pad an hour or large clots.">
                <Segmented<PostpartumCheck['bleeding']>
                  value={form.bleeding}
                  options={[{ value: 'normal', label: 'Normal' }, { value: 'heavy', label: 'Heavy' }, { value: 'very heavy / clots', label: 'Very heavy / clots' }]}
                  onChange={(v) => set({ bleeding: v })}
                />
              </Field>
              <Field label="Feeding">
                <Segmented<PostpartumCheck['feeding']>
                  value={form.feeding}
                  options={[{ value: 'breast', label: 'Breast' }, { value: 'formula', label: 'Formula' }, { value: 'mixed', label: 'Mixed' }]}
                  onChange={(v) => set({ feeding: v })}
                />
              </Field>
            </Grid>
            <div className="stack-s">
              <Checkbox checked={form.woundOk} onChange={(v) => set({ woundOk: v })} label="Wound / perineum healing well" help="Untick if red, hot, oozing, gaping or increasingly painful." />
              <Checkbox
                checked={form.moodConcern}
                onChange={(v) => set({ moodConcern: v })}
                label="Mood concern"
                help="Low mood, anxiety, not sleeping even when the baby sleeps. The 'baby blues' usually settle within 2 weeks; symptoms that persist need screening (e.g. EPDS)."
              />
              <Checkbox checked={form.fever} onChange={(v) => set({ fever: v })} label="Fever (38 °C or more)" />
            </div>
            <Field label="Notes">
              <TextArea value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
            </Field>
            {liveFlags.length > 0 && (
              <div className="stack-s">
                {liveFlags.map((f, i) => <FlagLine key={i} flag={f.flag} reason={f.reason} />)}
              </div>
            )}
            <div className="row gap-s">
              <div className="spacer" />
              <Button variant="ghost" onClick={cancelCheck}>Cancel</Button>
              <Button variant="primary" onClick={saveCheck} disabled={dayOfCheck < 0}>Save check</Button>
            </div>
          </div>
        </Card>
      )}

      <Card
        title="Postpartum checks"
        subtitle="Newest first"
        actions={history.length > 3 && <Button variant="ghost" onClick={() => setAllChecks(!allChecks)}>{allChecks ? 'Show latest 3' : `Show all ${history.length}`}</Button>}
      >
        <Table
          rows={allChecks ? history : history.slice(0, 3)}
          empty="No postpartum checks recorded yet."
          cols={[
            { head: '', cell: (c) => <FlagBadge flag={checkFlag(c)} /> },
            { head: 'Date', cell: (c) => <div><span style={{ whiteSpace: 'nowrap' }}>{formatDate(c.date)}</span><div className="muted small">Day {c.dayPostpartum}</div></div> },
            { head: 'BP', cell: (c) => (c.systolic != null && c.diastolic != null ? `${c.systolic}/${c.diastolic}` : '—') },
            { head: 'Bleeding', cell: (c) => c.bleeding },
            { head: 'Feeding', cell: (c) => c.feeding },
            {
              head: 'Concerns',
              cell: (c) => (c.woundOk && !c.moodConcern && !c.fever
                ? <span className="muted">None</span>
                : <span className="row gap-s wrap">{c.fever && <Tag tone="red">Fever</Tag>}{!c.woundOk && <Tag tone="amber">Wound</Tag>}{c.moodConcern && <Tag tone="amber">Mood</Tag>}</span>),
            },
            { head: 'Notes', cell: (c) => <span className="small">{c.notes}</span> },
          ]}
        />
      </Card>

      <Card title="6–8 week review" subtitle={`${done} of ${items.length} done · usually 6–8 weeks after birth`} collapsible defaultOpen={dayNow >= 35 || done > 0 || p.stage === 'closed'}>
        <div className="stack">
          <div className="meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% complete`}>
            <span className={pct === 100 ? 'full' : ''} style={{ width: `${pct}%` }} />
          </div>
          <Grid cols={2}>
            <div className="stack-s">
              <strong>Mother</strong>
              {MOTHER_REVIEW.map((i) => <Checkbox key={i.id} checked={!!p.sixWeekReview[i.id]} onChange={(v) => toggle(i.id, v)} label={i.label} />)}
            </div>
            <div className="stack-s">
              <strong>Baby</strong>
              {BABY_REVIEW(hasBoy).map((i) => <Checkbox key={i.id} checked={!!p.sixWeekReview[i.id]} onChange={(v) => toggle(i.id, v)} label={i.label} />)}
            </div>
          </Grid>
          {p.stage === 'closed' ? (
            <Note>This care episode is closed.</Note>
          ) : (
            <div className="row">
              <div className="spacer" />
              <Button variant="primary" onClick={closeEpisode}>Close care episode</Button>
            </div>
          )}
        </div>
      </Card>

      <Card title="Warning signs: tell parents to get urgent help" subtitle="Give this to every family at discharge." collapsible defaultOpen={false}>
        <Grid cols={2}>
          <div>
            <strong>Mother</strong>
            <ul className="small">
              <li>Heavy bleeding: soaking a pad every hour, or large clots</li>
              <li>Fever, shivering, or feeling very unwell</li>
              <li>Severe headache, blurred vision or flashing lights</li>
              <li>Chest pain or breathlessness</li>
              <li>Pain, swelling or redness in one calf</li>
              <li>Thoughts of self-harm or of harming the baby – urgent help the same day</li>
            </ul>
          </div>
          <div>
            <strong>Baby</strong>
            <ul className="small">
              <li>Poor feeding, or fewer wet nappies</li>
              <li>Yellow skin (jaundice) in the first 24 hours</li>
              <li>Temperature 38 °C or more</li>
              <li>Breathing problems: fast, grunting, pauses, or blue lips</li>
              <li>Unusually sleepy, floppy or hard to wake</li>
            </ul>
          </div>
        </Grid>
      </Card>
    </div>
  );
}
