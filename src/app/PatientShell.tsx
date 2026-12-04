// Patient page: header with key facts + journey bar + tabs. Each tab is owned by a feature module.
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { usePortal } from '../auth/portal';
import { TherapyTab } from '../portals/TherapyTab';
import { usePatient } from '../core/store';
import type { Patient, Stage } from '../core/types';
import { ageYears, computeAlerts, formatDate, formatGA, patientGA, riskScore, trimester } from '../core/clinical';
import { FlagBadge, StageBadge } from '../ui';
import { PatientOverview } from '../features/home';
import { ConceiveTab } from '../features/conceive';
import { PregnancyTab } from '../features/pregnancy';
import { RiskTab } from '../features/risk';
import { BirthTab, PostpartumTab } from '../features/birth';
import { EducationTab } from '../features/education';

const STEPS = ['Conceive', 'Trimester 1', 'Trimester 2', 'Trimester 3', 'Birth', 'Postpartum'];

function journeyIndex(p: Patient): number {
  const order: Record<Stage, number> = { conceive: 0, pregnancy: 1, birth: 4, postpartum: 5, closed: 6 };
  if (p.stage === 'pregnancy') {
    const ga = patientGA(p);
    return ga ? trimester(ga.weeks) : 1;
  }
  return order[p.stage];
}

export function JourneyBar({ patient }: { patient: Patient }) {
  const idx = journeyIndex(patient);
  return (
    <div className="journey" aria-label="Care journey">
      {STEPS.map((s, i) => (
        <div key={s} className={`journey-step ${i < idx ? 'done' : i === idx ? 'current' : ''}`}>{s}</div>
      ))}
    </div>
  );
}

export default function PatientShell() {
  const { id } = useParams();
  const p = usePatient(id);
  const location = useLocation();
  const navigate = useNavigate();
  const { act } = usePortal();
  const viewed = p?.id;
  // Log record views once per patient opened.
  useEffect(() => { if (viewed) act('Viewed record', undefined, viewed); }, [viewed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <div className="empty"><strong>Patient not found.</strong> <Link to="/patients">Back to patients</Link></div>;
  const ga = p.stage === 'pregnancy' ? patientGA(p) : undefined;
  const alerts = computeAlerts(p);
  const red = alerts.filter((a) => a.level === 'red').length;
  const risk = riskScore(p);
  const tabs = [
    { to: 'overview', label: 'Overview' },
    { to: 'therapy', label: 'Therapy' },
    { to: 'conceive', label: 'Conceive' },
    { to: 'pregnancy', label: 'Pregnancy' },
    { to: 'risk', label: `Risk & alerts${alerts.length ? ` (${alerts.length})` : ''}` },
    { to: 'birth', label: 'Birth' },
    { to: 'postpartum', label: 'Postpartum' },
    { to: 'education', label: 'Education' },
  ];
  const current = tabs.find((t) => location.pathname.endsWith('/' + t.to))?.to ?? 'overview';
  return (
    <div>
      <div className="patient-head">
        <div className="row gap-m wrap">
          <div>
            <div className="row gap-s wrap">
              <h1 style={{ margin: 0 }}>{p.firstName} {p.lastName}</h1>
              <StageBadge stage={p.stage} />
            </div>
            <div className="muted small" style={{ marginTop: 4 }}>
              {[
                `${ageYears(p.dob)} years`,
                ga && `Week ${formatGA(ga)}`,
                p.pregnancy.edd && p.stage === 'pregnancy' && `Due ${formatDate(p.pregnancy.edd)}`,
              ].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="spacer" />
          <FlagBadge flag={risk.level} label={`${risk.level === 'red' ? 'High' : risk.level === 'amber' ? 'Moderate' : 'Low'} risk`} />
          {alerts.length > 0 && <Link to="risk" style={{ textDecoration: 'none' }}><FlagBadge flag={red ? 'red' : 'amber'} label={`${alerts.length} alert${alerts.length > 1 ? 's' : ''}`} /></Link>}
          <Link className="btn btn-secondary" to={`/patients/${p.id}/edit`}>Edit details</Link>
        </div>
        <JourneyBar patient={p} />
      </div>
      <nav className="tabs" aria-label="Patient sections">
        {tabs.map((t) => <NavLink key={t.to} to={t.to} className={({ isActive }) => (isActive ? 'active' : '')}>{t.label}</NavLink>)}
      </nav>
      <label className="field tabs-select">
        <span className="field-label">Section</span>
        <select className="input" value={current} onChange={(e) => navigate(e.target.value)}>
          {tabs.map((t) => <option key={t.to} value={t.to}>{t.label}</option>)}
        </select>
      </label>
      <Routes>
        <Route index element={<Navigate to={p.stage === 'conceive' ? 'conceive' : p.stage === 'postpartum' ? 'postpartum' : p.stage === 'birth' ? 'birth' : 'overview'} replace />} />
        <Route path="overview" element={<PatientOverview patient={p} />} />
        <Route path="therapy" element={<TherapyTab patient={p} />} />
        <Route path="conceive" element={<ConceiveTab patient={p} />} />
        <Route path="pregnancy" element={<PregnancyTab patient={p} />} />
        <Route path="risk" element={<RiskTab patient={p} />} />
        <Route path="birth" element={<BirthTab patient={p} />} />
        <Route path="postpartum" element={<PostpartumTab patient={p} />} />
        <Route path="education" element={<EducationTab patient={p} />} />
      </Routes>
    </div>
  );
}
