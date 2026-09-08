const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const testSecret = crypto.randomBytes(32).toString('hex');
process.env.JWT_SECRET = testSecret;
const app = require('../src/app');

let server;
let baseUrl;
const testToken = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, testSecret);

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('health endpoint reports API status without a database connection', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('registration validates input before attempting database access', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', email: 'not-an-email', password: 'short' })
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /Name must be between/);
});

test('registration returns a validation error for a null request body', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'null'
  });
  assert.equal(response.status, 400);
});

test('vehicle API requires an authenticated user', async () => {
  const response = await fetch(`${baseUrl}/api/vehicles`);
  assert.equal(response.status, 401);
  assert.match((await response.json()).message, /sign in/i);
});

test('vehicle creation rejects a null body before database access', async () => {
  const response = await fetch(`${baseUrl}/api/vehicles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${testToken}` },
    body: 'null'
  });
  assert.equal(response.status, 400);
});

test('service creation rejects an invalid service type before database access', async () => {
  const response = await fetch(`${baseUrl}/api/vehicles/507f1f77bcf86cd799439011/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${testToken}` },
    body: JSON.stringify({ serviceDate: '2026-12-01', serviceType: 42, cost: 10 })
  });
  assert.equal(response.status, 400);
});
