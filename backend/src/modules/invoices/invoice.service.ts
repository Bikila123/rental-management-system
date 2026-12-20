import { and, asc, count, desc, eq, gte, like, inArray, lt, lte, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { db, type Executor, type Transaction } from '../../db/client.js';
import { addDays, minDate, monthBounds, roundMoney, today } from '../../core/dates.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import { buildings } from '../buildings/building.model.js';
import { leases } from '../leases/lease.model.js';
import { organizations } from '../organizations/organization.model.js';
import { getOrganizationRecord } from '../organizations/organization.service.js';
import { payments } from '../payments/payment.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';
import { users } from '../users/user.model.js';
import { billingPeriodsStartingIn } from './invoice.billing.js';
import { invoiceItems, invoices, type InvoiceStatus } from './invoice.model.js';
import type { CreateInvoiceInput, ListInvoicesQuery } from './invoice.validation.js';

const OUTSTANDING: InvoiceStatus[] = ['ISSUED', 'PARTIALLY_PAID'];

const invoiceColumns = {
  id: invoices.id,
  invoiceNumber: invoices.invoiceNumber,
  issueDate: invoices.issueDate,
  dueDate: invoices.dueDate,
  periodStart: invoices.periodStart,
  periodEnd: invoices.periodEnd,
  subtotal: invoices.subtotal,
  taxRate: invoices.taxRate,
  taxAmount: invoices.taxAmount,
  total: invoices.total,
  amountPaid: invoices.amountPaid,
  status: invoices.status,
  notes: invoices.notes,
  leaseId: invoices.leaseId,
  createdAt: invoices.createdAt,
  tenant: { id: tenants.id, businessName: tenants.businessName, businessCategory: tenants.businessCategory },
  roomNumber: rooms.roomNumber,
  buildingName: buildings.name,
};

function withDerived<T extends { total: number; amountPaid: number; status: InvoiceStatus; dueDate: string }>(invoice: T) {
  return {
    ...invoice,
    balance: roundMoney(invoice.total - invoice.amountPaid),
    isOverdue: OUTSTANDING.includes(invoice.status) && invoice.dueDate < today(),
  };
}

export async function listInvoices(organizationId: string, query: ListInvoicesQuery) {
  const filters = [eq(invoices.organizationId, organizationId)];
  if (query.status === 'OVERDUE') {
    filters.push(inArray(invoices.status, OUTSTANDING), lt(invoices.dueDate, today()));
  } else if (query.status === 'OUTSTANDING') {
    filters.push(inArray(invoices.status, OUTSTANDING));
  } else if (query.status) {
    filters.push(eq(invoices.status, query.status));
  }
  if (query.tenantId) filters.push(eq(invoices.tenantId, query.tenantId));
  if (query.leaseId) filters.push(eq(invoices.leaseId, query.leaseId));
  if (query.from) filters.push(gte(invoices.issueDate, query.from));
  if (query.to) filters.push(lte(invoices.issueDate, query.to));
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(or(like(invoices.invoiceNumber, pattern), like(tenants.businessName, pattern))!);
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select(invoiceColumns)
      .from(invoices)
      .innerJoin(tenants, eq(tenants.id, invoices.tenantId))
      .leftJoin(rooms, eq(rooms.id, invoices.roomId))
      .leftJoin(buildings, eq(buildings.id, rooms.buildingId))
      .where(where)
      .orderBy(desc(invoices.issueDate), desc(invoices.invoiceNumber))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(invoices)
      .innerJoin(tenants, eq(tenants.id, invoices.tenantId))
      .where(where),
  ]);
  return paginated(rows.map(withDerived), query.page, query.pageSize, total);
}

export async function getInvoice(organizationId: string, id: string) {
  const [invoice] = await db
    .select({
      ...invoiceColumns,
      tenant: {
        id: tenants.id,
        businessName: tenants.businessName,
        businessCategory: tenants.businessCategory,
        contactPerson: tenants.contactPerson,
        phone: tenants.phone,
        email: tenants.email,
        taxId: tenants.taxId,
      },
    })
    .from(invoices)
    .innerJoin(tenants, eq(tenants.id, invoices.tenantId))
    .leftJoin(rooms, eq(rooms.id, invoices.roomId))
    .leftJoin(buildings, eq(buildings.id, rooms.buildingId))
    .where(and(eq(invoices.id, id), eq(invoices.organizationId, organizationId)));
  if (!invoice) throw new NotFoundError('Invoice');

  const [items, invoicePayments, organization] = await Promise.all([
    db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, id)).orderBy(asc(invoiceItems.description)),
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        paidOn: payments.paidOn,
        method: payments.method,
        reference: payments.reference,
        notes: payments.notes,
        receivedBy: users.name,
      })
      .from(payments)
      .leftJoin(users, eq(users.id, payments.receivedById))
      .where(eq(payments.invoiceId, id))
      .orderBy(asc(payments.paidOn), asc(payments.createdAt)),
    getOrganizationRecord(organizationId),
  ]);

  return {
    ...withDerived(invoice),
    items,
    payments: invoicePayments,
    issuer: {
      name: organization.name,
      email: organization.email,
      phone: organization.phone,
      address: organization.address,
      currency: organization.currency,
    },
  };
}

