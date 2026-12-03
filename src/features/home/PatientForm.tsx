import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePatient, useStore } from '../../core/store';
import type { DatingMethod, ISODate, Patient, PregnancyData, Stage } from '../../core/types';
import { emptyPatient } from '../../core/seed';
import { ageYears, bmi, bmiCategory, computeEdd, daysBetween, formatDate, formatGA, gaFromEdd, todayISO, trimester } from '../../core/clinical';
import { Button, Card, Empty, Field, Grid, Input, Note, PageHeader, Segmented, Select, num } from '../../ui';

/** EDD only when the selected dating method has all the data it needs (no silent fallback to old LMP). */
const previewEdd = (p: PregnancyData): ISODate | undefined => {
  if (p.datingMethod === 'lmp' && !p.lmp) return undefined;
  if (p.datingMethod === 'scan' && (!p.scanDate || p.scanGaDays == null)) return undefined;
  if (p.datingMethod === 'ivf' && !p.ivfTransferDate) return undefined;
  return computeEdd(p);
};

const Err = ({ children }: { children?: ReactNode }) =>
  children ? <span className="field-error">{children}</span> : null;

export function PatientForm() {
  const { id } = useParams();
  const existing = usePatient(id);
  const isEdit = Boolean(id);
  if (isEdit && !existing) {
    return <Empty title="Patient not found." action={<Link to="/patients">Back to patients</Link>}>The patient may have been deleted.</Empty>;
  }
  return <FormInner key={id ?? 'new'} existing={existing} />;
}

