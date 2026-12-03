import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { StoreProvider, useStore } from './core/store';
import { patientFlag } from './core/clinical';
import PatientShell from './app/PatientShell';
import { Dashboard, PatientList, PatientForm } from './features/home';
import { ComplicationLibrary } from './features/risk';
import { EducationGuide } from './features/education';

function Sidebar() {
  const { patients, resetDemo } = useStore();
  const redCount = patients.filter((p) => patientFlag(p) === 'red').length;
  const link = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '');
  return (
    <aside className="sidebar">
      <div className="logo">Bloom<span>Path</span></div>
      <nav className="nav stack-s" style={{ gap: 2 }} aria-label="Main">
        <NavLink to="/" end className={link}>Today {redCount > 0 && <span className="nav-count">{redCount}</span>}</NavLink>
        <NavLink to="/patients" className={link}>Patients</NavLink>
        <div className="nav-label">Reference</div>
        <NavLink to="/library" className={link}>Complications</NavLink>
        <NavLink to="/guide" className={link}><span className="nav-long">Week-by-week guide</span><span className="nav-short">Guide</span></NavLink>
      </nav>
      <div className="sidebar-foot">
        <span className="sidebar-foot-text">Demo with fictional patients. Data stays in this browser.</span>
        <button onClick={() => { if (confirm('Reset all demo data?')) resetDemo(); }}>Reset demo data</button>
      </div>
    </aside>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <div className="app">
          <Sidebar />
          <main className="main">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/patients" element={<PatientList />} />
              <Route path="/patients/new" element={<PatientForm />} />
              <Route path="/patients/:id/edit" element={<PatientForm />} />
              <Route path="/patients/:id/*" element={<PatientShell />} />
              <Route path="/library" element={<ComplicationLibrary />} />
              <Route path="/guide" element={<EducationGuide />} />
            </Routes>
            <footer className="disclaimer">BloomPath provides decision support only. Alerts and schedules follow common guideline thresholds and must be reviewed by the clinic's medical lead; the clinician makes every clinical decision.</footer>
          </main>
        </div>
      </HashRouter>
    </StoreProvider>
  );
}
