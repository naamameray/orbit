/// <reference types="jest" />
import { bracketTax, computeMonth, insurance, incomeTaxWithCredits, Job, Shift, TAX_CONFIG } from './salary';

const cafe: Job = { id: 'cafe', name: 'בית קפה', payType: 'hourly', rate: 40, pensionPct: 6, studyFundPct: 0, isMain: true };
const tutor: Job = { id: 'tutor', name: 'שיעורים', payType: 'hourly', rate: 88, pensionPct: 6, studyFundPct: 0, isMain: false };

describe('bracketTax', () => {
  it('is zero for zero income', () => expect(bracketTax(0)).toBe(0));
  it('charges 10% inside the first bracket', () => expect(bracketTax(5000)).toBeCloseTo(500));
  it('crosses into the second bracket', () => expect(bracketTax(8000)).toBeCloseTo(701 + 990 * 0.14));
  it('adds surtax above the threshold', () => {
    const at = bracketTax(TAX_CONFIG.surtaxThreshold);
    expect(bracketTax(TAX_CONFIG.surtaxThreshold + 1000) - at).toBeCloseTo(1000 * 0.5);
  });
});

describe('insurance', () => {
  it('uses the reduced rate below the threshold', () => {
    const r = insurance(6400);
    expect(r.nationalInsurance + r.health).toBeCloseTo(6400 * 0.0427);
  });
  it('uses the full rate above the threshold', () => {
    const r = insurance(10000);
    const reduced = 7522 * 0.0427;
    expect(r.nationalInsurance + r.health).toBeCloseTo(reduced + (10000 - 7522) * 0.1217);
  });
  it('stops at the maximum income', () => {
    expect(insurance(80000).health).toBeCloseTo(insurance(50695).health);
  });
});

describe('incomeTaxWithCredits', () => {
  it('never goes below zero', () => expect(incomeTaxWithCredits(3000, 0, 2.75)).toBe(0));
  it('subtracts credit points', () => {
    expect(incomeTaxWithCredits(9000, 0, 2.25)).toBeCloseTo(bracketTax(9000) - 2.25 * 242);
  });
});

describe('computeMonth', () => {
  const shifts: Shift[] = [
    { id: '1', jobId: 'cafe', date: '2026-12-01', hours: 40 },
    { id: '2', jobId: 'cafe', date: '2026-12-10', hours: 32 },
    { id: '3', jobId: 'tutor', date: '2026-12-05', hours: 40 },
    { id: '4', jobId: 'cafe', date: '2026-11-30', hours: 99 },
  ];

  it('only counts shifts in the month', () => {
    const r = computeMonth([cafe, tutor], shifts, '2026-12', { creditPoints: 2.75 });
    expect(r.perJob[0].hours).toBe(72);
    expect(r.gross).toBe(72 * 40 + 40 * 88);
  });

  it('matches the design example: 6,400 gross, no income tax, ~5,743 net', () => {
    const r = computeMonth([cafe, tutor], shifts, '2026-12', { creditPoints: 2.75 });
    expect(r.gross).toBe(6400);
    expect(r.incomeTax).toBe(0);
    expect(r.pension).toBe(384);
    expect(r.net).toBeCloseTo(6400 - 384 - 6400 * 0.0427, 0);
  });

  it('flags tax coordination when there are two paying jobs', () => {
    const r = computeMonth([cafe, tutor], shifts, '2026-12', { creditPoints: 2.75 });
    expect(r.hasSecondaryIncome).toBe(true);
    expect(r.withoutCoordination.incomeTax).toBeCloseTo(3520 * 0.47);
    expect(r.coordinationSavings).toBeCloseTo(3520 * 0.47);
  });

  it('does not flag coordination for a single job', () => {
    const r = computeMonth([cafe, tutor], shifts.filter((s) => s.jobId === 'cafe'), '2026-12', { creditPoints: 2.75 });
    expect(r.hasSecondaryIncome).toBe(false);
    expect(r.coordinationSavings).toBe(0);
  });

  it('pays a monthly salary regardless of hours', () => {
    const office: Job = { id: 'o', name: 'משרד', payType: 'monthly', rate: 9000, pensionPct: 6, studyFundPct: 2.5, isMain: true };
    const r = computeMonth([office], [], '2026-12', { creditPoints: 2.25 });
    expect(r.gross).toBe(9000);
    expect(r.studyFund).toBe(225);
    expect(r.incomeTax).toBeGreaterThan(0);
  });
});
