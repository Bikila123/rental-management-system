/**
 * Aggregates the table definitions that live inside each feature module so
 * Drizzle (queries + drizzle-kit migrations) sees the full schema.
 */
export * from '../modules/organizations/organization.model.js';
export * from '../modules/users/user.model.js';
export * from '../modules/buildings/building.model.js';
export * from '../modules/rooms/room.model.js';
export * from '../modules/tenants/tenant.model.js';
export * from '../modules/leases/lease.model.js';
export * from '../modules/invoices/invoice.model.js';
export * from '../modules/payments/payment.model.js';
export * from '../modules/maintenance/maintenance.model.js';
