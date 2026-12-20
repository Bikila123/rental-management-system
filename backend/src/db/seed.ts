/**
 * Seeds a demo business center with rooms, business tenants, leases, invoices
 * and payments. Run with `npm run db:seed`. Safe to re-run: it does nothing when
 * the demo account already exists.
 */
import { eq } from 'drizzle-orm';
import { addDays, addMonths, today } from '../core/dates.js';
import { register } from '../modules/auth/auth.service.js';
import { createBuilding } from '../modules/buildings/building.service.js';
import { generateInvoices } from '../modules/invoices/invoice.service.js';
import { createLease } from '../modules/leases/lease.service.js';
import { createRequest } from '../modules/maintenance/maintenance.service.js';
import { changePlan, updateOrganization } from '../modules/organizations/organization.service.js';
import { recordPayment } from '../modules/payments/payment.service.js';
import { bulkCreateRooms, createRoom } from '../modules/rooms/room.service.js';
import { createTenant } from '../modules/tenants/tenant.service.js';
import type { BusinessCategory } from '../modules/tenants/tenant.model.js';
import { users } from '../modules/users/user.model.js';
import { createUser } from '../modules/users/user.service.js';
import { closeDatabase, db, runMigrations } from './client.js';

const DEMO_EMAIL = 'demo@rentalhub.app';
const DEMO_PASSWORD = 'demo12345';

await runMigrations();

