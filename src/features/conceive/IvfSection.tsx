// IVF / ICSI / FET treatment cycles with a step timeline.
import type { CSSProperties } from 'react';
import type { IvfCycle, IvfStepKey } from '../../core/types';
import { formatDate, todayISO } from '../../core/clinical';
import { uid } from '../../core/store';
import { Button, Card, Empty, Field, FlagBadge, Grid, Input, Note, Segmented, Tag, TextArea, num } from '../../ui';
import { IVF_STEPS, betaHcgFlag, ivfEdd, pregnancyTestDue, stepStates } from './logic';
import type { StepState } from './logic';

const FET_HIDDEN: IvfStepKey[] = ['stimulation', 'trigger', 'retrieval', 'fertilisation'];

const DOT: Record<StepState, CSSProperties> = {
  done: { background: 'var(--green)', borderColor: 'var(--green)', color: '#fff' },
  next: { background: 'var(--brand)', borderColor: 'var(--brand)', color: '#fff' },
  upcoming: { background: '#fff', borderColor: 'var(--brand-2)', color: 'var(--brand)' },
  unset: { background: '#fff', borderColor: 'var(--line)', color: 'var(--muted)' },
};
const STATE_LABEL: Record<StepState, string> = { done: 'Done', next: 'Next', upcoming: 'Planned', unset: 'No date' };

export const newIvfCycle = (): IvfCycle => ({
  id: uid(), protocol: 'antagonist', treatment: 'IVF', steps: { consultation: todayISO() }, embryoDay: 5, outcome: 'ongoing', notes: '',
});