/**
 * Reserves the next sequential invoice number. The UPDATE locks the organization row
 * until the transaction ends, so concurrent invoices never share a number.
 */
async function nextInvoiceNumber(tx: Transaction, organizationId: string, issueDate: string) {
  await tx
    .update(organizations)
    .set({ nextInvoiceNumber: sql`${organizations.nextInvoiceNumber} + 1` })
    .where(eq(organizations.id, organizationId));
  const [row] = await tx
    .select({ prefix: organizations.invoicePrefix, next: organizations.nextInvoiceNumber })
    .from(organizations)
    .where(eq(organizations.id, organizationId));
  const sequence = row.next - 1;
  return `${row.prefix}-${issueDate.slice(0, 4)}-${String(sequence).padStart(5, '0')}`;
}

interface DraftInvoice {
  organizationId: string;
  tenantId: string;
  leaseId: string | null;
  roomId: string | null;
  issueDate: string;
  dueDate: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  taxRate: number;
  notes?: string | null;
  items: { description: string; quantity: number; unitPrice: number }[];
}

async function insertInvoice(tx: Transaction, draft: DraftInvoice) {
  const items = draft.items.map((item) => ({ ...item, amount: roundMoney(item.quantity * item.unitPrice) }));
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.amount, 0));
  const taxAmount = roundMoney((subtotal * draft.taxRate) / 100);
  const invoiceNumber = await nextInvoiceNumber(tx, draft.organizationId, draft.issueDate);

  const id = randomUUID();
  await tx.insert(invoices).values({
    id,
    organizationId: draft.organizationId,
    tenantId: draft.tenantId,
    leaseId: draft.leaseId,
    roomId: draft.roomId,
    invoiceNumber,
    issueDate: draft.issueDate,
    dueDate: draft.dueDate,
    periodStart: draft.periodStart ?? null,
    periodEnd: draft.periodEnd ?? null,
    subtotal,
    taxRate: draft.taxRate,
    taxAmount,
    total: roundMoney(subtotal + taxAmount),
    notes: draft.notes ?? null,
  });
  await tx.insert(invoiceItems).values(items.map((item) => ({ ...item, invoiceId: id })));
  const [invoice] = await tx.select().from(invoices).where(eq(invoices.id, id));
  return invoice;
}

/** Creates a one-off invoice, e.g. for utilities, repairs or a deposit. */
export async function createInvoice(organizationId: string, input: CreateInvoiceInput) {
  const invoiceId = await db.transaction(async (tx) => {
    const [tenant] = await tx
      .select({ id: tenants.id })
      .from(tenants)
      .where(and(eq(tenants.id, input.tenantId), eq(tenants.organizationId, organizationId)));
    if (!tenant) throw new NotFoundError('Tenant');

    let roomId: string | null = null;
    if (input.leaseId) {
      const [lease] = await tx
        .select({ tenantId: leases.tenantId, roomId: leases.roomId })
        .from(leases)
        .where(and(eq(leases.id, input.leaseId), eq(leases.organizationId, organizationId)));
      if (!lease) throw new NotFoundError('Lease');
      if (lease.tenantId !== tenant.id) throw new BadRequestError('The lease belongs to a different tenant');
      roomId = lease.roomId;
    }

    const organization = await getOrganizationRecord(organizationId, tx);
    const invoice = await insertInvoice(tx, {
      organizationId,
      tenantId: tenant.id,
      leaseId: input.leaseId ?? null,
      roomId,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      taxRate: input.applyTax ? organization.taxRate : 0,
      notes: input.notes,
      items: input.items,
    });
    return invoice.id;
  });
  return getInvoice(organizationId, invoiceId);
}

/**
 * Issues rent invoices for every active lease with a billing period starting in
 * the given month. Safe to run repeatedly: already-billed periods are skipped.
 */
