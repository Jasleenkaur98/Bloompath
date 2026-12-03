// Local helpers for the pregnancy module (flags with one-sentence reasons, weekly content, IOM weight gain).
import type { Flag, Patient, Visit } from '../../core/types';
import { bpFlag, computeAlerts, fhrFlag, glucoseFlag, hbFlag, proteinFlag } from '../../core/clinical';
import type { Alert } from '../../core/types';

export interface FlagInfo { flag: Flag; reason: string }

export const DATING_LABEL = { lmp: 'Last period (LMP)', scan: 'Ultrasound scan', ivf: 'IVF embryo transfer' } as const;

export const SYMPTOMS: { id: string; label: string }[] = [
  { id: 'nausea', label: 'Nausea / vomiting' },
  { id: 'headache', label: 'Headache' },
  { id: 'severe headache', label: 'Severe headache' },
  { id: 'visual disturbance', label: 'Visual disturbance (flashing lights, blurring)' },
  { id: 'swelling', label: 'Swelling (face, hands, feet)' },
  { id: 'bleeding', label: 'Vaginal bleeding' },
  { id: 'fluid leak', label: 'Fluid leaking' },
  { id: 'abdominal pain', label: 'Abdominal pain' },
  { id: 'severe abdominal pain', label: 'Severe abdominal pain' },
  { id: 'regular contractions', label: 'Regular contractions' },
  { id: 'itching', label: 'Itching, esp. hands/feet (cholestasis)' },
];
export const symptomLabel = (id: string) => SYMPTOMS.find((s) => s.id === id)?.label ?? id;

export function bpInfo(sys?: number, dia?: number): FlagInfo | undefined {
  if (sys == null || dia == null) return undefined;
  const f = bpFlag(sys, dia);
  return {
    flag: f,
    reason: f === 'red' ? 'Severe range (160/110 or above): same-day assessment.' : f === 'amber' ? 'High (140/90 or above): repeat and check for protein.' : 'Below 140/90.',
  };
}
export function proteinInfo(u?: string): FlagInfo | undefined {
  if (!u) return undefined;
  const f = proteinFlag(u);
  return {
    flag: f,
    reason: f === 'amber' ? 'Significant proteinuria: check BP, send PCR and urine culture.' : u === 'neg' ? 'No protein.' : `${u}: recheck; counts towards preeclampsia if BP is high.`,
  };
}
export function glucoseInfo(g?: number): FlagInfo | undefined {
  if (g == null) return undefined;
  const f = glucoseFlag(g);
  return { flag: f, reason: f === 'red' ? 'Very high (7.0 or above): urgent diabetes review.' : f === 'amber' ? 'At or above GDM threshold 5.1 mmol/L.' : 'Below GDM threshold 5.1 mmol/L.' };
}
export function hbInfo(hb?: number): FlagInfo | undefined {
  if (hb == null) return undefined;
  const f = hbFlag(hb);
  return { flag: f, reason: f === 'red' ? 'Marked anaemia (below 9 g/dL).' : f === 'amber' ? 'Mild anaemia (below 11 g/dL): check ferritin.' : 'Normal (11 g/dL or above).' };
}
export function fhrInfo(fhr?: number): FlagInfo | undefined {
  if (fhr == null) return undefined;
  const f = fhrFlag(fhr);
  return { flag: f, reason: f === 'amber' ? 'Outside 110–160 bpm: repeat; CTG if 26 weeks or more.' : 'Within 110–160 bpm.' };
}
/** Fundal height: after 24 weeks, cm ≈ weeks; more than 3 cm off → amber (refer for growth scan). */
export function fhInfo(fh: number | undefined, gaWeeks: number): FlagInfo | undefined {
  if (fh == null) return undefined;
  if (gaWeeks < 24) return { flag: 'green', reason: 'Not routinely compared with weeks before 24 weeks.' };
  const diff = fh - gaWeeks;
  if (Math.abs(diff) > 3) return { flag: 'amber', reason: `${diff > 0 ? 'Larger' : 'Smaller'} than expected by ${Math.abs(diff)} cm: consider growth scan.` };
  return { flag: 'green', reason: `Within ±3 cm of ${gaWeeks} weeks.` };
}
export function movementInfo(m: Visit['fetalMovement'], gaWeeks: number): FlagInfo | undefined {
  if (!m || m === 'n/a') return undefined;
  if (m === 'reduced') return gaWeeks >= 24 ? { flag: 'red', reason: 'Reduced movements from 24 weeks: same-day CTG.' } : { flag: 'amber', reason: 'Reduced movements reported: assess and reassure; listen to heartbeat.' };
  return { flag: 'green', reason: 'Normal pattern reported.' };
}

