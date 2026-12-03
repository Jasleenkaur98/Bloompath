// Pregnancy tab: dating, this week, record a visit, screening schedule, visit history.
import { useState } from 'react';
import type { Patient } from '../../core/types';
import { computeEdd, gaFromEdd, todayISO, trimester } from '../../core/clinical';
import { Button, Card, Empty } from '../../ui';
import { DatingCard, DatingEditor } from './Dating';
import { NextVisit, ScreeningSchedule } from './Screenings';
import { VisitForm } from './VisitForm';
import { VisitHistory } from './VisitHistory';
import { thisWeek } from './helpers';

function ThisWeek({ edd }: { edd: string }) {
  const ga = gaFromEdd(edd, todayISO());
  const t = thisWeek(ga.weeks);
  return (
    <Card title={`This week: week ${Math.max(0, ga.weeks)} (trimester ${trimester(ga.weeks)})`}>
      <p><strong>Baby:</strong> {t.baby}</p>
      <p style={{ margin: 0 }}><strong>What to check:</strong> {t.check}</p>
    </Card>
  );
}

export function PregnancyTab({ patient }: { patient: Patient }) {
  const [recording, setRecording] = useState(false);
  const p = patient.pregnancy;
  const edd = p.edd ?? computeEdd(p);
  const hasData = !!edd || !!p.lmp || p.visits.length > 0 || Object.keys(p.screeningsDone).length > 0;

  if (patient.stage !== 'pregnancy' && !hasData) {
    return (
      <Empty title="No pregnancy recorded yet">
        {patient.stage === 'conceive'
          ? 'When a pregnancy is confirmed, change the stage to Pregnancy in “Edit details”, then come back here to enter the dating (last period, scan or IVF transfer).'
          : 'This patient has no pregnancy data. To start a pregnancy record, set the stage to Pregnancy in “Edit details”.'}
      </Empty>
    );
  }

  if (!edd) {
    return (
      <div className="stack">
        <Empty title="This pregnancy is not dated yet">
          Enter the first day of the last period (LMP), a dating scan or the IVF transfer date. The app then calculates the due date (EDD), the week of pregnancy and the screening schedule.
        </Empty>
        <Card title="Date the pregnancy">
          <DatingEditor patient={patient} primary />
        </Card>
      </div>
    );
  }

  return (
    <div className="stack">
      <DatingCard patient={patient} />
      {recording
        ? <VisitForm patient={patient} edd={edd} onClose={() => setRecording(false)} />
        : (
          <div className="row gap-m wrap">
            <div style={{ flex: '1 1 320px' }}><NextVisit patient={patient} /></div>
            <Button variant="primary" onClick={() => setRecording(true)}>Record a visit</Button>
          </div>
        )}
      <ThisWeek edd={edd} />
      <ScreeningSchedule patient={patient} />
      <VisitHistory patient={patient} />
    </div>
  );
}
