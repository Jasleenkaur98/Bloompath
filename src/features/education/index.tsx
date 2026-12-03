// Education module: patient-facing week-by-week guide and stage guides.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Patient } from '../../core/types';
import { formatGA, patientGA, trimester } from '../../core/clinical';
import { Button, Card, Empty, Note, PageHeader, Segmented, Tag } from '../../ui';
import { PREGNANCY_WARNINGS, STAGE_GUIDES, WEEK_MAX, WEEK_MIN, guideForWeek } from './weeks';
import type { StageGuide } from './weeks';

const clampWeek = (w: number) => Math.min(WEEK_MAX, Math.max(WEEK_MIN, w));

export function WeekCard({ week, actions, highlight }: { week: number; actions?: ReactNode; highlight?: string }) {
  const g = guideForWeek(week);
  const w = clampWeek(week);
  return (
    <Card
      title={<span className="row gap-s wrap">Week {w} <Tag tone="brand">Trimester {trimester(w)}</Tag>{highlight && <Tag>{highlight}</Tag>}</span>}
      subtitle={`Baby is about the size of ${g.size}: about ${g.lengthCm.replace(/^~/, '')} cm${g.weightG ? `, ${g.weightG.replace(/^~/, '')} g` : ''} (${g.measure === 'CRL' ? 'crown–rump length' : 'head to heel'}, approximate).`}
      actions={actions}
    >
      <div className="stack">
      <div className="grid grid-lists">
        <div>
          <strong>Baby's development</strong>
          <ul className="small list">{g.baby.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <div>
          <strong>Common for mother</strong>
          <ul className="small list">{g.mother.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <div>
          <strong>What the clinic checks or offers</strong>
          <ul className="small list">{g.clinic.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </div>
      <Note><strong>Tip:</strong> {g.tip}</Note>
      </div>
    </Card>
  );
}

export function StageGuideCard({ guide }: { guide: StageGuide }) {
  return (
    <Card title={guide.title} subtitle={guide.intro}>
      <div className="grid grid-lists">
        {guide.sections.map((s) => (
          <div key={s.heading}>
            <strong>{s.heading}</strong>
            <ul className="small list">{s.items.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

function WarningCard({ items }: { items: string[] }) {
  return (
    <Card title="Warning signs – when to call the clinic" subtitle="Call the clinic or labour ward straight away; in an emergency call 112." flag="red">
      <ul className="small list">{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </Card>
  );
}

const printButton = <Button onClick={() => window.print()}>Print handout</Button>;

function WeekNav({ week, onChange, current }: { week: number; onChange: (w: number) => void; current?: number }) {
  return (
    <div className="row gap-s wrap">
      <Button variant="ghost" disabled={week <= WEEK_MIN} onClick={() => onChange(clampWeek(week - 1))}>← Week {clampWeek(week - 1)}</Button>
      {current != null && week !== current && <Button variant="ghost" onClick={() => onChange(current)}>This week</Button>}
      <Button variant="ghost" disabled={week >= WEEK_MAX} onClick={() => onChange(clampWeek(week + 1))}>Week {clampWeek(week + 1)} →</Button>
      <div className="spacer" />
      {current != null && printButton}
    </div>
  );
}

export function EducationTab({ patient: p }: { patient: Patient }) {
  const ga = p.stage === 'pregnancy' ? patientGA(p) : undefined;
  const current = ga ? clampWeek(ga.weeks) : undefined;
  const [week, setWeek] = useState<number | undefined>(current);

  if (p.stage === 'conceive') {
    return (
      <div className="stack">
        <div className="row"><div className="spacer" />{printButton}</div>
        <StageGuideCard guide={STAGE_GUIDES.conceive} />
        <WarningCard items={STAGE_GUIDES.conceive.warning} />
      </div>
    );
  }
  if (p.stage === 'postpartum' || p.stage === 'closed') {
    return (
      <div className="stack">
        <div className="row"><div className="spacer" />{printButton}</div>
        <StageGuideCard guide={STAGE_GUIDES.postpartum} />
        <WarningCard items={STAGE_GUIDES.postpartum.warning} />
      </div>
    );
  }
  // pregnancy or birth stage
  if (week == null || current == null) {
    return (
      <div className="stack">
        <Card>
          <Empty title="No due date (EDD) yet.">Enter the last period (LMP), scan or IVF transfer date in the Pregnancy tab; the matching week guide then appears here.</Empty>
        </Card>
        <WarningCard items={PREGNANCY_WARNINGS} />
      </div>
    );
  }
  return (
    <div className="stack">
      <WeekNav week={week} onChange={setWeek} current={current} />
      <WeekCard week={week} highlight={week === current ? `Now: ${formatGA(ga)}` : undefined} />
      <WarningCard items={PREGNANCY_WARNINGS} />
    </div>
  );
}

type GuideTab = 'conceive' | 'pregnancy' | 'postpartum';

export function EducationGuide() {
  const [tab, setTab] = useState<GuideTab>('pregnancy');
  const [week, setWeek] = useState(12);
  const quick = [
    { label: 'Trimester 1 (week 8)', w: 8 },
    { label: 'Trimester 2 (week 20)', w: 20 },
    { label: 'Trimester 3 (week 32)', w: 32 },
    { label: 'Due date (week 40)', w: 40 },
  ];
  return (
    <div className="stack">
      <PageHeader title="Week-by-week guide" subtitle="Plain-language information to share with patients. Sizes are approximate averages." actions={printButton} />
      <Segmented<GuideTab>
        value={tab}
        options={[{ value: 'conceive', label: 'Conceive' }, { value: 'pregnancy', label: 'Pregnancy' }, { value: 'postpartum', label: 'Postpartum' }]}
        onChange={setTab}
      />
      {tab === 'pregnancy' && (
        <>
          <WeekNav week={week} onChange={setWeek} />
          <Card>
            <div className="stack-s">
              <label className="row gap-m">
                <span className="field-label">Week {week}</span>
                <input
                  type="range"
                  min={WEEK_MIN}
                  max={WEEK_MAX}
                  value={week}
                  onChange={(e) => setWeek(Number(e.target.value))}
                  style={{ flex: 1 }}
                  aria-label="Pregnancy week"
                />
              </label>
              <div className="row gap-s wrap">
                <span className="muted small">Jump to:</span>
                {quick.map((q) => (
                  <Button key={q.w} variant={week === q.w ? 'secondary' : 'ghost'} onClick={() => setWeek(q.w)}>{q.label}</Button>
                ))}
              </div>
            </div>
          </Card>
          <WeekCard week={week} />
          <WarningCard items={PREGNANCY_WARNINGS} />
        </>
      )}
      {tab === 'conceive' && (
        <>
          <StageGuideCard guide={STAGE_GUIDES.conceive} />
          <WarningCard items={STAGE_GUIDES.conceive.warning} />
        </>
      )}
      {tab === 'postpartum' && (
        <>
          <StageGuideCard guide={STAGE_GUIDES.postpartum} />
          <WarningCard items={STAGE_GUIDES.postpartum.warning} />
        </>
      )}
    </div>
  );
}
