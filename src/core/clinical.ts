// All clinical maths and decision-support rules live here. Pure functions, unit-tested.
// Thresholds are common guideline values and MUST be reviewed by the clinic's medical lead.
import type { Alert, Flag, ISODate, Patient, PregnancyData } from './types';

const DAY = 86400000;

export const todayISO = (): ISODate => toISO(new Date());
export const toISO = (d: Date): ISODate => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};
export const parseISO = (s: ISODate): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon avoids DST edge cases
};
export const addDays = (s: ISODate, n: number): ISODate => toISO(new Date(parseISO(s).getTime() + n * DAY));
export const daysBetween = (a: ISODate, b: ISODate): number => Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / DAY);
export const formatDate = (s?: ISODate): string => {
  if (!s) return '—';
  return parseISO(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const ageYears = (dob: ISODate, on: ISODate = todayISO()): number => {
  const a = parseISO(dob), b = parseISO(on);
  let age = b.getFullYear() - a.getFullYear();
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) age--;
  return age;
};

// ---------- Due date (EDD) ----------
/** Naegele's rule: LMP + 280 days, adjusted by (cycleLength - 28). */
export const eddFromLmp = (lmp: ISODate, cycleLength = 28): ISODate => addDays(lmp, 280 + (cycleLength - 28));
/** IVF: transfer date + 266 days - embryo age (day 5 blastocyst -> +261, day 3 -> +263). */
export const eddFromTransfer = (transfer: ISODate, embryoDay: 3 | 5 = 5): ISODate => addDays(transfer, 266 - embryoDay);
/** Scan dating: EDD = scan date + (280 - GA in days at scan). */
export const eddFromScan = (scanDate: ISODate, gaDays: number): ISODate => addDays(scanDate, 280 - gaDays);

export const computeEdd = (p: PregnancyData): ISODate | undefined => {
  if (p.datingMethod === 'ivf' && p.ivfTransferDate) return eddFromTransfer(p.ivfTransferDate, p.ivfEmbryoDay ?? 5);
  if (p.datingMethod === 'scan' && p.scanDate && p.scanGaDays != null) return eddFromScan(p.scanDate, p.scanGaDays);
  if (p.lmp) return eddFromLmp(p.lmp, p.cycleLength || 28);
  return p.edd;
};

// ---------- Gestational age ----------
export interface GA { weeks: number; days: number; totalDays: number }
export const gaFromEdd = (edd: ISODate, on: ISODate = todayISO()): GA => {
  const totalDays = 280 - daysBetween(on, edd);
  return { weeks: Math.floor(totalDays / 7), days: ((totalDays % 7) + 7) % 7, totalDays };
};
export const formatGA = (ga?: GA): string => (ga ? `${ga.weeks}+${ga.days}` : '—');
export const trimester = (weeks: number): 1 | 2 | 3 => (weeks < 14 ? 1 : weeks < 28 ? 2 : 3);
export const patientGA = (p: Patient, on: ISODate = todayISO()): GA | undefined => {
  const edd = p.pregnancy.edd ?? computeEdd(p.pregnancy);
  return edd ? gaFromEdd(edd, on) : undefined;
};

// ---------- Other calculators ----------
export const bmi = (heightCm?: number, weightKg?: number): number | undefined =>
  heightCm && weightKg ? Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10 : undefined;
export const bmiCategory = (b?: number): string =>
  b == null ? '—' : b < 18.5 ? 'Underweight' : b < 25 ? 'Normal' : b < 30 ? 'Overweight' : 'Obese';

/** Ovulation ≈ 14 days before next period; fertile window = 5 days before ovulation + ovulation day. */
export const fertileWindow = (periodStart: ISODate, cycleLength = 28) => {
  const nextPeriod = addDays(periodStart, cycleLength);
  const ovulation = addDays(nextPeriod, -14);
  return { start: addDays(ovulation, -5), ovulation, end: ovulation, nextPeriod };
};

// ---------- Screening schedule (German Mutterschafts-Richtlinien style, simplified) ----------
export interface Screening { id: string; name: string; fromWeek: number; toWeek: number; detail: string; optional?: boolean; onlyIf?: (p: Patient) => boolean }
export const SCREENINGS: Screening[] = [
  { id: 'booking', name: 'Booking visit & bloods', fromWeek: 6, toWeek: 10, detail: 'History, blood group & antibody screen, rubella, syphilis, HIV (offer), urine, chlamydia test, BP, weight.' },
  { id: 'us1', name: '1st ultrasound (dating)', fromWeek: 8, toWeek: 12, detail: 'Confirm viability, number of fetuses, crown-rump length to date the pregnancy.' },
  { id: 'fts', name: 'First-trimester screening / NIPT (optional)', fromWeek: 11, toWeek: 14, detail: 'Nuchal translucency + bloods or cell-free DNA test, after counselling.', optional: true },
  { id: 'us2', name: '2nd ultrasound (anomaly)', fromWeek: 19, toWeek: 22, detail: 'Fetal anatomy, placenta position, growth.' },
  { id: 'ogtt', name: 'Glucose test (GDM screening)', fromWeek: 24, toWeek: 28, detail: '50 g screening or 75 g OGTT. GDM if fasting ≥5.1, 1h ≥10.0 or 2h ≥8.5 mmol/L.' },
  { id: 'ab2', name: '2nd antibody screen', fromWeek: 24, toWeek: 28, detail: 'Repeat antibody screen.' },
  { id: 'antiD', name: 'Anti-D prophylaxis', fromWeek: 28, toWeek: 30, detail: 'For Rh-negative mothers.', onlyIf: (p) => /-|neg/i.test(p.pregnancy.bloodGroup ?? '') },
  { id: 'pertussis', name: 'Pertussis (whooping cough) vaccine', fromWeek: 28, toWeek: 32, detail: 'Recommended at start of 3rd trimester (earlier if preterm birth likely).' },
  { id: 'us3', name: '3rd ultrasound (growth)', fromWeek: 29, toWeek: 32, detail: 'Growth, position, amniotic fluid.' },
  { id: 'hbsag', name: 'Hepatitis B (HBsAg)', fromWeek: 32, toWeek: 36, detail: 'So newborn can be immunised at birth if positive.' },
  { id: 'gbs', name: 'Group B Strep swab', fromWeek: 35, toWeek: 37, detail: 'Vaginal-rectal swab; antibiotics in labour if positive.' },
  { id: 'birthplan', name: 'Birth plan discussion', fromWeek: 34, toWeek: 37, detail: 'Place of birth, pain relief, feeding wishes.' },
  { id: 'postdates', name: 'Post-dates check (CTG + fluid)', fromWeek: 40, toWeek: 41, detail: 'From EDD: CTG and fluid check every 2–3 days; discuss induction by 41+0 to 42+0.' },
];
export type ScreeningStatus = 'done' | 'due' | 'overdue' | 'upcoming' | 'missed';
export const screeningStatus = (s: Screening, p: Patient, gaWeeks?: number): ScreeningStatus => {
  if (p.pregnancy.screeningsDone[s.id]) return 'done';
  if (gaWeeks == null) return 'upcoming';
  if (gaWeeks > s.toWeek) return s.optional ? 'missed' : 'overdue'; // optional tests never nag
  if (gaWeeks >= s.fromWeek) return 'due';
  return 'upcoming';
};
export const applicableScreenings = (p: Patient) => SCREENINGS.filter((s) => !s.onlyIf || s.onlyIf(p));

/** Standard visit interval: every 4 weeks until 32 weeks, then every 2 weeks, weekly after 40. */
export const visitIntervalWeeks = (gaWeeks: number) => (gaWeeks < 32 ? 4 : gaWeeks < 40 ? 2 : 1);

// ---------- Flags for single values ----------
export const bpFlag = (sys?: number, dia?: number, postpartum = false): Flag => {
  if (sys == null || dia == null) return 'green';
  if (sys >= 160 || dia >= 110) return 'red';
  if (postpartum ? sys >= 150 || dia >= 100 : sys >= 140 || dia >= 90) return 'amber';
  return 'green';
};
export const glucoseFlag = (fasting?: number): Flag => (fasting == null ? 'green' : fasting >= 7.0 ? 'red' : fasting >= 5.1 ? 'amber' : 'green');
export const hbFlag = (hb?: number): Flag => (hb == null ? 'green' : hb < 9 ? 'red' : hb < 11 ? 'amber' : 'green');
export const fhrFlag = (fhr?: number): Flag => (fhr == null ? 'green' : fhr < 110 || fhr > 160 ? 'amber' : 'green');
export const proteinFlag = (u?: string): Flag => (u === '2+' || u === '3+' ? 'amber' : 'green');
export const apgarFlag = (a5?: number): Flag => (a5 == null ? 'green' : a5 < 4 ? 'red' : a5 < 7 ? 'amber' : 'green');
export const worst = (...f: Flag[]): Flag => (f.includes('red') ? 'red' : f.includes('amber') ? 'amber' : 'green');

// ---------- Risk level from booking risk factors (simplified, NICE/ACOG-style) ----------
export const riskScore = (p: Patient): { level: Flag; factors: string[] } => {
  const r = p.risk;
  const high: string[] = [];
  const moderate: string[] = [];
  if (r.previousPreeclampsia) high.push('Previous preeclampsia');
  if (r.chronicHypertension) high.push('Chronic hypertension');
  if (r.diabetesPreexisting) high.push('Pre-existing diabetes');
  if (r.kidneyDisease) high.push('Chronic kidney disease');
  if (r.autoimmune) high.push('Autoimmune disease');
  if (r.multiplePregnancy || p.pregnancy.fetuses > 1) high.push('Multiple pregnancy');
  if (r.ageOver35 || ageYears(p.dob) >= 35) moderate.push('Age 35 or over');
  const b = bmi(p.heightCm, p.weightKg);
  if (r.bmiOver30 || (b != null && b >= 30)) moderate.push('BMI 30 or over');
  if (r.previousGdm) moderate.push('Previous gestational diabetes');
  if (r.previousPreterm) moderate.push('Previous preterm birth');
  if (r.previousCesarean) moderate.push('Previous caesarean');
  if (r.ivfConception) moderate.push('IVF conception');
  if (r.smoker) moderate.push('Smoker');
  const level: Flag = high.length || moderate.length >= 2 ? 'red' : moderate.length ? 'amber' : 'green';
  return { level, factors: [...high, ...moderate] };
};

// ---------- Alerts (decision support) ----------
const RED_SYMPTOMS: Record<string, string> = {
  bleeding: 'Vaginal bleeding',
  'severe headache': 'Severe headache',
  'visual disturbance': 'Visual disturbance',
  'fluid leak': 'Fluid leaking (possible rupture of membranes)',
  'severe abdominal pain': 'Severe abdominal pain',
  'regular contractions': 'Regular contractions',
};

export const computeAlerts = (p: Patient, on: ISODate = todayISO()): Alert[] => {
  const alerts: Alert[] = [];
  const add = (a: Omit<Alert, 'id'>) => alerts.push({ ...a, id: `${a.source}-${a.title}`.replace(/\s+/g, '-') });
  const ga = patientGA(p, on);

  if (p.stage === 'pregnancy') {
    const visits = [...p.pregnancy.visits].sort((a, b) => b.date.localeCompare(a.date));
    const v = visits[0];
    if (v) {
      const src = `visit ${v.date}`;
      const bp = bpFlag(v.systolic, v.diastolic);
      const prot = proteinFlag(v.urineProtein) === 'amber' || v.urineProtein === '1+';
      if (bp !== 'green') {
        const pe = v.gaWeeks >= 20 && prot;
        add({
          level: bp === 'red' || pe ? 'red' : 'amber',
          title: pe ? 'Possible preeclampsia' : 'High blood pressure',
          reason: `BP ${v.systolic}/${v.diastolic} mmHg${pe ? ` with protein ${v.urineProtein}` : ''} at week ${v.gaWeeks}.`,
          action: bp === 'red' || pe ? 'Same-day obstetric assessment: repeat BP, PCR/protein, bloods (platelets, liver, kidney), CTG.' : 'Repeat BP in 15 min and within 48 h; check urine protein and symptoms.',
          source: src,
        });
      } else if (proteinFlag(v.urineProtein) === 'amber') {
        add({ level: 'amber', title: 'Proteinuria', reason: `Urine protein ${v.urineProtein} at week ${v.gaWeeks}.`, action: 'Send urine culture and protein:creatinine ratio; recheck BP.', source: src });
      }
      const g = glucoseFlag(v.glucoseFasting);
      if (g !== 'green') add({ level: g, title: g === 'red' ? 'Very high fasting glucose' : 'Gestational diabetes threshold', reason: `Fasting glucose ${v.glucoseFasting} mmol/L (threshold 5.1).`, action: 'Refer to diabetes team, dietary advice, home glucose monitoring.', source: src });
      const h = hbFlag(v.hb);
      if (h !== 'green') add({ level: h, title: 'Anaemia', reason: `Haemoglobin ${v.hb} g/dL (normal ≥11).`, action: 'Check ferritin, start iron, recheck in 2–4 weeks.', source: src });
      const f = fhrFlag(v.fetalHeartRate);
      if (f !== 'green') add({ level: 'amber', title: 'Fetal heart rate outside 110–160', reason: `FHR ${v.fetalHeartRate} bpm.`, action: 'Repeat auscultation; CTG if ≥ 26 weeks.', source: src });
      if (v.fundalHeightCm != null && v.gaWeeks >= 24 && Math.abs(v.fundalHeightCm - v.gaWeeks) > 3) add({ level: 'amber', title: v.fundalHeightCm < v.gaWeeks ? 'Small for dates' : 'Large for dates', reason: `Fundal height ${v.fundalHeightCm} cm at week ${v.gaWeeks} (expected ±2–3 cm).`, action: 'Arrange growth ultrasound (fetal biometry and fluid).', source: src });
      if (v.symptoms.includes('itching')) add({ level: 'amber', title: 'Itching (possible cholestasis)', reason: `Itching reported at week ${v.gaWeeks}.`, action: 'Check bile acids and liver function tests.', source: src });
      if (v.fetalMovement === 'reduced' && v.gaWeeks >= 24) add({ level: 'red', title: 'Reduced fetal movements', reason: `Reported at week ${v.gaWeeks}.`, action: 'Same-day CTG and assessment; ultrasound if concerns persist.', source: src });
      for (const s of v.symptoms) {
        const name = RED_SYMPTOMS[s];
        if (!name) continue;
        if (s === 'regular contractions' && v.gaWeeks >= 37) continue;
        add({ level: 'red', title: name, reason: `Reported at visit on ${formatDate(v.date)} (week ${v.gaWeeks}).`, action: 'Urgent assessment in labour ward / emergency.', source: src });
      }
    }
    if (ga) {
      for (const s of applicableScreenings(p)) {
        if (screeningStatus(s, p, ga.weeks) === 'overdue') add({ level: 'amber', title: `Overdue: ${s.name}`, reason: `Due weeks ${s.fromWeek}–${s.toWeek}; patient now ${formatGA(ga)}.`, action: 'Book or record the result.', source: `schedule ${s.id}` });
      }
      if (ga.totalDays >= 294) add({ level: 'red', title: '42 weeks reached', reason: `Gestational age ${formatGA(ga)}.`, action: 'Induction of labour should be arranged.', source: 'dating' });
      else if (ga.totalDays >= 287) add({ level: 'amber', title: 'Post-dates (41+ weeks)', reason: `Gestational age ${formatGA(ga)}.`, action: 'Offer induction; CTG and fluid check every 2–3 days.', source: 'dating' });
    }
  }

  if (p.stage === 'postpartum') {
    const c = [...p.postpartum].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (c) {
      const src = `postpartum ${c.date}`;
      if (c.bleeding !== 'normal') add({ level: c.bleeding === 'very heavy / clots' ? 'red' : 'amber', title: 'Heavy postpartum bleeding', reason: `Bleeding "${c.bleeding}" on day ${c.dayPostpartum}.`, action: 'Assess for retained tissue/infection; urgent review if soaking a pad an hour.', source: src });
      if (c.fever) add({ level: 'red', title: 'Fever after birth', reason: `Fever on day ${c.dayPostpartum}.`, action: 'Assess for sepsis (wound, uterus, breast, urine); urgent review.', source: src });
      const bp = bpFlag(c.systolic, c.diastolic, true);
      if (bp !== 'green') add({ level: bp, title: 'High BP after birth', reason: `BP ${c.systolic}/${c.diastolic} mmHg on day ${c.dayPostpartum}.`, action: 'Postpartum preeclampsia possible: repeat BP, check symptoms, review.', source: src });
      if (c.moodConcern) add({ level: 'amber', title: 'Mood concern', reason: `Low mood or anxiety reported on day ${c.dayPostpartum}.`, action: 'Use a validated screen (e.g. EPDS) and offer support / referral.', source: src });
      if (!c.woundOk) add({ level: 'amber', title: 'Wound concern', reason: `Wound not healing well on day ${c.dayPostpartum}.`, action: 'Inspect wound; swab if signs of infection.', source: src });
    }
  }

  if (p.stage === 'birth' || p.stage === 'postpartum') {
    for (const b of p.babies) {
      const f = apgarFlag(b.apgar5);
      if (f !== 'green') add({ level: f, title: `Low APGAR (${b.name || 'baby'})`, reason: `APGAR ${b.apgar5} at 5 minutes.`, action: 'Paediatric review; document resuscitation.', source: `baby ${b.id}` });
    }
    if ((p.birth.bloodLossMl ?? 0) >= 1000) add({ level: 'red', title: 'Postpartum haemorrhage', reason: `Blood loss ${p.birth.bloodLossMl} ml.`, action: 'Monitor Hb, observations; review in 24 h.', source: 'birth' });
    else if ((p.birth.bloodLossMl ?? 0) >= 500) add({ level: 'amber', title: 'Raised blood loss', reason: `Blood loss ${p.birth.bloodLossMl} ml.`, action: 'Check Hb; watch for anaemia symptoms.', source: 'birth' });
  }

  for (const c of p.complications) {
    if (c.status !== 'resolved' && c.severity === 'severe') add({ level: 'red', title: `Active: ${c.name}`, reason: `Severe, status ${c.status}.`, action: c.plan || 'Review plan.', source: `complication ${c.id}` });
  }
  return alerts.sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1));
};

export const patientFlag = (p: Patient): Flag => worst(...computeAlerts(p).map((a) => a.level));
