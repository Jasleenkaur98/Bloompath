// Admin: register patients one at a time or import them from a spreadsheet.
import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { usePortal } from '../auth/portal';
import { FIELDS, LABELS, TEMPLATE_CSV, addToPortal, checkEntry, checkSheet, emptyEntry } from '../auth/registration';
import type { Checked, FieldName } from '../auth/registration';
import { readSpreadsheet } from '../auth/spreadsheet';
import { formatDate } from '../core/clinical';
import { uid, useStore } from '../core/store';
import { Button, Card, Checkbox, Field, Grid, Input, Note, PageHeader, Select, Table, Tag } from '../ui';

const DATE_FIELDS: FieldName[] = ['dob', 'nextAppointment'];

function useRegister() {
  const { act } = usePortal();
  const { addPatient } = useStore();
  return (added: Checked[], createLogins: boolean, action: string) => {
    const patients = added.flatMap((c) => (c.patient ? [c.patient] : []));
    [...patients].reverse().forEach(addPatient);
    act(action, (d) => addToPortal(d, added, createLogins, uid), patients.length === 1 ? patients[0].id : undefined);
  };
}

function AddPatient({ onDone }: { onDone: (message: string) => void }) {
  const { data } = usePortal();
  const { patients } = useStore();
  const register = useRegister();
  const [entry, setEntry] = useState(emptyEntry);
  const [login, setLogin] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = checkEntry(entry, patients, data.accounts);
    setErrors(result.errors);
    if (!result.patient) return;
    register([result], login, 'Registered patient');
    setEntry(emptyEntry());
    onDone(`${result.patient.firstName} ${result.patient.lastName} was added.`);
  };

  return (
    <Card title="Add a patient" subtitle="First name, last name and date of birth are required." collapsible defaultOpen={false}>
      <form className="stack" onSubmit={submit} noValidate>
        <Grid cols={2}>
          {FIELDS.filter((f) => f !== 'language' && f !== 'staffEmail').map((f) => (
            <Field key={f} label={LABELS[f]}>
              <Input type={DATE_FIELDS.includes(f) ? 'date' : f === 'email' ? 'email' : 'text'} value={entry[f]} onChange={(e) => setEntry({ ...entry, [f]: e.target.value })} />
            </Field>
          ))}
          <Field label="Language">
            <Select value={entry.language} onChange={(e) => setEntry({ ...entry, language: e.target.value })}>
              <option value="de">German</option><option value="en">English</option><option value="other">Other</option>
            </Select>
          </Field>
          <Field label="Assigned staff">
            <Select value={entry.staffEmail} onChange={(e) => setEntry({ ...entry, staffEmail: e.target.value })}>
              <option value="">Assign later</option>
              {data.accounts.filter((a) => a.role === 'staff' && a.active).map((a) => <option key={a.id} value={a.email}>{a.name}</option>)}
            </Select>
          </Field>
        </Grid>
        <Checkbox label="Create a patient login (needs an email)" checked={login} onChange={setLogin} />
        {errors.length > 0 && <div role="alert"><Note tone="warn">{errors.join(' ')}</Note></div>}
        <div><Button variant="primary" type="submit">Add patient</Button></div>
      </form>
    </Card>
  );
}

function ImportPatients({ onDone }: { onDone: (message: string) => void }) {
  const { data } = usePortal();
  const { patients } = useStore();
  const register = useRegister();
  const [preview, setPreview] = useState<ReturnType<typeof checkSheet> & { file: string }>();
  const [error, setError] = useState('');
  const [login, setLogin] = useState(true);
  const ready = preview?.rows.filter((r) => r.patient) ?? [];

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setPreview(undefined); setError(''); onDone('');
    try {
      const sheet = await readSpreadsheet(file.name, await file.arrayBuffer());
      setPreview({ ...checkSheet(sheet, patients, data.accounts), file: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This file could not be read.');
    }
    input.value = ''; // allow choosing the same file again
  };

  const confirmImport = () => {
    register(ready, login, `Imported ${ready.length} patient${ready.length === 1 ? '' : 's'} from a spreadsheet`);
    setPreview(undefined);
    onDone(`${ready.length} patient${ready.length === 1 ? ' was' : 's were'} imported.`);
  };

  const template = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'bloompath-patients-template.csv' });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card title="Import from Excel" subtitle="Upload an .xlsx or .csv file. The first row holds the column headings. You check the rows before anything is saved." collapsible defaultOpen={false}>
      <div className="stack">
        <div className="row gap-s wrap">
          <input type="file" aria-label="Excel or CSV file" accept=".xlsx,.csv" onChange={choose} />
          <span className="spacer" />
          <Button type="button" variant="ghost" onClick={template}>Download template</Button>
        </div>
        <p className="muted small">Columns: {FIELDS.map((f) => LABELS[f]).join(', ')}. Medical data is not imported.</p>
        {error && <div role="alert"><Note tone="warn">{error}</Note></div>}
        {preview && (
          <>
            <p><strong>{preview.file}</strong>: {ready.length} ready to import, {preview.rows.length - ready.length} with problems (these are skipped).</p>
            {preview.ignored.length > 0 && <Note tone="info">Ignored columns: {preview.ignored.join(', ')}</Note>}
            <Table
              rows={preview.rows.map((r) => ({ ...r, id: String(r.line) }))}
              cols={[
                { head: 'Row', cell: (r) => r.line },
                { head: 'Name', cell: (r) => `${r.entry.firstName} ${r.entry.lastName}`.trim() || '—' },
                { head: 'Born', cell: (r) => (r.patient ? formatDate(r.patient.dob) : r.entry.dob || '—') },
                { head: 'Email', cell: (r) => r.entry.email || '—' },
                { head: 'Check', cell: (r) => (r.patient ? <Tag tone="green">Ready</Tag> : <span className="field-error">{r.errors.join(' ')}</span>) },
              ]}
            />
            <Checkbox label="Create patient logins for rows with an email" checked={login} onChange={setLogin} />
            <div className="row gap-s wrap">
              <Button variant="primary" onClick={confirmImport} disabled={ready.length === 0}>Import {ready.length} patient{ready.length === 1 ? '' : 's'}</Button>
              <Button variant="ghost" onClick={() => setPreview(undefined)}>Cancel</Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

export function AdminPatients() {
  const { data } = usePortal();
  const { patients } = useStore();
  const [done, setDone] = useState('');
  const team = (patientId: string) => data.careTeam.filter((c) => c.patientId === patientId).map((c) => data.accounts.find((a) => a.id === c.staffId)?.name).filter(Boolean).join(', ');

  return (
    <div className="stack">
      <PageHeader title="Patients" subtitle="Registration and contact details. Medical records are not shown here." />
      {done && <div role="status"><Note tone="info">{done}</Note></div>}
      <AddPatient onDone={setDone} />
      <ImportPatients onDone={setDone} />
      <Card title={`All patients (${patients.length})`}>
        <Table
          rows={patients}
          empty="No patients yet."
          cols={[
            { head: 'Patient', cell: (p) => <div><strong>{p.firstName} {p.lastName}</strong><div className="muted small">Born {formatDate(p.dob)}</div></div> },
            { head: 'Contact', cell: (p) => <div>{p.phone || '—'}<div className="muted small">{p.email}</div></div> },
            { head: 'Care team', cell: (p) => team(p.id) || <Tag>Not assigned</Tag> },
            { head: 'Login', cell: (p) => (data.accounts.some((a) => a.patientId === p.id) ? 'Yes' : 'No') },
          ]}
        />
      </Card>
    </div>
  );
}