/** Alerts the new visit would raise, using the shared rules (computeAlerts) plus local fundal height / itching checks. */
export function previewAlerts(p: Patient, v: Visit): Pick<Alert, 'level' | 'title' | 'reason' | 'action'>[] {
  const tmp: Patient = { ...p, stage: 'pregnancy', complications: [], pregnancy: { ...p.pregnancy, visits: [v] } };
  const out: Pick<Alert, 'level' | 'title' | 'reason' | 'action'>[] = computeAlerts(tmp, v.date).filter((a) => a.source === `visit ${v.date}`);
  // Fundal height and itching rules now live in core computeAlerts.
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1));
}

// ---------- IOM 2009 total gestational weight gain (singleton) ----------
export function iomRange(bmiVal?: number): { label: string; min: number; max: number } | undefined {
  if (bmiVal == null) return undefined;
  if (bmiVal < 18.5) return { label: 'Underweight', min: 12.5, max: 18 };
  if (bmiVal < 25) return { label: 'Normal', min: 11.5, max: 16 };
  if (bmiVal < 30) return { label: 'Overweight', min: 7, max: 11.5 };
  return { label: 'Obese', min: 5, max: 9 };
}

// ---------- "This week" content (mainstream, by band) ----------
export function thisWeek(weeks: number): { baby: string; check: string } {
  if (weeks < 4) return { baby: 'The fertilised egg implants in the womb lining; a home pregnancy test may only just turn positive.', check: 'Folic acid 400 µg daily, stop smoking and alcohol, review medicines.' };
  if (weeks < 8) return { baby: 'The embryo’s heart starts beating (often seen on scan from about 6 weeks) and the neural tube closes.', check: 'Continue folic acid; book the first visit; ask about nausea and any bleeding or pain (rule out ectopic pregnancy).' };
  if (weeks < 12) return { baby: 'All major organs are forming; from about 10 weeks the embryo is called a fetus.', check: 'Booking bloods and first (dating) ultrasound; offer first-trimester screening / NIPT counselling.' };
  if (weeks < 16) return { baby: 'The first trimester ends; the placenta has taken over hormone production and nausea usually eases.', check: 'Nuchal translucency window closes at 13+6; review booking results and blood group.' };
  if (weeks < 20) return { baby: 'Many women feel first movements (quickening) between 16 and 20 weeks, often earlier in a second pregnancy.', check: 'Plan the anomaly scan (19–22 weeks); routine BP, urine and weight.' };
  if (weeks < 24) return { baby: 'Rapid growth; the baby can hear sounds and has regular sleep–wake cycles.', check: 'Anomaly scan results; ask about movements; measure fundal height from 24 weeks.' };
  if (weeks < 28) return { baby: 'The lungs start producing surfactant and the baby is gaining weight steadily.', check: 'Gestational diabetes screening and 2nd antibody screen (24–28 weeks); check Hb.' };
  if (weeks < 32) return { baby: 'Third trimester: the eyes open and the baby lays down fat; movements should be felt daily.', check: 'Anti-D if Rh-negative, pertussis vaccine, growth scan; teach preeclampsia warning signs and reduced-movement advice.' };
  if (weeks < 36) return { baby: 'The baby keeps gaining weight; most turn head-down by about 36 weeks.', check: 'Visits every 2 weeks; check position (presentation), hepatitis B, birth plan.' };
  if (weeks < 40) return { baby: 'Term from 37+0 weeks; the baby is ready to be born and keeps gaining weight.', check: 'Group B Strep swab per local policy, signs of labour, when to call; check presentation.' };
  return { baby: 'Past the due date: the baby is fully mature; placental function is monitored.', check: 'CTG and amniotic fluid every 2–3 days; discuss induction between 41+0 and 42+0.' };
}
