import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, app, setupDatabase, signUp } from './helpers.js';

beforeAll(setupDatabase);

describe('auth', () => {
  it('registers an organization with its owner and sets the session cookie', async () => {
    const response = await request(app)
      .post(api('/auth/register'))
      .send({
        organizationName: 'Bole Business Center',
        name: 'Abebe',
        email: 'Abebe@Example.com',
        password: 'password123',
        currency: 'etb',
      })
      .expect(201);

    expect(response.body.data.user).toMatchObject({ email: 'abebe@example.com', role: 'OWNER' });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.organization).toMatchObject({
      name: 'Bole Business Center',
      slug: 'bole-business-center',
      currency: 'ETB',
      plan: 'STARTER',
    });
    expect(response.headers['set-cookie']?.[0]).toMatch(/access_token=.+HttpOnly/);
  });

  it('rejects duplicate emails', async () => {
    const client = await signUp();
    const response = await request(app)
      .post(api('/auth/register'))
      .send({ organizationName: 'Another', name: 'Someone', email: client.email, password: 'password123' })
      .expect(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials and rejects invalid ones', async () => {
    const client = await signUp();
    await request(app).post(api('/auth/login')).send({ email: client.email, password: 'wrong-password' }).expect(401);
    const response = await request(app)
      .post(api('/auth/login'))
      .send({ email: client.email, password: 'password123' })
      .expect(200);
    expect(response.body.data.token).toEqual(expect.any(String));
  });

  it('authenticates with the cookie as well as the bearer token', async () => {
    const client = await signUp();
    await request(app).get(api('/auth/me')).set('Cookie', `access_token=${client.token}`).expect(200);
    await request(app).get(api('/auth/me')).expect(401);
    await request(app).get(api('/auth/me')).set('Authorization', 'Bearer not-a-token').expect(401);
  });

  it('validates request bodies', async () => {
    const response = await request(app)
      .post(api('/auth/register'))
      .send({ organizationName: 'X', email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.map((detail: { path: string }) => detail.path)).toEqual(
      expect.arrayContaining(['organizationName', 'email', 'password', 'name']),
    );
  });

  it('lets admins add team members with restricted roles', async () => {
    const owner = await signUp();
    const created = await owner
      .post('/users', { name: 'Accountant', email: `acc-${Date.now()}@example.com`, password: 'password123', role: 'ACCOUNTANT' })
      .expect(201);

    const login = await request(app)
      .post(api('/auth/login'))
      .send({ email: created.body.data.email, password: 'password123' })
      .expect(200);
    const accountant = { Authorization: `Bearer ${login.body.data.token}` };

    // Accountants can read but not change property data.
    await request(app).get(api('/buildings')).set(accountant).expect(200);
    await request(app).post(api('/buildings')).set(accountant).send({ name: 'Nope' }).expect(403);
    await owner.patch(`/users/${created.body.data.id}`, { role: 'OWNER' }).expect(400);
  });
});
