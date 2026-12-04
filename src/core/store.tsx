// Global patient store: React context + localStorage. Modules use the hooks below.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Patient } from './types';
import { demoPatients } from './seed';

const KEY = 'bloompath.patients.v1';

interface Store {
  patients: Patient[];
  addPatient: (p: Patient) => void;
  /** Immutable update: pass a function that returns the new patient. */
  updatePatient: (id: string, fn: (p: Patient) => Patient) => void;
  deletePatient: (id: string) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

const load = (): Patient[] => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Patient[];
  } catch { /* storage unavailable */ }
  return demoPatients();
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState<Patient[]>(load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(patients)); } catch { /* ignore */ }
  }, [patients]);

  const addPatient = useCallback((p: Patient) => setPatients((ps) => [p, ...ps]), []);
  const updatePatient = useCallback((id: string, fn: (p: Patient) => Patient) => setPatients((ps) => ps.map((p) => (p.id === id ? fn(p) : p))), []);
  const deletePatient = useCallback((id: string) => setPatients((ps) => ps.filter((p) => p.id !== id)), []);
  const resetDemo = useCallback(() => setPatients(demoPatients()), []);
  const value = useMemo(() => ({ patients, addPatient, updatePatient, deletePatient, resetDemo }), [patients, addPatient, updatePatient, deletePatient, resetDemo]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Limits everything below to the given patients (demo of care-team scoping). */
export function ScopedStore({ ids, onAdd, onChange, children }: { ids: string[]; onAdd: (id: string) => void; onChange: (id: string) => void; children: ReactNode }) {
  const base = useStore();
  const allowed = (id: string) => ids.includes(id);
  const value: Store = {
    ...base,
    patients: base.patients.filter((p) => allowed(p.id)),
    addPatient: (p) => { base.addPatient(p); onAdd(p.id); },
    updatePatient: (id, fn) => { if (allowed(id)) { base.updatePatient(id, fn); onChange(id); } },
    deletePatient: (id) => { if (allowed(id)) { base.deletePatient(id); onChange(id); } },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function usePatient(id?: string): Patient | undefined {
  return useStore().patients.find((p) => p.id === id);
}

export const uid = (): string => Math.random().toString(36).slice(2, 10);
