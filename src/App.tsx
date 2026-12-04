import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ScopedStore, StoreProvider, useStore } from './core/store';
import { patientFlag } from './core/clinical';
import { HOME, clinicalPatientIds } from './auth/access';
import type { Account, Role } from './auth/access';
import { PortalProvider, usePortal } from './auth/portal';
import { LoginPage } from './auth/LoginPage';
import { PortalLayout } from './portals/PortalLayout';
import { PatientPortal } from './portals/PatientPortal';
import { AdminPortal } from './portals/AdminPortal';
import PatientShell from './app/PatientShell';
import { Dashboard, PatientList, PatientForm } from './features/home';
import { ComplicationLibrary } from './features/risk';
import { EducationGuide } from './features/education';

/** Shows a portal only to its own role; everyone else is sent to their own home or to a login. */
function Guard({ role, children }: { role: Role; children: (user: Account) => React.ReactNode }) {
  const { user } = usePortal();
  const { pathname } = useLocation();
  if (!user) return <Navigate to={pathname === '/' ? '/login/patient' : `/login/${role}`} replace />;
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />;
  return children(user);
}

function StaffPages() {
  const { patients } = useStore();
  const redCount = patients.filter((p) => patientFlag(p) === 'red').length;
  return (
    <PortalLayout
      nav={[
        { to: '/', end: true, label: <>Today {redCount > 0 && <span className="nav-count">{redCount}</span>}</> },
        { to: '/patients', label: 'Patients' },
        { to: '/library', label: 'Complications' },
        { to: '/guide', label: 'Guide' },
      ]}
      footer="BloomPath provides decision support only. Alerts and schedules follow common guideline thresholds and must be reviewed by the clinic's medical lead; the clinician makes every clinical decision."
    >
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/patients" element={<PatientList />} />
        <Route path="/patients/new" element={<PatientForm />} />
        <Route path="/patients/:id/edit" element={<PatientForm />} />
        <Route path="/patients/:id/*" element={<PatientShell />} />
        <Route path="/library" element={<ComplicationLibrary />} />
        <Route path="/guide" element={<EducationGuide />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PortalLayout>
  );
}

/** Staff work on a patient list limited to their care-team assignments. */
function StaffPortal({ user }: { user: Account }) {
  const { data, act } = usePortal();
  return (
    <ScopedStore
      ids={clinicalPatientIds(data, user)}
      onAdd={(id) => act('Registered patient', (d) => ({ ...d, careTeam: [...d.careTeam, { patientId: id, staffId: user.id }] }), id)}
      onChange={(id) => act('Updated patient record', undefined, id)}
    >
      <StaffPages />
    </ScopedStore>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <PortalProvider>
        <HashRouter>
          <Routes>
            <Route path="/login/:role?" element={<LoginPage />} />
            <Route path="/patient/*" element={<Guard role="patient">{(u) => <PatientPortal user={u} />}</Guard>} />
            <Route path="/admin/*" element={<Guard role="admin">{(u) => <AdminPortal user={u} />}</Guard>} />
            <Route path="/*" element={<Guard role="staff">{(u) => <StaffPortal user={u} />}</Guard>} />
          </Routes>
        </HashRouter>
      </PortalProvider>
    </StoreProvider>
  );
}
