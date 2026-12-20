import { beforeAll, describe, expect, it } from 'vitest';
import { addDays, addMonths, today } from '../src/core/dates.js';
import { setupDatabase, signUp, type Client } from './helpers.js';

beforeAll(setupDatabase);

async function setupProperty(client: Client) {
  const building = await client.post('/buildings', { name: 'Sheger Center', floorsCount: 3 }).expect(201);
  const rooms = await client
    .post('/rooms/bulk', {
      buildingId: building.body.data.id,
      floor: 1,
      startNumber: 101,
      count: 3,
      monthlyRent: 1000,
    })
    .expect(201);
  const cafe = await client
    .post('/tenants', { businessName: 'Tomoca Corner Cafe', businessCategory: 'CAFE', phone: '+251911000000' })
    .expect(201);
  const barber = await client.post('/tenants', { businessName: 'Sharp Cuts', businessCategory: 'BARBERSHOP' }).expect(201);
  return {
    buildingId: building.body.data.id as string,
    roomIds: rooms.body.data.map((room: { id: string }) => room.id) as string[],
    cafeId: cafe.body.data.id as string,
    barberId: barber.body.data.id as string,
  };
}

describe('leases, invoices and payments', () => {
  it('runs the full rental lifecycle', async () => {
    const client = await signUp();
    await client.patch('/organization', { taxRate: 15 }).expect(200);
    const { roomIds, cafeId, barberId } = await setupProperty(client);

    const monthStart = `${today().slice(0, 7)}-01`;
    const startDate = addMonths(monthStart, -2);

    // Lease room 101 to the cafe: room becomes occupied.
    const lease = await client
      .post('/leases', {
        roomId: roomIds[0],
        tenantId: cafeId,
        startDate,
        endDate: addDays(addMonths(startDate, 12), -1),
        monthlyRent: 1500,
        serviceCharge: 100,
        securityDeposit: 3000,
      })
      .expect(201);
    expect(lease.body.data).toMatchObject({ status: 'ACTIVE', monthlyRent: 1500, tenant: { businessName: 'Tomoca Corner Cafe' } });
    const room = await client.get(`/rooms/${roomIds[0]}`).expect(200);
    expect(room.body.data).toMatchObject({ status: 'OCCUPIED', currentLease: { tenant: { id: cafeId } } });

    // The same room cannot be double-booked.
    const overlap = await client
      .post('/leases', { roomId: roomIds[0], tenantId: barberId, startDate: monthStart, endDate: addMonths(monthStart, 6) })
      .expect(409);
    expect(overlap.body.error.message).toContain('Tomoca Corner Cafe');

    // A future lease reserves the room; rent defaults to the room's asking rent.
    const upcoming = await client
      .post('/leases', {
        roomId: roomIds[1],
        tenantId: barberId,
        startDate: addMonths(monthStart, 1),
        endDate: addMonths(monthStart, 13),
        billingCycleMonths: 3,
      })
      .expect(201);
    expect(upcoming.body.data.monthlyRent).toBe(1000);
    expect((await client.get(`/rooms/${roomIds[1]}`)).body.data.status).toBe('RESERVED');

    // Generate this month's invoices: (1500 + 100) * 1.15 tax.
    const month = monthStart.slice(0, 7);
    const generated = await client.post('/invoices/generate', { month }).expect(201);
    expect(generated.body.data).toMatchObject({ createdCount: 1, skippedCount: 0, totalAmount: 1840 });
    const again = await client.post('/invoices/generate', { month }).expect(201);
    expect(again.body.data).toMatchObject({ createdCount: 0, skippedCount: 1 });

    const invoiceId = generated.body.data.invoices[0].id;
    const invoice = await client.get(`/invoices/${invoiceId}`).expect(200);
    expect(invoice.body.data).toMatchObject({
      subtotal: 1600,
      taxRate: 15,
      taxAmount: 240,
      total: 1840,
      status: 'ISSUED',
      periodStart: monthStart,
    });
    expect(invoice.body.data.invoiceNumber).toMatch(/^INV-\d{4}-00001$/);
    expect(invoice.body.data.items).toHaveLength(2);

    // Partial payment, overpayment guard, then full payment.
    await client.post('/payments', { invoiceId, amount: 839.5, paidOn: today(), method: 'MOBILE_MONEY' }).expect(201);
    expect((await client.get(`/invoices/${invoiceId}`)).body.data).toMatchObject({
      status: 'PARTIALLY_PAID',
      amountPaid: 839.5,
      balance: 1000.5,
    });
    await client.post('/payments', { invoiceId, amount: 0.5, paidOn: today(), method: 'CASH' }).expect(201);
    await client.post('/payments', { invoiceId, amount: 1000.01, paidOn: today() }).expect(400);
    const final = await client.post('/payments', { invoiceId, amount: 1000, paidOn: today(), method: 'BANK_TRANSFER' }).expect(201);
    expect((await client.get(`/invoices/${invoiceId}`)).body.data.status).toBe('PAID');
    await client.post(`/invoices/${invoiceId}/void`).expect(409);

    // Removing a payment reopens the balance.
    await client.delete(`/payments/${final.body.data.id}`).expect(204);
    expect((await client.get(`/invoices/${invoiceId}`)).body.data).toMatchObject({ status: 'PARTIALLY_PAID', balance: 1000 });

    // Tenant balance and dashboard reflect the activity.
    const tenant = await client.get(`/tenants/${cafeId}`).expect(200);
    expect(tenant.body.data).toMatchObject({ balance: 1000, totalPaid: 840, activeLeases: 1, rooms: ['101'] });

    const summary = await client.get('/dashboard/summary').expect(200);
    expect(summary.body.data).toMatchObject({
      rooms: { total: 3, occupied: 1, reserved: 1, vacant: 1 },
      activeLeases: 1,
      monthlyRentRoll: 1600,
      finance: { collectedThisMonth: 840, outstandingAmount: 1000 },
    });
    expect(summary.body.data.tenantMix[0]).toMatchObject({ category: 'CAFE', tenants: 1 });

    // Terminating the lease frees the room.
    const terminated = await client
      .post(`/leases/${lease.body.data.id}/terminate`, { reason: 'Business relocated' })
      .expect(200);
    expect(terminated.body.data).toMatchObject({ status: 'TERMINATED', terminatedOn: today() });
    expect((await client.get(`/rooms/${roomIds[0]}`)).body.data.status).toBe('VACANT');
    await client.post(`/leases/${lease.body.data.id}/terminate`).expect(409);
  });

  it('creates one-off invoices and lists overdue ones', async () => {
    const client = await signUp();
    const { cafeId } = await setupProperty(client);
    const issueDate = addDays(today(), -40);

    const invoice = await client
      .post('/invoices', {
        tenantId: cafeId,
        issueDate,
        dueDate: addDays(issueDate, 10),
        items: [
          { description: 'Electricity', quantity: 320, unitPrice: 2.5 },
          { description: 'Water', unitPrice: 150 },
        ],
      })
      .expect(201);
    expect(invoice.body.data).toMatchObject({ subtotal: 950, total: 950, isOverdue: true });

    const overdue = await client.get('/invoices?status=OVERDUE').expect(200);
    expect(overdue.body.data.map((row: { id: string }) => row.id)).toEqual([invoice.body.data.id]);

    await client.post(`/invoices/${invoice.body.data.id}/void`).expect(200);
    await client.post('/payments', { invoiceId: invoice.body.data.id, amount: 10, paidOn: today() }).expect(409);
    expect((await client.get('/invoices?status=OVERDUE')).body.data).toEqual([]);
  });

  it('tracks maintenance requests', async () => {
    const client = await signUp();
    const { buildingId, roomIds, cafeId } = await setupProperty(client);
    const created = await client
      .post('/maintenance', {
        buildingId,
        roomId: roomIds[0],
        tenantId: cafeId,
        title: 'Leaking sink',
        category: 'PLUMBING',
        priority: 'HIGH',
      })
      .expect(201);
    expect(created.body.data).toMatchObject({ status: 'OPEN', roomNumber: '101', tenantName: 'Tomoca Corner Cafe' });

    const resolved = await client.patch(`/maintenance/${created.body.data.id}`, { status: 'RESOLVED', cost: 45 }).expect(200);
    expect(resolved.body.data.resolvedAt).not.toBeNull();
    expect((await client.get('/maintenance?status=ACTIVE')).body.data).toEqual([]);
  });
});

