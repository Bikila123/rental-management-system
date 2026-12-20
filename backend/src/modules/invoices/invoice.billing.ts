import { addDays, addMonths, daysInclusive, minDate } from '../../core/dates.js';

export interface BillingPeriod {
  periodStart: string;
  periodEnd: string;
  /** Months billed; fractional when the lease ends part-way through a cycle. */
  months: number;
}

interface BillableLease {
  startDate: string;
  endDate: string;
  billingCycleMonths: number;
}

/**
 * Billing periods of a lease whose start date falls within [from, to].
 * Periods are anchored to the lease start date ("anniversary billing"): a
 * quarterly lease starting 15 Mar is billed 15 Mar, 15 Jun, 15 Sep, ...
 */
export function billingPeriodsStartingIn(lease: BillableLease, from: string, to: string): BillingPeriod[] {
  const cycle = lease.billingCycleMonths;
  const periods: BillingPeriod[] = [];
  for (let index = 0; ; index++) {
    const periodStart = addMonths(lease.startDate, index * cycle);
    if (periodStart > to || periodStart > lease.endDate) break;
    if (periodStart < from) continue;

    const fullEnd = addDays(addMonths(lease.startDate, (index + 1) * cycle), -1);
    const periodEnd = minDate(fullEnd, lease.endDate);
    const months =
      periodEnd === fullEnd
        ? cycle
        : Math.round(((cycle * daysInclusive(periodStart, periodEnd)) / daysInclusive(periodStart, fullEnd)) * 100) / 100;
    periods.push({ periodStart, periodEnd, months });
  }
  return periods;
}
