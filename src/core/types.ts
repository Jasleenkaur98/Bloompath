// Shared data model for BloomPath. Modules READ these types; only the lead edits this file.

export type Stage = 'conceive' | 'pregnancy' | 'birth' | 'postpartum' | 'closed';
export type Flag = 'green' | 'amber' | 'red';
export type ISODate = string; // 'YYYY-MM-DD'

export interface Alert {
  id: string;
  level: Flag; // amber = watch, red = act now
  title: string; // short, e.g. "High blood pressure"
  reason: string; // one sentence with the value, e.g. "BP 152/98 mmHg at week 31"
  action: string; // suggested next step
  source: string; // rule origin, e.g. "visit 2026-11-02"
}

export interface RiskFactors {
  ageOver35: boolean; // derived from DOB but can be stored
  bmiOver30: boolean;
  previousPreeclampsia: boolean;
  previousGdm: boolean;
  previousPreterm: boolean;
  previousCesarean: boolean;
  chronicHypertension: boolean;
  diabetesPreexisting: boolean;
  multiplePregnancy: boolean;
  ivfConception: boolean;
  smoker: boolean;
  autoimmune: boolean; // e.g. lupus, antiphospholipid syndrome
  kidneyDisease: boolean;
  notes: string;
}

export interface PreconceptionChecklist {
  folicAcid: boolean;
  rubellaImmune: boolean;
  varicellaImmune: boolean;
  cervicalScreeningUpToDate: boolean;
  medicationReview: boolean;
  chronicDiseaseReview: boolean;
  noSmoking: boolean;
  noAlcohol: boolean;
  healthyBmi: boolean;
  thyroidChecked: boolean;
}

export interface CycleEntry {
  id: string;
  periodStart: ISODate;
  cycleLength: number; // days
}

export type IvfStepKey =
  | 'consultation'
  | 'stimulation'
  | 'trigger'
  | 'retrieval'
  | 'fertilisation'
  | 'transfer'
  | 'betaHcg';

export interface IvfCycle {
  id: string;
  protocol: 'antagonist' | 'long agonist' | 'natural' | 'frozen embryo transfer';
  treatment: 'IVF' | 'ICSI' | 'FET';
  steps: Partial<Record<IvfStepKey, ISODate>>; // date each step was done/planned
  eggsRetrieved?: number;
  embryosFertilised?: number;
  embryoDay?: 3 | 5; // embryo age at transfer
  embryosTransferred?: number;
  betaHcg?: number; // IU/L
  outcome: 'ongoing' | 'positive' | 'negative' | 'cancelled';
  notes: string;
}

export interface ConceiveData {
  checklist: PreconceptionChecklist;
  cycles: CycleEntry[];
  tryingSince?: ISODate;
  workup: { amh?: number; spermConcentration?: number; tubalPatency?: 'open' | 'blocked' | 'unknown'; notes: string };
  ivfCycles: IvfCycle[];
}

export type DatingMethod = 'lmp' | 'scan' | 'ivf';

export interface Visit {
  id: string;
  date: ISODate;
  gaWeeks: number; // gestational week at visit (auto-filled)
  systolic?: number;
  diastolic?: number;
  weightKg?: number;
  urineProtein?: 'neg' | 'trace' | '1+' | '2+' | '3+';
  fundalHeightCm?: number;
  fetalHeartRate?: number; // bpm
  fetalMovement?: 'normal' | 'reduced' | 'n/a';
  glucoseFasting?: number; // mmol/L
  hb?: number; // g/dL
  symptoms: string[]; // e.g. ['headache', 'bleeding']
  notes: string;
  by: string;
}

export interface PregnancyData {
  lmp?: ISODate;
  cycleLength: number;
  datingMethod: DatingMethod;
  scanDate?: ISODate; // for scan dating
  scanGaDays?: number; // GA in days measured at scan
  ivfTransferDate?: ISODate;
  ivfEmbryoDay?: 3 | 5;
  edd?: ISODate; // calculated & stored
  fetuses: number;
  gravida: number;
  para: number;
  bloodGroup?: string; // e.g. "A Rh-"
  visits: Visit[];
  screeningsDone: Record<string, ISODate>; // screening id -> date done
}

export interface Complication {
  id: string;
  libraryId: string; // id in complication library (e.g. 'preeclampsia')
  name: string;
  diagnosedOn: ISODate;
  severity: 'mild' | 'moderate' | 'severe';
  status: 'suspected' | 'confirmed' | 'monitoring' | 'resolved';
  plan: string;
}

export interface BirthPlan {
  place: 'hospital' | 'birth centre' | 'home' | '';
  painRelief: string[]; // e.g. ['epidural', 'gas and air']
  companion: string;
  feeding: 'breast' | 'formula' | 'undecided' | 'mixed';
  wishes: string;
}

export interface BirthRecord {
  date?: ISODate;
  time?: string;
  gaWeeks?: number;
  onset: 'spontaneous' | 'induced' | 'pre-labour caesarean' | '';
  mode: 'vaginal' | 'assisted (vacuum/forceps)' | 'planned caesarean' | 'emergency caesarean' | '';
  bloodLossMl?: number;
  perineum: 'intact' | '1st degree' | '2nd degree' | '3rd degree' | '4th degree' | 'episiotomy' | 'n/a' | '';
  complications: string;
}

export interface Baby {
  id: string;
  name: string;
  sex: 'female' | 'male' | 'unknown';
  weightG?: number;
  lengthCm?: number;
  apgar1?: number;
  apgar5?: number;
  apgar10?: number;
  nicu: boolean;
  notes: string;
}

export interface PostpartumCheck {
  id: string;
  date: ISODate;
  dayPostpartum: number;
  systolic?: number;
  diastolic?: number;
  bleeding: 'normal' | 'heavy' | 'very heavy / clots';
  woundOk: boolean;
  feeding: 'breast' | 'formula' | 'mixed';
  moodConcern: boolean; // low mood / anxiety reported
  fever: boolean;
  notes: string;
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  dob: ISODate;
  phone: string;
  email: string;
  insurance: string;
  partnerName: string;
  heightCm?: number;
  weightKg?: number; // pre-pregnancy
  language: 'de' | 'en' | 'other';
  stage: Stage;
  createdAt: ISODate;
  nextAppointment?: ISODate;
  risk: RiskFactors;
  conceive: ConceiveData;
  pregnancy: PregnancyData;
  complications: Complication[];
  birthPlan: BirthPlan;
  birth: BirthRecord;
  babies: Baby[];
  postpartum: PostpartumCheck[];
  sixWeekReview: Record<string, boolean>; // checklist id -> done
  notes: string;
}
