// Fictional demo patients. Dates are relative to today so the demo always looks current.
import type { Patient, Visit } from './types';
import { addDays, eddFromLmp, eddFromTransfer, todayISO } from './clinical';

export const emptyPatient = (): Patient => ({
  id: Math.random().toString(36).slice(2, 10),
  firstName: '', lastName: '', dob: '1995-01-01', phone: '', email: '', insurance: '', partnerName: '',
  language: 'de', stage: 'conceive', createdAt: todayISO(),
  risk: {
    ageOver35: false, bmiOver30: false, previousPreeclampsia: false, previousGdm: false, previousPreterm: false,
    previousCesarean: false, chronicHypertension: false, diabetesPreexisting: false, multiplePregnancy: false,
    ivfConception: false, smoker: false, autoimmune: false, kidneyDisease: false, notes: '',
  },
  conceive: {
    checklist: {
      folicAcid: false, rubellaImmune: false, varicellaImmune: false, cervicalScreeningUpToDate: false, medicationReview: false,
      chronicDiseaseReview: false, noSmoking: false, noAlcohol: false, healthyBmi: false, thyroidChecked: false,
    },
    cycles: [], workup: { notes: '' }, ivfCycles: [],
  },
  pregnancy: { cycleLength: 28, datingMethod: 'lmp', fetuses: 1, gravida: 1, para: 0, visits: [], screeningsDone: {} },
  complications: [],
  birthPlan: { place: '', painRelief: [], companion: '', feeding: 'undecided', wishes: '' },
  birth: { onset: '', mode: '', perineum: '', complications: '' },
  babies: [], postpartum: [], sixWeekReview: {}, notes: '',
});

const t = todayISO();
const d = (n: number) => addDays(t, n);
/** LMP that puts the patient at `weeks`+`days` today. */
const lmpFor = (weeks: number, days = 0) => d(-(weeks * 7 + days));
const visit = (v: Partial<Visit> & { date: string; gaWeeks: number }): Visit => ({ id: Math.random().toString(36).slice(2, 10), symptoms: [], notes: '', by: 'Midwife K. Braun', ...v });

