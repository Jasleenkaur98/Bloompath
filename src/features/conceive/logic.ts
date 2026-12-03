// Pure helpers for the Conceive module (local; core/clinical.ts stays untouched).
import type { ConceiveData, CycleEntry, Flag, ISODate, IvfCycle, IvfStepKey, PreconceptionChecklist } from '../../core/types';
import { addDays, daysBetween, eddFromTransfer, fertileWindow } from '../../core/clinical';

export const monthsBetween = (from: ISODate, to: ISODate): number => Math.max(0, Math.floor(daysBetween(from, to) / 30.44));

// ---------- Referral for fertility workup ----------
export interface ReferralAdvice { flag: Flag; title: string; reason: string; knownIssues: string[] }

/** Known issues that justify referral without waiting (irregular cycles, tubal or male factor). */
export function knownIssues(c: ConceiveData): string[] {
  const out: string[] = [];
  if (c.cycles.some((x) => cycleIrregular(x.cycleLength))) out.push('irregular cycles');
  if (c.workup.tubalPatency === 'blocked') out.push('blocked fallopian tube(s)');
  if (c.workup.spermConcentration != null && c.workup.spermConcentration < 16) out.push('low sperm concentration (male factor)');
  if (c.workup.amh != null && c.workup.amh < 1.1) out.push('low AMH (reduced ovarian reserve)');
  return out;
}

/** ASRM/ACOG/NICE style: 12 months if <35, 6 months if 35+, immediately if 40+ or known issues. */
export function referralAdvice(age: number, c: ConceiveData, today: ISODate): ReferralAdvice {
  const issues = knownIssues(c);
  const limit = age >= 35 ? 6 : 12;
  const months = c.tryingSince ? monthsBetween(c.tryingSince, today) : undefined;
  if (issues.length) {
    return { flag: 'red', title: 'Refer for fertility workup now', reason: `Known issue: ${issues.join(', ')} – no need to wait.`, knownIssues: issues };
  }
  if (age >= 40) {
    return { flag: 'red', title: 'Refer for fertility workup now', reason: `Age ${age}: women 40 and over are usually offered assessment straight away.`, knownIssues: issues };
  }
  if (months == null) {
    return { flag: 'green', title: 'Enter "trying since" date', reason: `Referral threshold for age ${age}: ${limit} months of regular unprotected intercourse.`, knownIssues: issues };
  }
  if (months >= limit) {
    return { flag: 'red', title: 'Refer for fertility workup', reason: `Trying for ${months} months; threshold for age ${age} is ${limit} months.`, knownIssues: issues };
  }
  if (months >= limit - 2) {
    return { flag: 'amber', title: 'Referral threshold soon', reason: `Trying for ${months} months; refer at ${limit} months (age ${age}).`, knownIssues: issues };
  }
  return { flag: 'green', title: 'No referral needed yet', reason: `Trying for ${months} months; refer at ${limit} months (age ${age}) if not pregnant.`, knownIssues: issues };
}

// ---------- Cycles ----------
export const cycleIrregular = (len: number): boolean => len < 21 || len > 35;
export const sortCycles = (cs: CycleEntry[]): CycleEntry[] => [...cs].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
export const latestCycle = (cs: CycleEntry[]): CycleEntry | undefined => sortCycles(cs).at(-1);
export const averageCycleLength = (cs: CycleEntry[]): number | undefined =>
  cs.length ? Math.round((cs.reduce((s, c) => s + c.cycleLength, 0) / cs.length) * 10) / 10 : undefined;

export type DayKind = 'period' | 'fertile' | 'ovulation' | 'nextPeriod' | 'none';
export function calendarStrip(periodStart: ISODate, cycleLength: number, days = 35): { date: ISODate; kind: DayKind; cycleDay: number }[] {
  const fw = fertileWindow(periodStart, cycleLength);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(periodStart, i);
    let kind: DayKind = 'none';
    if (i < 5) kind = 'period';
    if (date >= fw.start && date <= fw.end) kind = 'fertile';
    if (date === fw.ovulation) kind = 'ovulation';
    if (date === fw.nextPeriod) kind = 'nextPeriod';
    return { date, kind, cycleDay: i + 1 };
  });
}

// ---------- Workup flags ----------
export interface FlagMsg { flag: Flag; text: string }
export const amhFlag = (amh?: number): FlagMsg | undefined =>
  amh == null ? undefined : amh < 1.1
    ? { flag: 'amber', text: 'Below 1.1 ng/mL: suggests reduced ovarian reserve. Suggested next step: discuss treatment timing with fertility specialist.' }
    : { flag: 'green', text: 'At or above 1.1 ng/mL: no sign of reduced ovarian reserve.' };

export const spermFlag = (c?: number): FlagMsg | undefined =>
  c == null ? undefined : c < 5
    ? { flag: 'red', text: 'Below 5 million/mL (severe oligozoospermia). Suggested next step: repeat analysis and andrology referral; ICSI usually discussed.' }
    : c < 16
      ? { flag: 'amber', text: 'Below WHO 2021 lower reference limit (16 million/mL). Suggested next step: repeat semen analysis after about 3 months, andrology review.' }
      : { flag: 'green', text: 'At or above WHO 2021 lower reference limit (16 million/mL).' };

