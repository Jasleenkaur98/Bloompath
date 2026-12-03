// Cycle tracker & fertile window.
import { useState } from 'react';
import type { CSSProperties } from 'react';
import type { ConceiveData, CycleEntry } from '../../core/types';
import { daysBetween, fertileWindow, formatDate, parseISO, todayISO } from '../../core/clinical';
import { uid } from '../../core/store';
import { Button, Card, FlagBadge, Field, Grid, Input, Note, Stat, Table, num } from '../../ui';
import { averageCycleLength, calendarStrip, cycleIrregular, latestCycle, sortCycles } from './logic';
import type { DayKind } from './logic';

const DAY_STYLE: Record<DayKind, CSSProperties> = {
  period: { background: 'var(--red-tint)', color: 'var(--red)' },
  fertile: { background: 'var(--green-tint)', color: 'var(--green)' },
  ovulation: { background: 'var(--green)', color: '#fff', fontWeight: 700 },
  nextPeriod: { background: '#fff', color: 'var(--red)', border: '2px solid var(--red)' },
  none: { background: 'var(--surface-2)', color: 'var(--muted)' },
};

function Legend({ kind, label }: { kind: DayKind; label: string }) {
  return (
    <span className="row gap-s small muted">
      <span style={{ ...DAY_STYLE[kind], width: 14, height: 14, borderRadius: 4, display: 'inline-block' }} />{label}
    </span>
  );
}

export function CycleSection({ data, onChange, readOnly }: { data: ConceiveData; onChange: (cycles: CycleEntry[]) => void; readOnly: boolean }) {
  const today = todayISO();
  const avg = averageCycleLength(data.cycles);
  const [start, setStart] = useState(today);
  const [len, setLen] = useState<number | undefined>(avg ? Math.round(avg) : 28);
  const latest = latestCycle(data.cycles);
  const fw = latest ? fertileWindow(latest.periodStart, latest.cycleLength) : undefined;
  const inWindow = fw ? today >= fw.start && today <= fw.end : false;
  const irregularCount = data.cycles.filter((c) => cycleIrregular(c.cycleLength)).length;

  const add = () => {
    if (!start || !len) return;
    onChange([...data.cycles, { id: uid(), periodStart: start, cycleLength: len }]);
  };
  const remove = (id: string) => onChange(data.cycles.filter((c) => c.id !== id));

  return (
    <Card title="Cycle tracker & fertile window" subtitle="Record the first day of each period. The app works out the fertile days." flag={irregularCount ? 'amber' : undefined}>
      <div className="stack">
        {fw && latest ? (
          <>
            <Grid cols={4}>
              <Stat label="Fertile days" value={<span style={{ fontSize: 20 }}>{formatDate(fw.start)} – {formatDate(fw.end)}</span>} hint="5 days before ovulation + ovulation day" />
              <Stat label="Estimated ovulation" value={<span style={{ fontSize: 20 }}>{formatDate(fw.ovulation)}</span>} hint="About 14 days before the next period" />
              <Stat label="Next period expected" value={<span style={{ fontSize: 20 }}>{formatDate(fw.nextPeriod)}</span>} hint={today > fw.nextPeriod ? `${daysBetween(fw.nextPeriod, today)} days late – suggest pregnancy test` : `Cycle length ${latest.cycleLength} days`} flag={today > fw.nextPeriod ? 'amber' : undefined} />
              <Stat label="Today" value={<span style={{ fontSize: 20 }}>{inWindow ? 'Fertile window' : 'Not fertile window'}</span>} flag={inWindow ? 'green' : undefined} hint={inWindow ? 'Good time for intercourse' : `Cycle day ${daysBetween(latest.periodStart, today) + 1}`} />
            </Grid>
            <div>
              <div style={{ display: 'flex', gap: 3, overflowX: 'auto', paddingBottom: 4 }}>
                {calendarStrip(latest.periodStart, latest.cycleLength, 35).map((d) => (
                  <div key={d.date} title={`${formatDate(d.date)} – cycle day ${d.cycleDay}`}
                    style={{ ...DAY_STYLE[d.kind], minWidth: 30, borderRadius: 6, padding: '4px 2px', textAlign: 'center', fontSize: 12, outline: d.date === today ? '2px solid var(--brand)' : undefined, outlineOffset: 1 }}>
                    <div style={{ fontSize: 10, opacity: 0.8 }}>{parseISO(d.date).toLocaleDateString('en-GB', { weekday: 'narrow' })}</div>
                    <div>{parseISO(d.date).getDate()}</div>
                  </div>
                ))}
              </div>
              <div className="row gap-m wrap" style={{ marginTop: 6 }}>
                <Legend kind="period" label="Period (approx. 5 days)" />
                <Legend kind="fertile" label="Fertile day" />
                <Legend kind="ovulation" label="Estimated ovulation" />
                <Legend kind="nextPeriod" label="Next period expected" />
                <span className="small muted">Outlined: today</span>
              </div>
            </div>
          </>
        ) : null}

        <div className="row gap-m wrap">
          <span><strong>Average cycle length:</strong> {avg != null ? `${avg} days` : '—'}</span>
          {avg != null && <FlagBadge flag={cycleIrregular(avg) ? 'amber' : 'green'} label={cycleIrregular(avg) ? 'Outside 21–35 days' : 'Regular range (21–35 days)'} />}
        </div>
        {irregularCount > 0 && (
          <Note tone="warn">{irregularCount} cycle{irregularCount > 1 ? 's are' : ' is'} shorter than 21 or longer than 35 days (irregular). Suggested next step: assess ovulation (e.g. mid-luteal progesterone, cycle hormones, ultrasound) and refer for fertility workup.</Note>
        )}

        <Table<CycleEntry>
          rows={sortCycles(data.cycles).reverse()}
          empty="No cycles yet. Add the first day of the last period below."
          cols={[
            { head: 'Period start', cell: (c) => formatDate(c.periodStart) },
            { head: 'Cycle length', cell: (c) => `${c.cycleLength} days`, className: 'num' },
            { head: 'Flag', cell: (c) => cycleIrregular(c.cycleLength) ? <FlagBadge flag="amber" label={c.cycleLength < 21 ? 'Short (<21 days)' : 'Long (>35 days)'} /> : <FlagBadge flag="green" label="Regular" /> },
            { head: '', cell: (c) => !readOnly && <Button variant="ghost" onClick={() => remove(c.id)} aria-label="Remove cycle">Remove</Button> },
          ]}
        />

        {!readOnly && (
          <div className="row gap-m wrap" style={{ alignItems: 'flex-end' }}>
            <Field label="First day of period">
              <Input type="date" value={start} max={today} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Cycle length (days)" help="From first day of one period to the day before the next">
              <Input type="number" min={10} max={90} value={len ?? ''} onChange={(e) => setLen(num(e.target.value))} style={{ width: 120 }} />
            </Field>
            <Button onClick={add} disabled={!start || !len}>Add cycle</Button>
          </div>
        )}
      </div>
    </Card>
  );
}
