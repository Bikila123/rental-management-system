import { describe, expect, it } from 'vitest';
import { addMonths } from '../src/core/dates.js';
import { billingPeriodsStartingIn } from '../src/modules/invoices/invoice.billing.js';

describe('date helpers', () => {
  it('clamps to the end of shorter months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });
});

describe('billingPeriodsStartingIn', () => {
  const monthly = { startDate: '2026-01-15', endDate: '2026-12-31', billingCycleMonths: 1 };

  it('returns the monthly period starting in the month', () => {
    expect(billingPeriodsStartingIn(monthly, '2026-03-01', '2026-03-31')).toEqual([
      { periodStart: '2026-03-15', periodEnd: '2026-04-14', months: 1 },
    ]);
  });

  it('bills quarterly leases only in the months a quarter starts', () => {
    const quarterly = { startDate: '2026-01-01', endDate: '2026-12-31', billingCycleMonths: 3 };
    expect(billingPeriodsStartingIn(quarterly, '2026-02-01', '2026-02-28')).toEqual([]);
    expect(billingPeriodsStartingIn(quarterly, '2026-04-01', '2026-04-30')).toEqual([
      { periodStart: '2026-04-01', periodEnd: '2026-06-30', months: 3 },
    ]);
  });

  it('prorates the last period when the lease ends mid-cycle', () => {
    const [period] = billingPeriodsStartingIn(monthly, '2026-12-01', '2026-12-31');
    // 15 Dec - 31 Dec is 17 of the 31 days in the cycle 15 Dec - 14 Jan.
    expect(period).toEqual({ periodStart: '2026-12-15', periodEnd: '2026-12-31', months: 0.55 });
  });

  it('returns nothing outside the lease term', () => {
    expect(billingPeriodsStartingIn(monthly, '2027-01-01', '2027-01-31')).toEqual([]);
    expect(billingPeriodsStartingIn(monthly, '2025-12-01', '2025-12-31')).toEqual([]);
  });
});
