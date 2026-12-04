// Demo session and portal data. In production this is replaced by the backend in docs/system-design.md.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { uid, useStore } from '../core/store';
import { withAudit } from './access';
import type { Account, PortalData, Role } from './access';
import { demoPortalData } from './seed';

const DATA_KEY = 'bloompath.portal.v1';
const SESSION_KEY = 'bloompath.session';
const IDLE_MINUTES: Record<Role, number> = { admin: 10, staff: 15, patient: 15 };

interface Portal {
  data: PortalData;
  user?: Account;
  /** Change portal data and record who did it. */
  act: (action: string, change?: (d: PortalData) => PortalData, patientId?: string) => void;
  signIn: (a: Account) => void;
  signOut: () => void;
  resetDemo: () => void;
}

const Ctx = createContext<Portal | null>(null);

const read = (store: () => Storage, key: string): string | null => {
  try { return store().getItem(key); } catch { return null; }
};
const loadData = (): PortalData => {
  try {
    const raw = read(() => localStorage, DATA_KEY);
    if (raw) return JSON.parse(raw) as PortalData;
  } catch { /* corrupted storage: start again */ }
  return demoPortalData();
};

export function PortalProvider({ children }: { children: ReactNode }) {
  const { resetDemo: resetPatients } = useStore();
  const [data, setData] = useState<PortalData>(loadData);
  const [userId, setUserId] = useState<string | null>(() => read(() => sessionStorage, SESSION_KEY));
  const user = data.accounts.find((a) => a.id === userId && a.active);

  useEffect(() => {
    try { localStorage.setItem(DATA_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  }, [data]);
  useEffect(() => {
    try {
      if (userId) sessionStorage.setItem(SESSION_KEY, userId);
      else sessionStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
  }, [userId]);

  const actAs = useCallback((actor: string, action: string, change?: (d: PortalData) => PortalData, patientId?: string) => {
    const entry = { id: uid(), at: new Date().toISOString(), actor, action, patientId };
    setData((d) => withAudit(change ? change(d) : d, entry));
  }, []);
  const actor = user?.name ?? 'Unknown';
  const act = useCallback<Portal['act']>((action, change, patientId) => actAs(actor, action, change, patientId), [actAs, actor]);
  const signIn = useCallback((a: Account) => { setUserId(a.id); actAs(a.name, 'Signed in'); }, [actAs]);
  const signOut = useCallback(() => { act('Signed out'); setUserId(null); }, [act]);
  const resetDemo = useCallback(() => { resetPatients(); setData(demoPortalData()); setUserId(null); }, [resetPatients]);

  // Idle sign-out.
  const role = user?.role;
  useEffect(() => {
    if (!role) return;
    let timer = 0;
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setUserId(null), IDLE_MINUTES[role] * 60_000);
    };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((e) => window.addEventListener(e, restart, true));
    restart();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, restart, true));
    };
  }, [role]);

  const value = useMemo(() => ({ data, user, act, signIn, signOut, resetDemo }), [data, user, act, signIn, signOut, resetDemo]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePortal(): Portal {
  const p = useContext(Ctx);
  if (!p) throw new Error('usePortal outside PortalProvider');
  return p;
}
