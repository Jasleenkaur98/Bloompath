import { describe, expect, it } from 'vitest';
import { demoPortalData } from './seed';
import { addToPortal, checkSheet, parseDate } from './registration';
import { parseCsv, readSpreadsheet } from './spreadsheet';

const { accounts } = demoPortalData();
const sheet = (csv: string) => ({ rows: parseCsv(csv), date1904: false });

/** Builds a compressed zip, which is what an .xlsx file is. */
async function zip(files: Record<string, string>): Promise<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const header = (size: number, fields: [number, number, 2 | 4][]) => {
    const b = new Uint8Array(size);
    const v = new DataView(b.buffer);
    fields.forEach(([at, value, len]) => (len === 2 ? v.setUint16(at, value, true) : v.setUint32(at, value, true)));
    return b;
  };
  for (const [name, text] of Object.entries(files)) {
    const n = new TextEncoder().encode(name);
    const data = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    parts.push(header(30, [[0, 0x04034b50, 4], [8, 8, 2], [18, data.length, 4], [26, n.length, 2]]), n, data);
    central.push(header(46, [[0, 0x02014b50, 4], [10, 8, 2], [20, data.length, 4], [28, n.length, 2], [42, offset, 4]]), n);
    offset += 30 + n.length + data.length;
  }
  const count = Object.keys(files).length;
  const end = header(22, [[0, 0x06054b50, 4], [10, count, 2], [16, offset, 4]]);
  return new Blob([...parts, ...central, end] as BlobPart[]).arrayBuffer();
}

describe('patient import', () => {
  it('reads an .xlsx workbook, including shared text, date numbers and gaps', async () => {
    const file = await zip({
      'xl/workbook.xml': '<workbook><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/sharedStrings.xml': '<sst><si><t>First name</t></si><si><t>Last name</t></si><si><t>Date of birth</t></si><si><r><t>M&#252;ller </t></r><r><t>&amp; Co</t></r></si></sst>',
      'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Eva</t></is></c><c r="B2" t="s"><v>3</v></c><c r="C2" s="1"/><c r="D2" s="1"><v>33677</v></c></row></sheetData></worksheet>',
    });
    const result = checkSheet(await readSpreadsheet('p.xlsx', file), [], accounts);
    expect(result.rows[0].errors).toEqual([]);
    expect(result.rows[0].patient).toMatchObject({ firstName: 'Eva', lastName: 'Müller & Co', dob: '1992-03-14' });
  });
  it('reads German headings, semicolons and quoted text', () => {
    const r = checkSheet(sheet('Vorname;Nachname;Geburtsdatum;Versicherung;Blutgruppe\n"Eva";"Klein; jr";14.03.1992;TK;A'), [], accounts);
    expect(r.rows[0].patient).toMatchObject({ lastName: 'Klein; jr', dob: '1992-03-14', insurance: 'TK' });
    expect(r.ignored).toEqual(['Blutgruppe']);
  });
  it('rejects impossible dates', () => {
    expect(parseDate('31.02.1992')).toBeUndefined();
    expect(parseDate('soon')).toBeUndefined();
  });
  it('reports bad rows and duplicates without importing them', () => {
    const r = checkSheet(sheet('First name,Last name,Date of birth,Email\nEva,Klein,1992-03-14,eva@example.com\nEva,Klein,1992-03-14,\n,Braun,1990-01-01,\nAna,Roth,1990-01-01,anna.weber@example.com'), [], accounts);
    expect(r.rows.map((x) => Boolean(x.patient))).toEqual([true, false, false, false]);
  });
  it('requires the key columns', () => {
    expect(() => checkSheet(sheet('First name,Phone\nEva,1'), [], accounts)).toThrow(/Last name/);
  });
  it('creates logins and care-team assignments for new patients', () => {
    const data = demoPortalData();
    const { rows } = checkSheet(sheet('First name,Last name,Date of birth,Email,Staff email\nEva,Klein,1992-03-14,eva@example.com,nurse@bloompath.test'), [], data.accounts);
    const next = addToPortal(data, rows, true, () => 'new');
    const id = rows[0].patient!.id;
    expect(next.careTeam).toContainEqual({ patientId: id, staffId: 'u-nurse' });
    expect(next.accounts.at(-1)).toMatchObject({ role: 'patient', patientId: id, email: 'eva@example.com' });
  });
});
