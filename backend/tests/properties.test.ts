import { beforeAll, describe, expect, it } from 'vitest';
import { setupDatabase, signUp } from './helpers.js';

beforeAll(setupDatabase);

describe('buildings and rooms', () => {
  it('creates a building and numbered rooms floor by floor', async () => {
    const client = await signUp();
    const building = await client
      .post('/buildings', { name: 'Unity Business Center', city: 'Addis Ababa', floorsCount: 4, basementFloors: 1 })
      .expect(201);
    const buildingId = building.body.data.id;

    const ground = await client
      .post('/rooms/bulk', { buildingId, floor: 0, prefix: 'G-', startNumber: 1, count: 5, type: 'SHOP', monthlyRent: 1200 })
      .expect(201);
    expect(ground.body.data.map((room: { roomNumber: string }) => room.roomNumber)).toEqual([
      'G-1',
      'G-2',
      'G-3',
      'G-4',
      'G-5',
    ]);
    await client
      .post('/rooms/bulk', { buildingId, floor: 2, startNumber: 201, count: 3, type: 'OFFICE', monthlyRent: 800 })
      .expect(201);
    await client.post('/rooms', { buildingId, roomNumber: 'B-01', floor: -1, type: 'STORAGE' }).expect(201);

    // Duplicate room numbers and floors outside the building are rejected.
    await client.post('/rooms', { buildingId, roomNumber: '201', floor: 2 }).expect(409);
    const outside = await client.post('/rooms', { buildingId, roomNumber: '901', floor: 9 }).expect(400);
    expect(outside.body.error.message).toContain('outside');

    const list = await client.get(`/rooms?buildingId=${buildingId}&pageSize=50`).expect(200);
    expect(list.body.meta.total).toBe(9);
    expect(list.body.data[0]).toMatchObject({ roomNumber: 'B-01', floor: -1, status: 'VACANT', currentLease: null });

    const detail = await client.get(`/buildings/${buildingId}`).expect(200);
    expect(detail.body.data.stats).toMatchObject({ totalRooms: 9, vacant: 9, occupied: 0, occupancyRate: 0 });

    // A building cannot shrink below the floors that have rooms.
    await client.patch(`/buildings/${buildingId}`, { floorsCount: 2 }).expect(400);
  });

  it('enforces subscription plan limits', async () => {
    const client = await signUp();
    await client.post('/buildings', { name: 'First' }).expect(201);
    const second = await client.post('/buildings', { name: 'Second' }).expect(402);
    expect(second.body.error.code).toBe('PLAN_LIMIT_REACHED');

    await client.put('/organization/plan', { plan: 'PROFESSIONAL' }).expect(200);
    await client.post('/buildings', { name: 'Second' }).expect(201);

    const usage = await client.get('/organization/usage').expect(200);
    expect(usage.body.data.usage.buildings).toEqual({ used: 2, limit: 5 });
    await client.put('/organization/plan', { plan: 'STARTER' }).expect(402);
  });

  it('isolates data between organizations', async () => {
    const alpha = await signUp('Alpha Center');
    const beta = await signUp('Beta Center');
    const building = await alpha.post('/buildings', { name: 'Alpha Tower', floorsCount: 2 }).expect(201);

    await beta.get(`/buildings/${building.body.data.id}`).expect(404);
    await beta.post('/rooms', { buildingId: building.body.data.id, roomNumber: '1', floor: 0 }).expect(404);
    const list = await beta.get('/buildings').expect(200);
    expect(list.body.data).toEqual([]);
  });
});
