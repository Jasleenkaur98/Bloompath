// Shared UI kit. Modules build every screen from these so the whole app looks and behaves the same.
import { useId, useState } from 'react';
import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { Flag, Stage } from '../core/types';

/** `collapsible` cards show only their title until opened: use for optional detail so a page stays short. */
export function Card({ title, subtitle, actions, children, flag, collapsible, defaultOpen = true }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children?: ReactNode; flag?: Flag; collapsible?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const closed = collapsible && !open;
  const bodyId = useId();
  const name = typeof title === 'string' ? title : 'section';
  return (
    <section className={`card ${flag ? `card-${flag}` : ''}`}>
      {(title || actions || collapsible) && (
        <header className={`card-head ${closed ? 'card-head-closed' : ''}`}>
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p className="muted small">{subtitle}</p>}
          </div>
          {(actions || collapsible) && (
            <div className="row gap-s">
              {!closed && actions}
              {collapsible && <Button variant="ghost" aria-expanded={open} aria-controls={bodyId} aria-label={`${open ? 'Hide' : 'Show'} ${name}`} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</Button>}
            </div>
          )}
        </header>
      )}
      {collapsible ? <div id={bodyId}>{!closed && children}</div> : children}
    </section>
  );
}

export function Button({ variant = 'secondary', children, ...rest }: { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`btn btn-${variant}`} {...rest}>{children}</button>;
}

const FLAG_TEXT: Record<Flag, string> = { green: 'Normal', amber: 'Watch', red: 'Act now' };
export function FlagBadge({ flag, label }: { flag: Flag; label?: string }) {
  return <span className={`badge badge-${flag}`}><span className={`dot dot-${flag}`} />{label ?? FLAG_TEXT[flag]}</span>;
}
export function Dot({ flag }: { flag: Flag }) {
  return <span className={`dot dot-${flag}`} aria-label={FLAG_TEXT[flag]} />;
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'green' | 'amber' | 'red' }) {
  return <span className={`tag tag-${tone}`}>{children}</span>;
}

export const STAGE_LABEL: Record<Stage, string> = { conceive: 'Conceive', pregnancy: 'Pregnancy', birth: 'Birth', postpartum: 'Postpartum', closed: 'Closed' };
export function StageBadge({ stage }: { stage: Stage }) {
  return <span className={`tag stage-${stage}`}>{STAGE_LABEL[stage]}</span>;
}

/** Label + control + optional help text. Use for every form field. */
export function Field({ label, help, children, wide }: { label: ReactNode; help?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`field ${wide ? 'field-wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {help && <span className="field-help">{help}</span>}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input className="input" {...p} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select className="input" {...p} />;
export const TextArea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className="input" rows={3} {...p} />;
export function Checkbox({ checked, onChange, label, help }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; help?: ReactNode }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span><span>{label}</span>{help && <span className="field-help block">{help}</span>}</span>
    </label>
  );
}

/** Responsive grid for form fields or cards. */
export function Grid({ cols = 3, children }: { cols?: 1 | 2 | 3 | 4; children: ReactNode }) {
  return <div className={`grid grid-${cols}`}>{children}</div>;
}

export function Stat({ label, value, hint, flag }: { label: string; value: ReactNode; hint?: ReactNode; flag?: Flag }) {
  return (
    <div className={`stat ${flag ? `stat-${flag}` : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

/** Small explanatory note. tone 'info' for help, 'warn' for clinical caution. */
export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return <div className={`note note-${tone}`}>{children}</div>;
}

/** Simple table: columns with header + render function. */
export function Table<T>({ rows, cols, empty = 'Nothing recorded yet.' }: { rows: T[]; cols: { head: ReactNode; cell: (r: T) => ReactNode; className?: string }[]; empty?: string }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{cols.map((c, i) => <th key={i} className={c.className}>{c.head}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c, j) => <td key={j} className={c.className}>{c.cell(r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Segmented pill control for small option sets (better than dropdowns for 2–5 options). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button type="button" key={o.value} role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
      {actions && <div className="row gap-s">{actions}</div>}
    </div>
  );
}

/** Number input helper: returns undefined for empty string. */
export const num = (v: string): number | undefined => (v === '' ? undefined : Number(v));
