import { and, count, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { roundMoney, today } from '../../core/dates.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import type { AuthContext } from '../auth/auth.types.js';
import { invoices } from '../invoices/invoice.model.js';
import { recalculateInvoice } from '../invoices/invoice.service.js';
import { tenants } from '../tenants/tenant.model.js';
import { users } from '../users/user.model.js';
import { payments } from './payment.model.js';
import type { ListPaymentsQuery, RecordPaymentInput } from './payment.validation.js';

const paymentColumns = {
  id: payments.id,
  amount: payments.amount,
  paidOn: payments.paidOn,
  method: payments.method,
  reference: payments.reference,
  notes: payments.notes,
  createdAt: payments.createdAt,
  invoice: { id: invoices.id, invoiceNumber: invoices.invoiceNumber },
  tenant: { id: tenants.id, businessName: tenants.businessName },
  receivedBy: users.name,
};

function joinedPayments() {
  return db
    .select(paymentColumns)
    .from(payments)
    .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .innerJoin(tenants, eq(tenants.id, payments.tenantId))
    .leftJoin(users, eq(users.id, payments.receivedById));
}

export async function listPayments(organizationId: string, query: ListPaymentsQuery) {
  const filters = [eq(payments.organizationId, organizationId)];
  if (query.tenantId) filters.push(eq(payments.tenantId, query.tenantId));
  if (query.invoiceId) filters.push(eq(payments.invoiceId, query.invoiceId));
  if (query.method) filters.push(eq(payments.method, query.method));
  if (query.from) filters.push(gte(payments.paidOn, query.from));
  if (query.to) filters.push(lte(payments.paidOn, query.to));
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(
      or(
        ilike(payments.reference, pattern),
        ilike(invoices.invoiceNumber, pattern),
        ilike(tenants.businessName, pattern),
      )!,
    );
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);

  const [rows, [{ total, totalAmount }]] = await Promise.all([
    joinedPayments()
      .where(where)
      .orderBy(desc(payments.paidOn), desc(payments.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count(), totalAmount: sql<number>`coalesce(sum(${payments.amount}), 0)`.mapWith(Number) })
      .from(payments)
      .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
      .innerJoin(tenants, eq(tenants.id, payments.tenantId))
      .where(where),
  ]);
  const result = paginated(rows, query.page, query.pageSize, total);
  return { ...result, meta: { ...result.meta, totalAmount } };
}

export async function recordPayment(auth: AuthContext, input: RecordPaymentInput) {
  if (input.paidOn > today()) throw new BadRequestError('Payment date cannot be in the future');

  const paymentId = await db.transaction(async (tx) => {
    const [invoice] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, input.invoiceId), eq(invoices.organizationId, auth.organizationId)))
      .for('update');
    if (!invoice) throw new NotFoundError('Invoice');
    if (invoice.status === 'VOID') throw new ConflictError('Payments cannot be recorded on a void invoice');
    if (invoice.status === 'PAID') throw new ConflictError('This invoice is already fully paid');

    const balance = roundMoney(invoice.total - invoice.amountPaid);
    if (input.amount > balance) {
      throw new BadRequestError(`Amount exceeds the outstanding balance of ${balance.toFixed(2)}`);
    }

    const [payment] = await tx
      .insert(payments)
      .values({
        ...input,
        organizationId: auth.organizationId,
        tenantId: invoice.tenantId,
        receivedById: auth.userId,
      })
      .returning({ id: payments.id });
    await recalculateInvoice(tx, invoice.id);
    return payment.id;
  });

  const [payment] = await joinedPayments().where(eq(payments.id, paymentId));
  return payment;
}

/** Deletes a payment entered by mistake and restores the invoice balance. */
export async function deletePayment(organizationId: string, id: string) {
  await db.transaction(async (tx) => {
    const [payment] = await tx
      .select({ id: payments.id, invoiceId: payments.invoiceId })
      .from(payments)
      .where(and(eq(payments.id, id), eq(payments.organizationId, organizationId)));
    if (!payment) throw new NotFoundError('Payment');
    await tx.select({ id: invoices.id }).from(invoices).where(eq(invoices.id, payment.invoiceId)).for('update');
    await tx.delete(payments).where(eq(payments.id, id));
    await recalculateInvoice(tx, payment.invoiceId);
  });
}
