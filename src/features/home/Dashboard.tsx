import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../../core/store';
import type { Alert, Patient } from '../../core/types';
import { computeAlerts, formatDate, todayISO, worst } from '../../core/clinical';
import { Button, Card, Dot, Empty, FlagBadge, Grid, PageHeader, Stat, StageBadge } from '../../ui';
import { flagRank, fullName, stageDetail } from './helpers';

export function Dashboard() {
  const { patients } = useStore();
  const navigate = useNavigate();
  const today = todayISO();

  const withAlerts = patients
    .filter((p) => p.stage !== 'closed')
    .map((p) => ({ p, alerts: computeAlerts(p, today) }))
    .map((x) => ({ ...x, flag: worst(...x.alerts.map((a) => a.level)) }));

  const needs = withAlerts
    .filter((x) => x.alerts.length > 0)
    .sort((a, b) => flagRank(a.flag) - flagRank(b.flag) || fullName(a.p).localeCompare(fullName(b.p)));
  const redCount = withAlerts.filter((x) => x.flag === 'red').length;
  const amberCount = withAlerts.filter((x) => x.flag === 'amber').length;

  const todays = patients
    .filter((p) => p.nextAppointment === today)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));

  const overdue: { p: Patient; a: Alert }[] = withAlerts.flatMap((x) =>
    x.alerts.filter((a) => a.source.startsWith('schedule')).map((a) => ({ p: x.p, a })),
  );

  return (
    <div className="stack">
      <PageHeader
        title="Today"
        subtitle={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={<Button variant="primary" onClick={() => navigate('/patients/new')}>New patient</Button>}
      />

      <Grid cols={3}>
        <Stat label="Need action now" value={redCount} hint={redCount ? 'Review today' : 'All clear'} flag={redCount ? 'red' : undefined} />
        <Stat label="Watch" value={amberCount} hint={amberCount ? 'Check at next contact' : 'All clear'} flag={amberCount ? 'amber' : undefined} />
        <Stat label="Appointments today" value={todays.length} hint={todays.length ? 'Listed below' : 'None booked'} />
      </Grid>

      <Card title="Patients to check first" subtitle="Most urgent at the top. Click a patient to see what to do.">
        {needs.length === 0 ? (
          <Empty title="No alerts right now.">Everyone is within normal limits. New alerts appear here after visits are recorded.</Empty>
        ) : (
          <div className="stack-s">
            {needs.map(({ p, alerts, flag }) => {
              const top = alerts[0];
              return (
                <Link key={p.id} to={`/patients/${p.id}/risk`} className={`attn card-${flag}`}>
                  <div className="row gap-s wrap">
                    <strong>{fullName(p)}</strong>
                    <StageBadge stage={p.stage} />
                    {stageDetail(p) && <span className="muted small">{stageDetail(p)}</span>}
                    <div className="spacer" />
                    <FlagBadge flag={top.level} />
                  </div>
                  <div className="attn-body">
                    <strong>{top.title}</strong>
                    <span className="muted"> · {top.reason}</span>
                    {alerts.length > 1 && <span className="muted small"> (+{alerts.length - 1} more)</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {todays.length === 0 && overdue.length === 0 ? (
        <p className="muted small">No appointments today and no overdue screenings.</p>
      ) : (
        <Grid cols={2}>
          {todays.length > 0 && (
            <Card title="Today's appointments" subtitle={formatDate(today)}>
              <div className="stack-s">
                {todays.map((p) => {
                  const f = worst(...computeAlerts(p, today).map((a) => a.level));
                  return (
                    <div key={p.id} className="row gap-s">
                      <Dot flag={f} />
                      <Link to={`/patients/${p.id}`}>{fullName(p)}</Link>
                      <span className="muted small">{stageDetail(p)}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {overdue.length > 0 && (
            <Card title="Overdue screenings" subtitle="Tests past their recommended weeks">
              <div className="stack-s">
                {overdue.map(({ p, a }) => (
                  <div key={`${p.id}-${a.id}`} className="row gap-s wrap">
                    <Dot flag={a.level} />
                    <Link to={`/patients/${p.id}/pregnancy`}>{fullName(p)}</Link>
                    <span className="muted">{a.title.replace(/^Overdue: /, '')}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </Grid>
      )}
    </div>
  );
}