describe('list endpoints', () => {
  it('filters and searches across modules', async () => {
    const client = await signUp();
    const { roomIds, cafeId, barberId } = await setupProperty(client);
    const start = addMonths(today(), -11);
    await client
      .post('/leases', { roomId: roomIds[2], tenantId: barberId, startDate: start, endDate: addDays(today(), 20) })
      .expect(201);

    const activeTenants = await client.get('/tenants?status=active').expect(200);
    expect(activeTenants.body.data).toEqual([
      expect.objectContaining({ id: barberId, activeLeases: 1, rooms: ['103'], balance: 0 }),
    ]);
    const inactive = await client.get('/tenants?status=inactive&category=CAFE').expect(200);
    expect(inactive.body.data.map((tenant: { id: string }) => tenant.id)).toEqual([cafeId]);

    const byTenantName = await client.get('/rooms?search=sharp').expect(200);
    expect(byTenantName.body.data).toEqual([
      expect.objectContaining({ roomNumber: '103', currentLease: expect.objectContaining({ isUpcoming: false }) }),
    ]);

    const expiring = await client.get('/leases?expiringWithinDays=30').expect(200);
    expect(expiring.body.meta.total).toBe(1);
    const vacant = await client.get('/rooms?status=VACANT').expect(200);
    expect(vacant.body.meta.total).toBe(2);
    await client.get('/payments').expect(200);
    await client.get('/users').expect(200);
  });
});