function FormInner({ existing }: { existing?: Patient }) {
  const { addPatient, updatePatient, deletePatient } = useStore();
  const navigate = useNavigate();
  const [d, setD] = useState<Patient>(() => existing ?? { ...emptyPatient(), dob: '' });
  const [tried, setTried] = useState(false);
  const today = todayISO();

  const set = <K extends keyof Patient>(k: K, v: Patient[K]) => setD((x) => ({ ...x, [k]: v }));
  const setPreg = (patch: Partial<PregnancyData>) => setD((x) => ({ ...x, pregnancy: { ...x.pregnancy, ...patch } }));
  const preg = d.pregnancy;

  const errors = {
    firstName: d.firstName.trim() ? '' : 'Please enter the first name.',
    lastName: d.lastName.trim() ? '' : 'Please enter the last name.',
    dob: !d.dob ? 'Please enter the date of birth.' : d.dob > today ? 'Date of birth cannot be in the future.' : ageYears(d.dob) < 10 || ageYears(d.dob) > 65 ? 'Please check the date of birth (age looks unusual).' : '',
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const b = bmi(d.heightCm, d.weightKg);
  const edd = previewEdd(preg);
  const ga = edd ? gaFromEdd(edd, today) : undefined;
  const scanWeeks = preg.scanGaDays != null ? Math.floor(preg.scanGaDays / 7) : undefined;
  const scanDays = preg.scanGaDays != null ? preg.scanGaDays % 7 : undefined;
  const setScanGa = (w?: number, dd?: number) => setPreg({ scanGaDays: w == null && dd == null ? undefined : (w ?? 0) * 7 + (dd ?? 0) });

  const save = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (hasErrors) return;
    const pregnancy: PregnancyData = { ...preg, edd: computeEdd(preg) };
    const p: Patient = {
      ...d,
      firstName: d.firstName.trim(),
      lastName: d.lastName.trim(),
      pregnancy,
      risk: { ...d.risk, ivfConception: d.risk.ivfConception || (d.stage === 'pregnancy' && preg.datingMethod === 'ivf') },
    };
    if (existing) updatePatient(p.id, () => p);
    else addPatient(p);
    navigate(`/patients/${p.id}`);
  };

  const remove = () => {
    if (!existing) return;
    if (confirm(`Delete ${existing.firstName} ${existing.lastName} and all her records? This cannot be undone.`)) {
      deletePatient(existing.id);
      navigate('/patients');
    }
  };

  return (
    <form className="stack" onSubmit={save} noValidate>
      <PageHeader
        title={existing ? `Edit ${existing.firstName} ${existing.lastName}` : 'New patient'}
        subtitle="Only name and date of birth are required. You can add the rest later."
      />

      <Card title="Basic details" subtitle="Required">
        <Grid cols={3}>
          <Field label="First name *"><Input value={d.firstName} aria-invalid={tried && !!errors.firstName} onChange={(e) => set('firstName', e.target.value)} autoFocus={!existing} />{tried && <Err>{errors.firstName}</Err>}</Field>
          <Field label="Last name *"><Input value={d.lastName} aria-invalid={tried && !!errors.lastName} onChange={(e) => set('lastName', e.target.value)} />{tried && <Err>{errors.lastName}</Err>}</Field>
          <Field label="Date of birth *" help={d.dob && !errors.dob ? `${ageYears(d.dob)} years old` : undefined}>
            <Input type="date" value={d.dob} max={today} aria-invalid={tried && !!errors.dob} onChange={(e) => set('dob', e.target.value)} />{tried && <Err>{errors.dob}</Err>}
          </Field>
        </Grid>
      </Card>

      <Card title="Stage" subtitle="Where is she in her care journey?">
        <div className="stack">
          <Segmented<Stage>
            value={d.stage}
            onChange={(v) => set('stage', v)}
            options={[{ value: 'conceive', label: 'Trying to conceive' }, { value: 'pregnancy', label: 'Pregnant' }, { value: 'birth', label: 'Birth' }, { value: 'postpartum', label: 'Postpartum' }, { value: 'closed', label: 'Closed' }]}
          />

          {d.stage === 'pregnancy' && (
            <>
              <Field label="How is the pregnancy dated?" help="Use the ultrasound date if the scan differs clearly from the period date; IVF dates are the most exact.">
                <Segmented<DatingMethod>
                  value={preg.datingMethod}
                  onChange={(v) => setPreg({ datingMethod: v })}
                  options={[{ value: 'lmp', label: 'Last period (LMP)' }, { value: 'scan', label: 'Ultrasound' }, { value: 'ivf', label: 'IVF transfer' }]}
                />
              </Field>
              <Grid cols={3}>
                {preg.datingMethod === 'lmp' && (
                  <>
                    <Field label="First day of last period (LMP)"><Input type="date" max={today} value={preg.lmp ?? ''} onChange={(e) => setPreg({ lmp: e.target.value || undefined })} /></Field>
                    <Field label="Usual cycle length (days)" help="28 if unsure. Adjusts the due date."><Input type="number" min={20} max={45} value={preg.cycleLength} onChange={(e) => setPreg({ cycleLength: num(e.target.value) ?? 28 })} /></Field>
                  </>
                )}
                {preg.datingMethod === 'scan' && (
                  <>
                    <Field label="Scan date"><Input type="date" max={today} value={preg.scanDate ?? ''} onChange={(e) => setPreg({ scanDate: e.target.value || undefined })} /></Field>
                    <Field label="Gestational age at scan (GA)" help="Weeks + days from the scan report, e.g. 8 + 3.">
                      <div className="row gap-s">
                        <Input type="number" min={4} max={42} placeholder="weeks" aria-label="Weeks at scan" value={scanWeeks ?? ''} onChange={(e) => setScanGa(num(e.target.value), scanDays)} />
                        <span>+</span>
                        <Input type="number" min={0} max={6} placeholder="days" aria-label="Days at scan" value={scanDays ?? ''} onChange={(e) => setScanGa(scanWeeks, Math.min(6, num(e.target.value) ?? 0))} />
                      </div>
                    </Field>
                  </>
                )}
                {preg.datingMethod === 'ivf' && (
                  <>
                    <Field label="Embryo transfer date"><Input type="date" max={today} value={preg.ivfTransferDate ?? ''} onChange={(e) => setPreg({ ivfTransferDate: e.target.value || undefined })} /></Field>
                    <Field label="Embryo age at transfer" help="Day 5 = blastocyst.">
                      <Segmented<'3' | '5'> value={String(preg.ivfEmbryoDay ?? 5) as '3' | '5'} onChange={(v) => setPreg({ ivfEmbryoDay: v === '3' ? 3 : 5 })} options={[{ value: '3', label: 'Day 3' }, { value: '5', label: 'Day 5' }]} />
                    </Field>
                  </>
                )}
              </Grid>

              {edd && ga ? (
                ga.totalDays < 0 || ga.totalDays > 44 * 7 ? (
                  <Note tone="warn">These dates give a due date of {formatDate(edd)} (week {formatGA(ga)} today), which is not plausible. Please check the dates.</Note>
                ) : (
                  <Note>
                    Due date (EDD): <strong>{formatDate(edd)}</strong> · Today: <strong>week {formatGA(ga)}</strong> (trimester {trimester(ga.weeks)}) · {Math.max(0, daysBetween(today, edd))} days to go
                  </Note>
                )
              ) : (
                <p className="muted small">Enter the dates above to calculate the due date (EDD) and current week.</p>
              )}

              <Grid cols={2}>
                <Field label="Pregnancies incl. this (gravida)"><Input type="number" min={1} max={20} value={preg.gravida} onChange={(e) => setPreg({ gravida: num(e.target.value) ?? 1 })} /></Field>
                <Field label="Previous births (para)" help="Births from 24 weeks."><Input type="number" min={0} max={20} value={preg.para} onChange={(e) => setPreg({ para: num(e.target.value) ?? 0 })} /></Field>
                <Field label="Number of babies">
                  <Segmented<'1' | '2' | '3'> value={String(Math.min(3, preg.fetuses)) as '1' | '2' | '3'} onChange={(v) => setPreg({ fetuses: Number(v) })} options={[{ value: '1', label: 'One' }, { value: '2', label: 'Twins' }, { value: '3', label: '3+' }]} />
                </Field>
                <Field label="Blood group" help="Rh-negative triggers the Anti-D reminder.">
                  <Select value={preg.bloodGroup ?? ''} onChange={(e) => setPreg({ bloodGroup: e.target.value || undefined })}>
                    <option value="">Not known yet</option>
                    {['O', 'A', 'B', 'AB'].flatMap((g) => [`${g} Rh+`, `${g} Rh-`]).map((g) => <option key={g} value={g}>{g}</option>)}
                  </Select>
                </Field>
              </Grid>
            </>
          )}
        </div>
      </Card>

      <Card title="Contact and clinic details" subtitle="Optional. Add now or later." collapsible defaultOpen={!!existing}>
        <Grid cols={2}>
          <Field label="Phone"><Input type="tel" value={d.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+49 …" /></Field>
          <Field label="Email"><Input type="email" value={d.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Partner / support person"><Input value={d.partnerName} onChange={(e) => set('partnerName', e.target.value)} /></Field>
          <Field label="Preferred language">
            <Segmented<Patient['language']> value={d.language} onChange={(v) => set('language', v)} options={[{ value: 'de', label: 'German' }, { value: 'en', label: 'English' }, { value: 'other', label: 'Other' }]} />
          </Field>
          <Field label="Health insurance" help="e.g. TK, AOK, private"><Input value={d.insurance} onChange={(e) => set('insurance', e.target.value)} /></Field>
          <Field label="Next appointment"><Input type="date" value={d.nextAppointment ?? ''} onChange={(e) => set('nextAppointment', e.target.value || undefined)} /></Field>
        </Grid>
      </Card>

      <Card title="Height and weight" subtitle="Optional. Used for BMI and weight-gain guidance." collapsible defaultOpen={!!existing}>
        <Grid cols={3}>
          <Field label="Height (cm)"><Input type="number" inputMode="numeric" min={120} max={220} value={d.heightCm ?? ''} onChange={(e) => set('heightCm', num(e.target.value))} /></Field>
          <Field label="Weight before pregnancy (kg)" help="Self-reported is fine."><Input type="number" inputMode="decimal" min={30} max={250} step="0.1" value={d.weightKg ?? ''} onChange={(e) => set('weightKg', num(e.target.value))} /></Field>
          <Field label="Body mass index (BMI)" help="Calculated automatically.">
            <div style={{ padding: '8px 0' }}>{b != null ? <><strong>{b}</strong> <span className="muted">· {bmiCategory(b)}</span></> : <span className="muted">Enter height and weight</span>}</div>
          </Field>
        </Grid>
      </Card>

      {tried && hasErrors && <div role="alert"><Note tone="warn">Please fix the highlighted fields above.</Note></div>}

      <div className="form-actions row gap-s">
        <Button variant="primary" type="submit">{existing ? 'Save changes' : 'Save patient'}</Button>
        <Button type="button" onClick={() => navigate(existing ? `/patients/${existing.id}` : '/patients')}>Cancel</Button>
        <div className="spacer" />
        {existing && <Button type="button" variant="danger" onClick={remove}>Delete patient</Button>}
      </div>
    </form>
  );
}