function CycleCard({ c, index, onChange, onRemove, readOnly }: { c: IvfCycle; index: number; onChange: (c: IvfCycle) => void; onRemove: () => void; readOnly: boolean }) {
  const today = todayISO();
  const states = stepStates(c, today);
  const isFet = c.treatment === 'FET';
  const steps = IVF_STEPS.filter((s) => !(isFet && FET_HIDDEN.includes(s.key)));
  const set = (patch: Partial<IvfCycle>) => onChange({ ...c, ...patch });
  const setStep = (k: IvfStepKey, v: string) => {
    const s = { ...c.steps };
    if (v) s[k] = v; else delete s[k];
    onChange({ ...c, steps: s });
  };
  const transfer = c.steps.transfer;
  const day = c.embryoDay ?? 5;
  const testDue = transfer ? pregnancyTestDue(transfer, day) : undefined;
  const edd = ivfEdd(c);
  const hcg = betaHcgFlag(c.betaHcg);
  const outcomeFlag = c.outcome === 'positive' ? 'green' : c.outcome === 'negative' || c.outcome === 'cancelled' ? 'amber' : undefined;

  return (
    <Card
      title={<span className="row gap-s">Cycle {index + 1}: {c.treatment} <Tag>{c.protocol}</Tag></span>}
      subtitle={c.steps.consultation ? `Started ${formatDate(c.steps.consultation)}` : undefined}
      flag={outcomeFlag}
      actions={!readOnly && <Button variant="ghost" onClick={() => { if (window.confirm('Delete this treatment cycle?')) onRemove(); }}>Delete</Button>}
    >
      <div className="stack">
        {/* Horizontal step timeline */}
        <div style={{ display: 'flex', overflowX: 'auto', paddingBottom: 4 }}>
          {steps.map((s, i) => {
            const st = states[s.key];
            return (
              <div key={s.key} style={{ flex: '1 0 130px', minWidth: 130, position: 'relative', textAlign: 'center', padding: '0 4px' }}>
                {i > 0 && <div style={{ position: 'absolute', top: 13, left: 0, right: '50%', height: 2, background: st === 'done' ? 'var(--green)' : 'var(--line)' }} />}
                {i < steps.length - 1 && <div style={{ position: 'absolute', top: 13, left: '50%', right: 0, height: 2, background: states[steps[i + 1].key] === 'done' ? 'var(--green)' : 'var(--line)' }} />}
                <div style={{ ...DOT[st], position: 'relative', width: 28, height: 28, borderRadius: '50%', border: '2px solid', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
                  {st === 'done' ? '✓' : i + 1}
                </div>
                <div className="small" style={{ fontWeight: 500, marginTop: 4 }}>{isFet && s.key === 'consultation' ? 'Consultation / lining prep' : s.label}</div>
                <div className="small muted">{STATE_LABEL[st]}</div>
                <Input type="date" aria-label={`${s.label} date`} value={c.steps[s.key] ?? ''} onChange={(e) => setStep(s.key, e.target.value)} style={{ fontSize: 12, padding: '4px 6px', marginTop: 4 }} />
              </div>
            );
          })}
        </div>

        {transfer && (
          <Note>
            Transfer on {formatDate(transfer)} (day-{day} embryo). <strong>Pregnancy test (beta-hCG) due: {testDue && formatDate(testDue)}</strong>
            {' '}({day === 5 ? 'transfer + 9 days' : 'transfer + 11 days'}). If pregnant, due date (EDD) would be <strong>{edd && formatDate(edd)}</strong>.
          </Note>
        )}

        <Grid cols={3}>
          <Field label="Treatment">
            <Segmented value={c.treatment} options={[{ value: 'IVF', label: 'IVF' }, { value: 'ICSI', label: 'ICSI' }, { value: 'FET', label: 'Frozen transfer (FET)' }]}
              onChange={(v) => set({ treatment: v, protocol: v === 'FET' ? 'frozen embryo transfer' : c.protocol === 'frozen embryo transfer' ? 'antagonist' : c.protocol })} />
          </Field>
          <Field label="Protocol" wide>
            <Segmented value={c.protocol} options={[{ value: 'antagonist', label: 'Antagonist' }, { value: 'long agonist', label: 'Long agonist' }, { value: 'natural', label: 'Natural cycle' }, { value: 'frozen embryo transfer', label: 'Frozen embryo transfer' }]} onChange={(v) => set({ protocol: v })} />
          </Field>
        </Grid>
        <Grid cols={4}>
          {!isFet && (
            <Field label="Eggs retrieved (oocytes)">
              <Input type="number" min={0} value={c.eggsRetrieved ?? ''} onChange={(e) => set({ eggsRetrieved: num(e.target.value) })} />
            </Field>
          )}
          {!isFet && (
            <Field label="Embryos fertilised" help="Eggs fertilised normally (2PN)">
              <Input type="number" min={0} value={c.embryosFertilised ?? ''} onChange={(e) => set({ embryosFertilised: num(e.target.value) })} />
            </Field>
          )}
          <Field label="Embryo age at transfer">
            <Segmented value={String(day) as '3' | '5'} options={[{ value: '3', label: 'Day 3' }, { value: '5', label: 'Day 5 (blastocyst)' }]} onChange={(v) => set({ embryoDay: v === '3' ? 3 : 5 })} />
          </Field>
          <Field label="Embryos transferred" help="Single embryo transfer is recommended in most cases">
            <Input type="number" min={0} max={3} value={c.embryosTransferred ?? ''} onChange={(e) => set({ embryosTransferred: num(e.target.value) })} />
          </Field>
          <Field label="Pregnancy hormone (beta-hCG), IU/L" help={hcg ? <span className="row gap-s"><FlagBadge flag={hcg.flag} />{hcg.text}</span> : 'Below 5 negative, above 25 positive'}>
            <Input type="number" min={0} value={c.betaHcg ?? ''} onChange={(e) => set({ betaHcg: num(e.target.value) })} />
          </Field>
        </Grid>
        {c.embryosTransferred != null && c.embryosTransferred >= 2 && (
          <Note tone="warn">{c.embryosTransferred} embryos transferred: higher chance of twins (multiple pregnancy) – flag as higher risk if pregnant.</Note>
        )}
        <Field label="Outcome">
          <Segmented value={c.outcome} options={[{ value: 'ongoing', label: 'Ongoing' }, { value: 'positive', label: 'Positive' }, { value: 'negative', label: 'Negative' }, { value: 'cancelled', label: 'Cancelled' }]} onChange={(v) => set({ outcome: v })} />
        </Field>
        <Field label="Notes" wide>
          <TextArea value={c.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Medication, doses, embryo quality…" />
        </Field>
      </div>
    </Card>
  );
}

export function IvfSection({ cycles, onChange, readOnly }: { cycles: IvfCycle[]; onChange: (c: IvfCycle[]) => void; readOnly: boolean }) {
  const add = () => onChange([...cycles, newIvfCycle()]);
  return (
    <Card title="Fertility treatment (IVF / ICSI / FET)" subtitle="One card per treatment cycle. Enter dates as they are planned; the timeline updates itself." collapsible defaultOpen={cycles.length > 0}
      actions={!readOnly && cycles.length > 0 && <Button onClick={add}>Add treatment cycle</Button>}>
      {cycles.length === 0 ? (
        <Empty title="No treatment cycles yet" action={!readOnly && <Button onClick={add}>Add treatment cycle</Button>}>
          Add a cycle when the patient starts IVF, ICSI or a frozen embryo transfer (FET).
        </Empty>
      ) : (
        <div className="stack">
          {cycles.map((c, i) => (
            <CycleCard key={c.id} c={c} index={i} readOnly={readOnly}
              onChange={(nc) => onChange(cycles.map((x) => (x.id === nc.id ? nc : x)))}
              onRemove={() => onChange(cycles.filter((x) => x.id !== c.id))} />
          ))}
        </div>
      )}
    </Card>
  );
}
