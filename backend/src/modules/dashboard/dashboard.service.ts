import { and, asc, count, desc, eq, gte, inArray, lt, lte, ne, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { addDays, addMonths, monthBounds, roundMoney, today } from '../../core/dates.js';
import { buildings } from '../buildings/building.model.js';
import { invoices } from '../invoices/invoice.model.js';
import { leases } from '../leases/lease.model.js';
import { maintenanceRequests } from '../maintenance/maintenance.model.js';
import { getOrganizationRecord } from '../organizations/organization.service.js';
import { payments } from '../payments/payment.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

const sum = (value: ReturnType<typeof sql>) => sql<number>`coalesce(sum(${value}), 0)`.mapWith(Number);
const countIf = (condition: ReturnType<typeof sql>) => sql<number>`count(case when ${condition} then 1 end)`.mapWith(Number);
/** Sum of `value` over the rows matching `condition`. */
const sumIf = (value: ReturnType<typeof sql>, condition: ReturnType<typeof sql>) => sum(sql`case when ${condition} then ${value} end`);

export async function getSummary(organizationId: string) {
  const date = today();
  const { start: monthStart, end: monthEnd } = monthBounds(date.slice(0, 7));
  const trendStart = addMonths(monthStart, -5);
  const currentLease = and(
    eq(leases.organizationId, organizationId),
    eq(leases.status, 'ACTIVE'),
    lte(leases.startDate, date),
    gte(leases.endDate, date),
  );
  const outstanding = sql`${invoices.status} in ('ISSUED', 'PARTIALLY_PAID')`;
  const paidMonth = sql<string>`date_format(${payments.paidOn}, '%Y-%m')`;
  const issuedMonth = sql<string>`date_format(${invoices.issueDate}, '%Y-%m')`;

  const [
    organization,
    roomsByStatus,
    [{ buildingCount }],
    [leaseTotals],
    [receivables],
    [{ collectedThisMonth }],
    [{ invoicedThisMonth }],
    occupancyByBuilding,
    tenantMix,
    expiringLeases,
    overdueInvoices,
    collectionTrend,
    invoicedTrend,
    [maintenance],
    recentPayments,
  ] = await Promise.all([
    getOrganizationRecord(organizationId),
    db
      .select({ status: rooms.status, total: count() })
      .from(rooms)
      .where(eq(rooms.organizationId, organizationId))
      .groupBy(rooms.status),
    db.select({ buildingCount: count() }).from(buildings).where(eq(buildings.organizationId, organizationId)),
    db
      .select({
        activeLeases: count(),
        activeTenants: sql<number>`count(distinct ${leases.tenantId})`.mapWith(Number),
        monthlyRentRoll: sum(sql`${leases.monthlyRent} + ${leases.serviceCharge}`),
      })
      .from(leases)
      .where(currentLease),
    db
      .select({
        outstandingAmount: sumIf(sql`${invoices.total} - ${invoices.amountPaid}`, outstanding),
        outstandingCount: countIf(outstanding),
        overdueAmount: sumIf(
          sql`${invoices.total} - ${invoices.amountPaid}`,
          sql`${outstanding} and ${invoices.dueDate} < ${date}`,
        ),
        overdueCount: countIf(sql`${outstanding} and ${invoices.dueDate} < ${date}`),
      })
      .from(invoices)
      .where(eq(invoices.organizationId, organizationId)),
    db
      .select({ collectedThisMonth: sum(sql`${payments.amount}`) })
      .from(payments)
      .where(
        and(
          eq(payments.organizationId, organizationId),
          gte(payments.paidOn, monthStart),
          lte(payments.paidOn, monthEnd),
        ),
      ),
    db
      .select({ invoicedThisMonth: sum(sql`${invoices.total}`) })
      .from(invoices)
      .where(
        and(
          eq(invoices.organizationId, organizationId),
          ne(invoices.status, 'VOID'),
          gte(invoices.issueDate, monthStart),
          lte(invoices.issueDate, monthEnd),
        ),
      ),
    db
      .select({
        buildingId: buildings.id,
        name: buildings.name,
        totalRooms: sql<number>`count(${rooms.id})`.mapWith(Number),
        occupied: countIf(sql`${rooms.status} = 'OCCUPIED'`),
        reserved: countIf(sql`${rooms.status} = 'RESERVED'`),
        vacant: countIf(sql`${rooms.status} = 'VACANT'`),
        maintenance: countIf(sql`${rooms.status} = 'MAINTENANCE'`),
      })
      .from(buildings)
      .leftJoin(rooms, eq(rooms.buildingId, buildings.id))
      .where(eq(buildings.organizationId, organizationId))
      .groupBy(buildings.id, buildings.name)
      .orderBy(asc(buildings.name)),
    db
      .select({
        category: tenants.businessCategory,
        tenants: sql<number>`count(distinct ${tenants.id})`.mapWith(Number),
        rooms: count(),
        monthlyRent: sum(sql`${leases.monthlyRent}`),
      })
      .from(leases)
      .innerJoin(tenants, eq(tenants.id, leases.tenantId))
      .where(currentLease)
      .groupBy(tenants.businessCategory)
      // Sorted by what the chart plots (businesses), ties broken by rooms let.
      .orderBy(desc(sql`count(distinct ${tenants.id})`), desc(count()), asc(tenants.businessCategory)),
    db
      .select({
        id: leases.id,
        endDate: leases.endDate,
        monthlyRent: leases.monthlyRent,
        tenantId: tenants.id,
        businessName: tenants.businessName,
        roomNumber: rooms.roomNumber,
        buildingName: buildings.name,
      })
      .from(leases)
      .innerJoin(tenants, eq(tenants.id, leases.tenantId))
      .innerJoin(rooms, eq(rooms.id, leases.roomId))
      .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
      .where(
        and(
          eq(leases.organizationId, organizationId),
          eq(leases.status, 'ACTIVE'),
          gte(leases.endDate, date),
          lte(leases.endDate, addDays(date, 60)),
        ),
      )
      .orderBy(asc(leases.endDate))
      .limit(8),
    db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        dueDate: invoices.dueDate,
        balance: sql<number>`${invoices.total} - ${invoices.amountPaid}`.mapWith(Number),
        tenantId: tenants.id,
        businessName: tenants.businessName,
      })
      .from(invoices)
      .innerJoin(tenants, eq(tenants.id, invoices.tenantId))
      .where(
        and(
          eq(invoices.organizationId, organizationId),
          inArray(invoices.status, ['ISSUED', 'PARTIALLY_PAID']),
          lt(invoices.dueDate, date),
        ),
      )
      .orderBy(asc(invoices.dueDate))
      .limit(8),
    db
      .select({ month: paidMonth, amount: sum(sql`${payments.amount}`) })
      .from(payments)
      .where(and(eq(payments.organizationId, organizationId), gte(payments.paidOn, trendStart)))
      .groupBy(paidMonth),
    db
      .select({ month: issuedMonth, amount: sum(sql`${invoices.total}`) })
      .from(invoices)
      .where(
        and(
          eq(invoices.organizationId, organizationId),
          ne(invoices.status, 'VOID'),
          gte(invoices.issueDate, trendStart),
        ),
      )
      .groupBy(issuedMonth),
    db
      .select({
        open: countIf(sql`${maintenanceRequests.status} in ('OPEN', 'IN_PROGRESS')`),
        urgent: countIf(
          sql`${maintenanceRequests.status} in ('OPEN', 'IN_PROGRESS') and ${maintenanceRequests.priority} in ('HIGH', 'URGENT')`,
        ),
      })
      .from(maintenanceRequests)
      .where(eq(maintenanceRequests.organizationId, organizationId)),
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        paidOn: payments.paidOn,
        method: payments.method,
        businessName: tenants.businessName,
        invoiceNumber: invoices.invoiceNumber,
      })
      .from(payments)
      .innerJoin(tenants, eq(tenants.id, payments.tenantId))
      .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
      .where(eq(payments.organizationId, organizationId))
      .orderBy(desc(payments.paidOn), desc(payments.createdAt))
      .limit(6),
  ]);

  const statusCount = Object.fromEntries(roomsByStatus.map((row) => [row.status, row.total]));
  const totalRooms = roomsByStatus.reduce((total, row) => total + row.total, 0);
  const occupied = statusCount.OCCUPIED ?? 0;

  const collectedByMonth = new Map(collectionTrend.map((row) => [row.month, row.amount]));
  const invoicedByMonth = new Map(invoicedTrend.map((row) => [row.month, row.amount]));
  const revenueTrend = Array.from({ length: 6 }, (_, index) => {
    const month = addMonths(trendStart, index).slice(0, 7);
    return { month, invoiced: invoicedByMonth.get(month) ?? 0, collected: collectedByMonth.get(month) ?? 0 };
  });

  return {
    currency: organization.currency,
    asOf: date,
    rooms: {
      total: totalRooms,
      occupied,
      vacant: statusCount.VACANT ?? 0,
      reserved: statusCount.RESERVED ?? 0,
      maintenance: statusCount.MAINTENANCE ?? 0,
      occupancyRate: totalRooms === 0 ? 0 : Math.round((occupied / totalRooms) * 1000) / 10,
    },
    buildings: buildingCount,
    activeLeases: leaseTotals.activeLeases,
    activeTenants: leaseTotals.activeTenants,
    monthlyRentRoll: roundMoney(leaseTotals.monthlyRentRoll),
    finance: {
      invoicedThisMonth: roundMoney(invoicedThisMonth),
      collectedThisMonth: roundMoney(collectedThisMonth),
      outstandingAmount: roundMoney(receivables.outstandingAmount),
      outstandingCount: receivables.outstandingCount,
      overdueAmount: roundMoney(receivables.overdueAmount),
      overdueCount: receivables.overdueCount,
    },
    maintenance,
    occupancyByBuilding: occupancyByBuilding.map((row) => ({
      ...row,
      occupancyRate: row.totalRooms === 0 ? 0 : Math.round((row.occupied / row.totalRooms) * 1000) / 10,
    })),
    tenantMix,
    revenueTrend,
    expiringLeases,
    overdueInvoices,
    recentPayments,
  };
}