export const tubalFlag = (t?: 'open' | 'blocked' | 'unknown'): FlagMsg | undefined =>
  t === 'blocked' ? { flag: 'red', text: 'Blocked tube(s): natural conception or IUI unlikely to work. Suggested next step: discuss IVF.' }
    : t === 'open' ? { flag: 'green', text: 'Tubes open (patent).' }
      : t === 'unknown' ? { flag: 'amber', text: 'Not yet tested. Suggested next step: HyCoSy or HSG as part of the workup.' } : undefined;

export const betaHcgFlag = (v?: number): FlagMsg | undefined =>
  v == null ? undefined : v < 5
    ? { flag: 'red', text: 'Below 5 IU/L: negative pregnancy test.' }
    : v <= 25
      ? { flag: 'amber', text: '5–25 IU/L: borderline. Suggested next step: repeat beta-hCG in 48 hours.' }
      : { flag: 'green', text: 'Above 25 IU/L: positive. Suggested next step: repeat in 48 h (should roughly double), early scan at about 6–7 weeks.' };

// ---------- IVF ----------
export const IVF_STEPS: { key: IvfStepKey; label: string }[] = [
  { key: 'consultation', label: 'Consultation' },
  { key: 'stimulation', label: 'Stimulation' },
  { key: 'trigger', label: 'Trigger shot' },
  { key: 'retrieval', label: 'Egg retrieval' },
  { key: 'fertilisation', label: 'Fertilisation' },
  { key: 'transfer', label: 'Embryo transfer' },
  { key: 'betaHcg', label: 'Pregnancy test (beta-hCG)' },
];

/** Typical beta-hCG timing: day-5 transfer + 9 days, day-3 transfer + 11 days. */
export const pregnancyTestDue = (transfer: ISODate, embryoDay: 3 | 5 = 5): ISODate => addDays(transfer, embryoDay === 5 ? 9 : 11);

export type StepState = 'done' | 'next' | 'upcoming' | 'unset';
export function stepStates(cycle: IvfCycle, today: ISODate): Record<IvfStepKey, StepState> {
  const out = {} as Record<IvfStepKey, StepState>;
  let nextGiven = false;
  for (const s of IVF_STEPS) {
    const d = cycle.steps[s.key];
    if (!d) out[s.key] = 'unset';
    else if (d <= today) out[s.key] = 'done';
    else if (!nextGiven && cycle.outcome !== 'cancelled') { out[s.key] = 'next'; nextGiven = true; }
    else out[s.key] = 'upcoming';
  }
  return out;
}

/** Most recent IVF cycle with a transfer date (used for pregnancy dating hand-off). */
export const latestTransferCycle = (cs: IvfCycle[]): IvfCycle | undefined =>
  [...cs].filter((c) => c.steps.transfer && c.outcome !== 'cancelled' && c.outcome !== 'negative')
    .sort((a, b) => (a.steps.transfer ?? '').localeCompare(b.steps.transfer ?? '')).at(-1);

export const ivfEdd = (c: IvfCycle): ISODate | undefined => (c.steps.transfer ? eddFromTransfer(c.steps.transfer, c.embryoDay ?? 5) : undefined);

// ---------- Preconception checklist ----------
export const CHECKLIST: { key: keyof PreconceptionChecklist; label: string; help: string }[] = [
  { key: 'folicAcid', label: 'Taking folic acid (folate)', help: '400 µg daily from at least 4 weeks before conception until the end of week 12. Higher dose (e.g. 5 mg) only if advised by a doctor (e.g. previous neural tube defect, diabetes, BMI 30+, antiepileptic drugs).' },
  { key: 'rubellaImmune', label: 'Rubella immunity checked (German measles)', help: 'Check vaccination record (2 doses) or antibodies. Vaccinate if not immune, then avoid pregnancy for 1 month.' },
  { key: 'varicellaImmune', label: 'Chickenpox immunity checked (varicella)', help: 'History of chickenpox, 2 vaccine doses or antibodies. Live vaccine: avoid pregnancy for 1 month after.' },
  { key: 'cervicalScreeningUpToDate', label: 'Cervical screening up to date (Pap / HPV test)', help: 'Do any due screening before pregnancy.' },
  { key: 'medicationReview', label: 'Medication review done', help: 'Check for drugs harmful in pregnancy (teratogenic), e.g. valproate, isotretinoin, ACE inhibitors, methotrexate, warfarin. Switch before conception – never stop without medical advice.' },
  { key: 'chronicDiseaseReview', label: 'Chronic conditions reviewed', help: 'E.g. diabetes (good glucose control first), high blood pressure, epilepsy, thyroid or autoimmune disease.' },
  { key: 'thyroidChecked', label: 'Thyroid checked (TSH blood test)', help: 'Especially with symptoms, thyroid history, autoimmune disease or infertility.' },
  { key: 'noSmoking', label: 'Not smoking', help: 'Both partners. Smoking lowers fertility and harms the baby. Offer stop-smoking support.' },
  { key: 'noAlcohol', label: 'No alcohol', help: 'No safe amount of alcohol is known when trying to conceive or in pregnancy.' },
  { key: 'healthyBmi', label: 'Healthy weight (BMI 18.5–24.9)', help: 'Under- or overweight can reduce fertility; even 5–10% weight loss helps if BMI is 30+.' },
];