export async function generateInvoices(organizationId: string, month: string) {
  const { start, end } = monthBounds(month);
  const date = today();

  return db.transaction(async (tx) => {
    const organization = await getOrganizationRecord(organizationId, tx);
    const billable = await tx
      .select({
        id: leases.id,
        tenantId: leases.tenantId,
        roomId: leases.roomId,
        startDate: leases.startDate,
        endDate: leases.endDate,
        monthlyRent: leases.monthlyRent,
        serviceCharge: leases.serviceCharge,
        billingCycleMonths: leases.billingCycleMonths,
        paymentDueDays: leases.paymentDueDays,
        roomNumber: rooms.roomNumber,
        buildingName: buildings.name,
        businessName: tenants.businessName,
      })
      .from(leases)
      .innerJoin(rooms, eq(rooms.id, leases.roomId))
      .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
      .innerJoin(tenants, eq(tenants.id, leases.tenantId))
      .where(
        and(
          eq(leases.organizationId, organizationId),
          eq(leases.status, 'ACTIVE'),
          lte(leases.startDate, end),
          gte(leases.endDate, start),
        ),
      )
      .orderBy(asc(buildings.name), asc(rooms.floor), asc(rooms.roomNumber));

    const alreadyBilled = new Set(
      billable.length === 0
        ? []
        : (
            await tx
              .select({ leaseId: invoices.leaseId, periodStart: invoices.periodStart })
              .from(invoices)
              .where(
                and(
                  inArray(
                    invoices.leaseId,
                    billable.map((lease) => lease.id),
                  ),
                  gte(invoices.periodStart, start),
                  lte(invoices.periodStart, end),
                ),
              )
          ).map((row) => `${row.leaseId}:${row.periodStart}`),
    );

    const created: { id: string; invoiceNumber: string; businessName: string; roomNumber: string; total: number }[] = [];
    let skipped = 0;

    for (const lease of billable) {
      for (const period of billingPeriodsStartingIn(lease, start, end)) {
        if (alreadyBilled.has(`${lease.id}:${period.periodStart}`)) {
          skipped++;
          continue;
        }
        const label = `${period.periodStart} to ${period.periodEnd}`;
        const items = [
          {
            description: `Rent - Room ${lease.roomNumber}, ${lease.buildingName} (${label})`,
            quantity: period.months,
            unitPrice: lease.monthlyRent,
          },
        ];
        if (lease.serviceCharge > 0) {
          items.push({ description: `Service charge (${label})`, quantity: period.months, unitPrice: lease.serviceCharge });
        }
        const invoice = await insertInvoice(tx, {
          organizationId,
          tenantId: lease.tenantId,
          leaseId: lease.id,
          roomId: lease.roomId,
          issueDate: minDate(date, period.periodStart),
          dueDate: addDays(period.periodStart, lease.paymentDueDays),
          periodStart: period.periodStart,
          periodEnd: period.periodEnd,
          taxRate: organization.taxRate,
          items,
        });
        created.push({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          businessName: lease.businessName,
          roomNumber: lease.roomNumber,
          total: invoice.total,
        });
      }
    }

    return {
      month,
      createdCount: created.length,
      skippedCount: skipped,
      totalAmount: roundMoney(created.reduce((sum, invoice) => sum + invoice.total, 0)),
      invoices: created,
    };
  });
}

export async function voidInvoice(organizationId: string, id: string) {
  await db.transaction(async (tx) => {
    const [invoice] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, id), eq(invoices.organizationId, organizationId)))
      .for('update');
    if (!invoice) throw new NotFoundError('Invoice');
    if (invoice.status === 'VOID') throw new ConflictError('The invoice is already void');
    if (invoice.amountPaid > 0) throw new ConflictError('Remove the payments recorded on this invoice before voiding it');
    await tx.update(invoices).set({ status: 'VOID' }).where(eq(invoices.id, id));
  });
  return getInvoice(organizationId, id);
}

/** Re-derives `amountPaid` and the status of an invoice from its payments. */
export async function recalculateInvoice(executor: Executor, invoiceId: string) {
  const [[invoice], [{ paid }]] = await Promise.all([
    executor.select({ total: invoices.total, status: invoices.status }).from(invoices).where(eq(invoices.id, invoiceId)),
    executor
      .select({ paid: sql<number>`coalesce(sum(${payments.amount}), 0)`.mapWith(Number) })
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId)),
  ]);
  if (!invoice) throw new NotFoundError('Invoice');
  const amountPaid = roundMoney(paid);
  const status: InvoiceStatus =
    invoice.status === 'VOID'
      ? 'VOID'
      : amountPaid >= invoice.total
        ? 'PAID'
        : amountPaid > 0
          ? 'PARTIALLY_PAID'
          : 'ISSUED';
  await executor.update(invoices).set({ amountPaid, status }).where(eq(invoices.id, invoiceId));
}