export function demoPatients(): Patient[] {
  const anna = emptyPatient();
  Object.assign(anna, { id: 'p-anna', firstName: 'Anna', lastName: 'Weber', dob: '1992-03-14', phone: '+49 941 555 0101', email: 'anna.weber@example.com', insurance: 'TK', partnerName: 'Markus Weber', heightCm: 168, weightKg: 64, stage: 'conceive', nextAppointment: d(2) });
  anna.conceive.tryingSince = d(-540);
  anna.conceive.checklist = { ...anna.conceive.checklist, folicAcid: true, rubellaImmune: true, varicellaImmune: true, noSmoking: true, noAlcohol: true, healthyBmi: true, medicationReview: true };
  anna.conceive.workup = { amh: 1.4, spermConcentration: 9, tubalPatency: 'open', notes: 'Male factor: reduced sperm concentration. ICSI recommended.' };
  anna.conceive.cycles = [{ id: 'c1', periodStart: d(-30), cycleLength: 29 }, { id: 'c2', periodStart: d(-1), cycleLength: 29 }];
  anna.conceive.ivfCycles = [{ id: 'ivf1', protocol: 'antagonist', treatment: 'ICSI', steps: { consultation: d(-40), stimulation: d(1), trigger: d(12), retrieval: d(14), fertilisation: d(14), transfer: d(19), betaHcg: d(30) }, embryoDay: 5, outcome: 'ongoing', notes: 'Gonal-f 150 IU from cycle day 2.' }];
  anna.risk.ivfConception = true;

  const priya = emptyPatient();
  Object.assign(priya, { id: 'p-priya', firstName: 'Priya', lastName: 'Sharma', dob: '1996-07-02', phone: '+49 941 555 0102', email: 'priya.s@example.com', insurance: 'AOK Bayern', partnerName: 'Arjun Sharma', heightCm: 160, weightKg: 55, stage: 'conceive', language: 'en', nextAppointment: d(14) });
  priya.conceive.tryingSince = d(-120);
  priya.conceive.checklist = { ...priya.conceive.checklist, folicAcid: true, noSmoking: true, noAlcohol: true, healthyBmi: true };
  priya.conceive.cycles = [{ id: 'c1', periodStart: d(-60), cycleLength: 30 }, { id: 'c2', periodStart: d(-30), cycleLength: 30 }, { id: 'c3', periodStart: d(-3), cycleLength: 30 }];

  const sofia = emptyPatient();
  Object.assign(sofia, { id: 'p-sofia', firstName: 'Sofia', lastName: 'Becker', dob: '1997-11-21', phone: '+49 941 555 0103', email: 'sofia.b@example.com', insurance: 'Barmer', partnerName: 'Jonas Becker', heightCm: 172, weightKg: 70, stage: 'pregnancy', nextAppointment: t });
  sofia.pregnancy = { ...sofia.pregnancy, lmp: lmpFor(9, 2), datingMethod: 'lmp', gravida: 1, para: 0, bloodGroup: 'O Rh+' };
  sofia.pregnancy.edd = eddFromLmp(sofia.pregnancy.lmp!, 28);
  sofia.pregnancy.visits = [visit({ date: d(-14), gaWeeks: 7, systolic: 112, diastolic: 70, weightKg: 70, urineProtein: 'neg', symptoms: ['nausea'], notes: 'Positive test at home. Mild nausea.' })];

  const leila = emptyPatient();
  Object.assign(leila, { id: 'p-leila', firstName: 'Leila', lastName: 'Hoffmann', dob: '1987-05-09', phone: '+49 941 555 0104', email: 'leila.h@example.com', insurance: 'DAK', partnerName: 'Tom Hoffmann', heightCm: 165, weightKg: 62, stage: 'pregnancy', nextAppointment: d(5) });
  const leilaTransfer = d(-(24 * 7 + 3) + 19); // day-5 transfer = GA 2+5 -> 24+3 today
  leila.pregnancy = { ...leila.pregnancy, datingMethod: 'ivf', ivfTransferDate: leilaTransfer, ivfEmbryoDay: 5, gravida: 2, para: 0, bloodGroup: 'A Rh-' };
  leila.pregnancy.edd = eddFromTransfer(leilaTransfer, 5);
  leila.risk = { ...leila.risk, ageOver35: true, ivfConception: true };
  leila.conceive.ivfCycles = [{ id: 'ivf1', protocol: 'antagonist', treatment: 'IVF', steps: { stimulation: addDays(leilaTransfer, -19), trigger: addDays(leilaTransfer, -7), retrieval: addDays(leilaTransfer, -5), fertilisation: addDays(leilaTransfer, -5), transfer: leilaTransfer, betaHcg: addDays(leilaTransfer, 11) }, eggsRetrieved: 11, embryosFertilised: 7, embryoDay: 5, embryosTransferred: 1, betaHcg: 312, outcome: 'positive', notes: 'Single blastocyst transfer.' }];
  leila.pregnancy.screeningsDone = { booking: d(-110), us1: d(-95), fts: d(-80), us2: d(-25) };
  leila.pregnancy.visits = [
    visit({ date: d(-60), gaWeeks: 15, systolic: 118, diastolic: 74, weightKg: 64, urineProtein: 'neg', fetalHeartRate: 150, hb: 12.1 }),
    visit({ date: d(-25), gaWeeks: 20, systolic: 120, diastolic: 76, weightKg: 66.5, urineProtein: 'neg', fetalHeartRate: 145, fundalHeightCm: 20, fetalMovement: 'normal', notes: 'Anomaly scan normal, placenta posterior high.' }),
  ];

  const maria = emptyPatient();
  Object.assign(maria, { id: 'p-maria', firstName: 'Maria', lastName: 'Schulz', dob: '1994-08-30', phone: '+49 941 555 0105', email: 'maria.schulz@example.com', insurance: 'TK', partnerName: 'Lukas Schulz', heightCm: 163, weightKg: 82, stage: 'pregnancy', nextAppointment: t });
  maria.pregnancy = { ...maria.pregnancy, lmp: lmpFor(31, 4), gravida: 2, para: 1, bloodGroup: 'B Rh+' };
  maria.pregnancy.edd = eddFromLmp(maria.pregnancy.lmp!);
  maria.risk = { ...maria.risk, bmiOver30: true, previousPreeclampsia: true };
  maria.pregnancy.screeningsDone = { booking: d(-160), us1: d(-150), us2: d(-75), ogtt: d(-35), ab2: d(-35), us3: d(-2) };
  maria.pregnancy.visits = [
    visit({ date: d(-56), gaWeeks: 23, systolic: 124, diastolic: 80, weightKg: 88, urineProtein: 'neg', fetalHeartRate: 140, fundalHeightCm: 23, fetalMovement: 'normal', hb: 11.6 }),
    visit({ date: d(-28), gaWeeks: 27, systolic: 132, diastolic: 84, weightKg: 90, urineProtein: 'trace', fetalHeartRate: 142, fundalHeightCm: 27, fetalMovement: 'normal', glucoseFasting: 4.7 }),
    visit({ date: d(0), gaWeeks: 31, systolic: 148, diastolic: 96, weightKg: 92.5, urineProtein: '1+', fetalHeartRate: 138, fundalHeightCm: 30, fetalMovement: 'normal', symptoms: ['headache', 'swelling'], notes: 'Headache since yesterday, swollen hands.' }),
  ];
  maria.complications = [{ id: 'cx1', libraryId: 'preeclampsia', name: 'Preeclampsia', diagnosedOn: t, severity: 'moderate', status: 'suspected', plan: 'Same-day assessment at Klinikum: bloods, PCR, CTG. Aspirin 150 mg since week 12.' }];

  const nora = emptyPatient();
  Object.assign(nora, { id: 'p-nora', firstName: 'Nora', lastName: 'Wagner', dob: '1990-01-17', phone: '+49 941 555 0106', email: 'nora.w@example.com', insurance: 'Allianz (private)', partnerName: 'Felix Wagner', heightCm: 170, weightKg: 79, stage: 'pregnancy', nextAppointment: d(1) });
  nora.pregnancy = { ...nora.pregnancy, lmp: lmpFor(26, 1), gravida: 3, para: 1, bloodGroup: 'A Rh+' };
  nora.pregnancy.edd = eddFromLmp(nora.pregnancy.lmp!);
  nora.risk = { ...nora.risk, ageOver35: true, previousGdm: true };
  nora.pregnancy.screeningsDone = { booking: d(-130), us1: d(-120), fts: d(-100), us2: d(-45) };
  nora.pregnancy.visits = [visit({ date: d(-3), gaWeeks: 25, systolic: 116, diastolic: 72, weightKg: 85, urineProtein: 'neg', fetalHeartRate: 148, fundalHeightCm: 25, fetalMovement: 'normal', glucoseFasting: 5.4, hb: 10.6, notes: 'Early glucose check because of previous GDM.' })];

  const julia = emptyPatient();
  Object.assign(julia, { id: 'p-julia', firstName: 'Julia', lastName: 'Klein', dob: '1999-04-03', phone: '+49 941 555 0107', email: 'julia.k@example.com', insurance: 'IKK', partnerName: 'Ben Klein', heightCm: 175, weightKg: 68, stage: 'pregnancy', nextAppointment: d(1) });
  julia.pregnancy = { ...julia.pregnancy, lmp: lmpFor(41, 1), gravida: 1, para: 0, bloodGroup: 'O Rh+' };
  julia.pregnancy.edd = eddFromLmp(julia.pregnancy.lmp!);
  julia.pregnancy.screeningsDone = { booking: d(-240), us1: d(-230), fts: d(-215), us2: d(-145), ogtt: d(-105), ab2: d(-105), pertussis: d(-80), us3: d(-70), hbsag: d(-50), gbs: d(-35), birthplan: d(-40) };
  julia.pregnancy.visits = [visit({ date: d(-2), gaWeeks: 40, systolic: 118, diastolic: 76, weightKg: 79, urineProtein: 'neg', fetalHeartRate: 136, fundalHeightCm: 39, fetalMovement: 'normal', notes: 'CTG normal. Discussed induction at 41+.' })];
  julia.birthPlan = { place: 'hospital', painRelief: ['gas and air', 'epidural if needed'], companion: 'Ben (partner)', feeding: 'breast', wishes: 'Delayed cord clamping, skin-to-skin.' };

  const elena = emptyPatient();
  Object.assign(elena, { id: 'p-elena', firstName: 'Elena', lastName: 'Fischer', dob: '1993-09-12', phone: '+49 941 555 0108', email: 'elena.f@example.com', insurance: 'TK', partnerName: 'David Fischer', heightCm: 166, weightKg: 60, stage: 'postpartum', nextAppointment: d(3) });
  elena.pregnancy = { ...elena.pregnancy, lmp: d(-(39 * 7 + 5)), gravida: 1, para: 1, bloodGroup: 'AB Rh+' };
  elena.pregnancy.edd = eddFromLmp(elena.pregnancy.lmp!);
  elena.birth = { date: d(-5), time: '03:42', gaWeeks: 39, onset: 'spontaneous', mode: 'vaginal', bloodLossMl: 650, perineum: '2nd degree', complications: 'None' };
  elena.babies = [{ id: 'b1', name: 'Mila', sex: 'female', weightG: 3340, lengthCm: 51, apgar1: 8, apgar5: 9, apgar10: 10, nicu: false, notes: 'Breastfeeding well.' }];
  elena.postpartum = [
    { id: 'pp1', date: d(-3), dayPostpartum: 2, systolic: 118, diastolic: 74, bleeding: 'normal', woundOk: true, feeding: 'breast', moodConcern: false, fever: false, notes: '' },
    { id: 'pp2', date: d(0), dayPostpartum: 5, systolic: 122, diastolic: 78, bleeding: 'normal', woundOk: true, feeding: 'breast', moodConcern: true, fever: false, notes: 'Tearful, poor sleep, worried about feeding.' },
  ];

  return [maria, sofia, nora, leila, julia, elena, anna, priya];
}
