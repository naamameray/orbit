// Israeli gross-to-net payroll estimate for employees (שכירים).
//
// All yearly figures live in TAX_CONFIG so they can be updated in one place.
// The figures below are the published 2025 values. Income-tax brackets and the
// credit-point value are frozen by law for 2025–2027; the Bituach Leumi
// thresholds are re-indexed every January, so check them each year at
// btl.gov.il and gov.il (רשות המסים) and update this object.

export const TAX_CONFIG = {
  year: 2025,
  /** Monthly income-tax brackets: [upper limit of the bracket, marginal rate]. */
  brackets: [
    [7010, 0.1],
    [10060, 0.14],
    [16150, 0.2],
    [22440, 0.31],
    [46690, 0.35],
    [Infinity, 0.47],
  ] as [number, number][],
  /** Surtax (מס יסף) on monthly income above this amount. */
  surtaxThreshold: 60130,
  surtaxRate: 0.03,
  /** Value of one credit point (נקודת זיכוי) per month. */
  creditPointValue: 242,
  /** Pension credit: 35% of the employee contribution, up to 7% of salary, salary capped. */
  pensionCreditRate: 0.35,
  pensionCreditMaxPct: 0.07,
  pensionCreditSalaryCap: 9700,
  /** Bituach Leumi + health tax, employee share. */
  insuranceReducedThreshold: 7522,
  insuranceMaxIncome: 50695,
  nationalInsuranceReduced: 0.0104,
  healthReduced: 0.0323,
  nationalInsuranceFull: 0.07,
  healthFull: 0.0517,
  /** Rate a second employer withholds when there is no tax coordination (תיאום מס). */
  secondaryJobRate: 0.47,
};

export type PayType = 'hourly' | 'monthly';

export interface Job {
  id: string;
  name: string;
  payType: PayType;
  /** Hourly rate for hourly jobs, monthly salary for monthly jobs (₪, gross). */
  rate: number;
  /** Employee pension contribution in percent (usually 6). 0 if not yet enrolled. */
  pensionPct: number;
  /** Employee study-fund (קרן השתלמות) contribution in percent, usually 0 or 2.5. */
  studyFundPct: number;
  /** The job that gets the credit points (משכורת עיקרית). */
  isMain: boolean;
  color?: string;
}

export interface Shift {
  id: string;
  jobId: string;
  /** YYYY-MM-DD */
  date: string;
  hours: number;
  note?: string;
}

export interface TaxProfile {
  /** 2.25 for a resident, +0.5 for a woman, plus any others (degree, children…). */
  creditPoints: number;
}

export interface JobMonth {
  job: Job;
  hours: number;
  gross: number;
}

export interface MonthResult {
  perJob: JobMonth[];
  gross: number;
  pension: number;
  studyFund: number;
  nationalInsurance: number;
  health: number;
  incomeTax: number;
  net: number;
  /** What would be withheld if the second job taxes at the maximum rate (no coordination). */
  withoutCoordination: { incomeTax: number; net: number };
  /** True when there is more than one paying job this month. */
  hasSecondaryIncome: boolean;
  /** Extra tax withheld every month without coordination (₪). */
  coordinationSavings: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Tax on a monthly taxable income before credits, including surtax. */
export function bracketTax(income: number, cfg = TAX_CONFIG): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of cfg.brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  if (income > cfg.surtaxThreshold) tax += (income - cfg.surtaxThreshold) * cfg.surtaxRate;
  return tax;
}

/** Bituach Leumi and health tax on a monthly gross. */
export function insurance(gross: number, cfg = TAX_CONFIG): { nationalInsurance: number; health: number } {
  const capped = Math.min(Math.max(gross, 0), cfg.insuranceMaxIncome);
  const reduced = Math.min(capped, cfg.insuranceReducedThreshold);
  const full = capped - reduced;
  return {
    nationalInsurance: reduced * cfg.nationalInsuranceReduced + full * cfg.nationalInsuranceFull,
    health: reduced * cfg.healthReduced + full * cfg.healthFull,
  };
}

function pensionCredit(gross: number, employeePension: number, cfg = TAX_CONFIG): number {
  const eligible = Math.min(employeePension, Math.min(gross, cfg.pensionCreditSalaryCap) * cfg.pensionCreditMaxPct);
  return eligible * cfg.pensionCreditRate;
}

/** Income tax for one income stream that receives credit points. */
export function incomeTaxWithCredits(gross: number, employeePension: number, creditPoints: number, cfg = TAX_CONFIG): number {
  const credits = creditPoints * cfg.creditPointValue + pensionCredit(gross, employeePension, cfg);
  return Math.max(0, bracketTax(gross, cfg) - credits);
}

export function grossForJob(job: Job, hours: number): number {
  return job.payType === 'monthly' ? job.rate : job.rate * hours;
}

/** Shifts that fall in a month given as YYYY-MM. */
export function shiftsInMonth(shifts: Shift[], month: string): Shift[] {
  return shifts.filter((s) => s.date.startsWith(month));
}

export function computeMonth(jobs: Job[], shifts: Shift[], month: string, profile: TaxProfile, cfg = TAX_CONFIG): MonthResult {
  const monthShifts = shiftsInMonth(shifts, month);
  const perJob: JobMonth[] = jobs.map((job) => {
    const hours = monthShifts.filter((s) => s.jobId === job.id).reduce((sum, s) => sum + s.hours, 0);
    return { job, hours, gross: grossForJob(job, hours) };
  });

  const gross = perJob.reduce((s, j) => s + j.gross, 0);
  const pension = perJob.reduce((s, j) => s + (j.gross * j.job.pensionPct) / 100, 0);
  const studyFund = perJob.reduce((s, j) => s + (j.gross * j.job.studyFundPct) / 100, 0);
  const { nationalInsurance, health } = insurance(gross, cfg);

  // Correct liability: all salaries taxed together with the credit points once.
  const incomeTax = incomeTaxWithCredits(gross, pension, profile.creditPoints, cfg);

  // Without coordination: the main job gets the credits, every other paying job
  // withholds at the maximum rate.
  const paying = perJob.filter((j) => j.gross > 0);
  const main = paying.find((j) => j.job.isMain) ?? paying[0];
  let taxNoCoord = 0;
  for (const j of paying) {
    const jobPension = (j.gross * j.job.pensionPct) / 100;
    taxNoCoord += j === main
      ? incomeTaxWithCredits(j.gross, jobPension, profile.creditPoints, cfg)
      : j.gross * cfg.secondaryJobRate;
  }

  const deductions = pension + studyFund + nationalInsurance + health;
  const net = gross - deductions - incomeTax;
  const netNoCoord = gross - deductions - taxNoCoord;

  return {
    perJob,
    gross: round(gross),
    pension: round(pension),
    studyFund: round(studyFund),
    nationalInsurance: round(nationalInsurance),
    health: round(health),
    incomeTax: round(incomeTax),
    net: round(net),
    withoutCoordination: { incomeTax: round(taxNoCoord), net: round(netNoCoord) },
    hasSecondaryIncome: paying.length > 1,
    coordinationSavings: round(Math.max(0, taxNoCoord - incomeTax)),
  };
}