const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, DEMO_EMAIL));
if (existing) {
  console.log(`Demo data already present. Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  await closeDatabase();
  process.exit(0);
}

const session = await register({
  organizationName: 'Sunrise Business Center',
  name: 'Demo Owner',
  email: DEMO_EMAIL,
  password: DEMO_PASSWORD,
  currency: 'USD',
});
const organizationId = session.organization.id;
const auth = { userId: session.user.id, organizationId, role: 'OWNER' as const };

await changePlan(organizationId, 'PROFESSIONAL');
await updateOrganization(organizationId, {
  taxRate: 15,
  phone: '+1 555 0100',
  address: '12 Market Street, Downtown',
});
await createUser(auth, {
  name: 'Maria Manager',
  email: 'manager@rentalhub.app',
  password: DEMO_PASSWORD,
  role: 'MANAGER',
});

// --- Buildings and rooms ---------------------------------------------------
const tower = await createBuilding(organizationId, {
  name: 'Sunrise Tower',
  code: 'ST',
  address: '12 Market Street',
  city: 'Downtown',
  floorsCount: 5,
  basementFloors: 1,
  description: 'Main business center: retail on the ground floor, services and offices above.',
});
const annex = await createBuilding(organizationId, {
  name: 'Sunrise Annex',
  code: 'SA',
  address: '14 Market Street',
  city: 'Downtown',
  floorsCount: 2,
  basementFloors: 0,
  description: 'Food court and wellness annex.',
});

const floorPlan = [
  { buildingId: tower.id, floor: 0, prefix: 'G-', startNumber: 1, count: 8, type: 'SHOP', areaSqm: 45, monthlyRent: 1800 },
  { buildingId: tower.id, floor: 1, prefix: '', startNumber: 101, count: 8, type: 'SHOP', areaSqm: 35, monthlyRent: 1200 },
  { buildingId: tower.id, floor: 2, prefix: '', startNumber: 201, count: 8, type: 'STUDIO', areaSqm: 30, monthlyRent: 950 },
  { buildingId: tower.id, floor: 3, prefix: '', startNumber: 301, count: 4, type: 'HALL', areaSqm: 120, monthlyRent: 2600 },
  { buildingId: tower.id, floor: 4, prefix: '', startNumber: 401, count: 6, type: 'OFFICE', areaSqm: 28, monthlyRent: 850 },
  { buildingId: annex.id, floor: 0, prefix: 'A-', startNumber: 1, count: 6, type: 'RESTAURANT', areaSqm: 60, monthlyRent: 2200 },
  { buildingId: annex.id, floor: 1, prefix: 'A-', startNumber: 101, count: 4, type: 'STUDIO', areaSqm: 40, monthlyRent: 1100 },
] as const;

const roomByNumber = new Map<string, string>();
for (const plan of floorPlan) {
  for (const room of await bulkCreateRooms(organizationId, plan)) roomByNumber.set(room.roomNumber, room.id);
}
for (const number of ['B-1', 'B-2']) {
  const room = await createRoom(organizationId, {
    buildingId: tower.id,
    roomNumber: number,
    floor: -1,
    type: 'STORAGE',
    areaSqm: 20,
    monthlyRent: 300,
  });
  roomByNumber.set(number, room.id);
}

// --- Business tenants and their leases ---------------------------------------
const monthStart = `${today().slice(0, 7)}-01`;
const tenantsToLease: {
  name: string;
  category: BusinessCategory;
  contact: string;
  room: string;
  startMonthsAgo: number;
  termMonths: number;
  rent?: number;
  serviceCharge?: number;
  cycle?: 1 | 3 | 6 | 12;
}[] = [
  { name: 'FreshMart Supermarket', category: 'SUPERMARKET', contact: 'Daniel Bekele', room: 'G-1', startMonthsAgo: 14, termMonths: 36, rent: 3200, serviceCharge: 250 },
  { name: 'Bean There Cafe', category: 'CAFE', contact: 'Sara Tadesse', room: 'G-2', startMonthsAgo: 8, termMonths: 24, serviceCharge: 150 },
  { name: 'City Pharmacy', category: 'PHARMACY', contact: 'Dr. Yonas Alemu', room: 'G-3', startMonthsAgo: 20, termMonths: 24, serviceCharge: 150, cycle: 3 },
  { name: 'Prime Bank - Sunrise Branch', category: 'BANK', contact: 'Helen Girma', room: 'G-4', startMonthsAgo: 10, termMonths: 60, rent: 2500, serviceCharge: 300, cycle: 12 },
  { name: 'Urban Threads Boutique', category: 'CLOTHING', contact: 'Liya Mekonnen', room: 'G-6', startMonthsAgo: 5, termMonths: 12, serviceCharge: 150 },
  { name: 'GadgetHub Electronics', category: 'ELECTRONICS', contact: 'Kidus Haile', room: '101', startMonthsAgo: 11, termMonths: 12, serviceCharge: 100 },
  { name: 'Sharp & Fresh Barbershop', category: 'BARBERSHOP', contact: 'Abel Tesfaye', room: '102', startMonthsAgo: 6, termMonths: 24, serviceCharge: 100 },
  { name: 'Glow Beauty Salon', category: 'BEAUTY_SALON', contact: 'Meron Ayele', room: '103', startMonthsAgo: 4, termMonths: 24, serviceCharge: 100 },
  { name: 'Casa Decor & Interiors', category: 'DECOR', contact: 'Ruth Lemma', room: '105', startMonthsAgo: 9, termMonths: 24, serviceCharge: 100, cycle: 3 },
  { name: 'Little Steps Kids Wear', category: 'CLOTHING', contact: 'Hanna Wolde', room: '106', startMonthsAgo: 3, termMonths: 12, serviceCharge: 100 },
  { name: 'Smile Dental Clinic', category: 'CLINIC', contact: 'Dr. Samuel Kebede', room: '201', startMonthsAgo: 16, termMonths: 36, serviceCharge: 80, cycle: 6 },
  { name: 'Lens & Light Photo Studio', category: 'OTHER', contact: 'Nahom Getachew', room: '203', startMonthsAgo: 7, termMonths: 12, serviceCharge: 80 },
  { name: 'Iron Paradise Gym', category: 'GYM', contact: 'Biruk Assefa', room: '301', startMonthsAgo: 12, termMonths: 36, rent: 2400, serviceCharge: 200 },
  { name: 'Iron Paradise Gym', category: 'GYM', contact: 'Biruk Assefa', room: '302', startMonthsAgo: 12, termMonths: 36, rent: 2400, serviceCharge: 200 },
  { name: 'Apex Consulting', category: 'OFFICE', contact: 'Tigist Fikru', room: '401', startMonthsAgo: 9, termMonths: 12, serviceCharge: 60, cycle: 3 },
  { name: 'Nexa Software Labs', category: 'OFFICE', contact: 'Eyob Mulugeta', room: '402', startMonthsAgo: 2, termMonths: 24, serviceCharge: 60 },
  { name: 'Spice Route Restaurant', category: 'RESTAURANT', contact: 'Selam Worku', room: 'A-1', startMonthsAgo: 13, termMonths: 24, serviceCharge: 200 },
  { name: 'Burger Barn', category: 'RESTAURANT', contact: 'Robel Tefera', room: 'A-2', startMonthsAgo: 6, termMonths: 24, serviceCharge: 200 },
  { name: 'Zen Yoga Studio', category: 'GYM', contact: 'Mahlet Desta', room: 'A-101', startMonthsAgo: 11, termMonths: 12, serviceCharge: 90 },
  { name: 'FreshMart Supermarket', category: 'SUPERMARKET', contact: 'Daniel Bekele', room: 'B-1', startMonthsAgo: 14, termMonths: 36, rent: 300 },
];

const tenantIds = new Map<string, string>();
for (const entry of tenantsToLease) {
  if (!tenantIds.has(entry.name)) {
    const slug = entry.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const tenant = await createTenant(organizationId, {
      businessName: entry.name,
      businessCategory: entry.category,
      contactPerson: entry.contact,
      phone: `+1 555 ${String(1000 + tenantIds.size * 37).slice(0, 4)}`,
      email: `${slug.slice(0, 16)}@example.com`,
      taxId: `TIN-${100200 + tenantIds.size * 13}`,
      tradeLicenseNumber: `TL-${2024}-${4000 + tenantIds.size}`,
    });
    tenantIds.set(entry.name, tenant.id);
  }
  const startDate = addMonths(monthStart, -entry.startMonthsAgo);
  await createLease(organizationId, {
    roomId: roomByNumber.get(entry.room)!,
    tenantId: tenantIds.get(entry.name)!,
    startDate,
    endDate: addDays(addMonths(startDate, entry.termMonths), -1),
    monthlyRent: entry.rent,
    serviceCharge: entry.serviceCharge ?? 0,
    securityDeposit: (entry.rent ?? 1500) * 2,
    billingCycleMonths: entry.cycle ?? 1,
    paymentDueDays: 7,
  });
}

// An upcoming lease (reserved room) and a prospect without a lease yet.
const juiceBar = await createTenant(organizationId, {
  businessName: 'Tropical Juice Bar',
  businessCategory: 'CAFE',
  contactPerson: 'Bethel Amare',
  phone: '+1 555 2468',
});
await createLease(organizationId, {
  roomId: roomByNumber.get('A-3')!,
  tenantId: juiceBar.id,
  startDate: addMonths(monthStart, 1),
  endDate: addDays(addMonths(monthStart, 13), -1),
  serviceCharge: 150,
  securityDeposit: 4400,
  billingCycleMonths: 1,
  paymentDueDays: 7,
});
await createTenant(organizationId, {
  businessName: 'Paper & Ink Stationery',
  businessCategory: 'RETAIL_STORE',
  contactPerson: 'Yared Tsegaye',
  notes: 'Interested in a ground-floor shop from next quarter.',
});

// --- Invoices for the last 6 months and payments ------------------------------
const invoiceIds: { id: string; total: number; month: number }[] = [];
for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
  const month = addMonths(monthStart, -monthsAgo).slice(0, 7);
  const result = await generateInvoices(organizationId, month);
  for (const invoice of result.invoices) invoiceIds.push({ id: invoice.id, total: invoice.total, month: monthsAgo });
}

const methods = ['BANK_TRANSFER', 'MOBILE_MONEY', 'CASH', 'CHEQUE'] as const;
for (const [index, invoice] of invoiceIds.entries()) {
  // Older invoices are mostly paid; the current month is partly collected.
  const skip = invoice.month === 0 ? index % 2 === 0 : index % 9 === 0;
  if (skip) continue;
  const partial = index % 7 === 0;
  const amount = partial ? Math.round(invoice.total * 0.5 * 100) / 100 : invoice.total;
  const paidOn = addDays(addMonths(monthStart, -invoice.month), 3 + (index % 5));
  await recordPayment(auth, {
    invoiceId: invoice.id,
    amount,
    paidOn: paidOn > today() ? today() : paidOn,
    method: methods[index % methods.length],
    reference: `RCPT-${10000 + index}`,
  });
}

// --- Maintenance ------------------------------------------------------------
await createRequest(organizationId, {
  buildingId: tower.id,
  roomId: roomByNumber.get('G-2'),
  tenantId: tenantIds.get('Bean There Cafe'),
  title: 'Espresso bar sink is leaking',
  category: 'PLUMBING',
  priority: 'HIGH',
});
await createRequest(organizationId, {
  buildingId: tower.id,
  title: 'Elevator 2 making noise between floors 2 and 3',
  category: 'ELEVATOR',
  priority: 'URGENT',
});
await createRequest(organizationId, {
  buildingId: annex.id,
  roomId: roomByNumber.get('A-1'),
  tenantId: tenantIds.get('Spice Route Restaurant'),
  title: 'Kitchen exhaust fan service',
  category: 'HVAC',
  priority: 'MEDIUM',
});
await createRequest(organizationId, {
  buildingId: tower.id,
  roomId: roomByNumber.get('G-5'),
  title: 'Repaint vacant shop before viewing',
  category: 'OTHER',
  priority: 'LOW',
});

console.log('Demo data created.');
console.log(`  Owner:   ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
console.log(`  Manager: manager@rentalhub.app / ${DEMO_PASSWORD}`);
await closeDatabase();
