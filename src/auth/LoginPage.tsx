import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Field, Input, Note } from '../ui';
import { HOME, ROLE_LABEL, findAccount } from './access';
import type { Role } from './access';
import { usePortal } from './portal';
import { DEMO_PASSWORD } from './seed';

const ROLES: Role[] = ['patient', 'staff', 'admin'];
const INTRO: Record<Role, string> = {
  patient: 'See your treatment, medication and released results.',
  staff: 'Care for the patients assigned to you.',
  admin: 'Manage accounts, care teams and the activity log.',
};

export function LoginPage() {
  const { role } = useParams();
  if (!ROLES.includes(role as Role)) return <Navigate to="/login/patient" replace />;
  return <LoginForm key={role} role={role as Role} />;
}

function LoginForm({ role }: { role: Role }) {
  const { data, user, signIn, resetDemo } = usePortal();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (user) return <Navigate to={HOME[user.role]} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = findAccount(data.accounts, role, email);
    // One message for every failure, so it never reveals which accounts exist.
    if (!a || password !== DEMO_PASSWORD) return setError('Email or password is not correct for this login.');
    signIn(a);
    navigate(HOME[a.role], { replace: true });
  };

  return (
    <main className="login">
      <div className="login-box stack">
        <div className="logo logo-dark">Bloom<span>Path</span></div>
        <nav className="login-roles" aria-label="Choose login">
          {ROLES.map((r) => <Link key={r} to={`/login/${r}`} aria-current={r === role ? 'page' : undefined}>{ROLE_LABEL[r]}</Link>)}
        </nav>
        <Card>
          <form className="stack" onSubmit={submit} noValidate>
            <div>
              <h1>{ROLE_LABEL[role]} sign in</h1>
              <p className="muted small">{INTRO[role]}</p>
            </div>
            <Field label="Email"><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="Password"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            {error && <div role="alert"><Note tone="warn">{error}</Note></div>}
            <Button variant="primary" type="submit">Sign in</Button>
          </form>
        </Card>
        <Card title="Demo accounts" subtitle="Fictional. This demo is not secure: do not enter real information.">
          <div className="stack-s">
            {data.accounts.filter((a) => a.role === role && a.active).map((a) => (
              <div key={a.id} className="row gap-s">
                <span className="small"><strong>{a.name}</strong> <span className="muted">· {a.title}</span></span>
                <span className="spacer" />
                <Button type="button" aria-label={`Fill in ${a.name}`} onClick={() => { setError(''); setEmail(a.email); setPassword(DEMO_PASSWORD); }}>Fill in</Button>
              </div>
            ))}
            <div><Button type="button" variant="ghost" onClick={() => { if (confirm('Reset all demo data?')) resetDemo(); }}>Reset demo data</Button></div>
          </div>
        </Card>
      </div>
    </main>
  );
}
