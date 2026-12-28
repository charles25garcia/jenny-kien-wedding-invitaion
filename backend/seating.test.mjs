import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRsvpServer, readConfig } from './server.mjs';
import { checkSeating } from '../worker/seating-checks.mjs';

test('seating API persists and applies capacity across local servers', async (t) => {
  const root = fileURLToPath(new URL('./test-data/', import.meta.url));
  mkdirSync(root, { recursive: true });
  const directory = mkdtempSync(join(root, 'seating-'));
  const database = join(directory, 'rsvp.sqlite');
  const apps = [
    createRsvpServer(database, { seatingAdminPassword: 'test seating password', seatingAllowedOrigin: '' }),
    createRsvpServer(database, { seatingAdminPassword: 'test seating password', seatingAllowedOrigin: '' }),
    createRsvpServer(database, { seatingAdminPassword: '', seatingAllowedOrigin: '' }),
  ];
  const previousOrigin = process.env.SEATING_ALLOWED_ORIGIN;
  try {
    process.env.SEATING_ALLOWED_ORIGIN = 'http://127.0.0.1:5173';
    apps.push(createRsvpServer(database, { seatingAdminPassword: 'test seating password' }));
  } finally {
    if (previousOrigin === undefined) delete process.env.SEATING_ALLOWED_ORIGIN;
    else process.env.SEATING_ALLOWED_ORIGIN = previousOrigin;
  }
  for (const app of apps) await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    for (const app of apps) {
      await new Promise((resolve) => app.server.close(resolve));
      app.closeDatabase();
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const base = (index) => `http://127.0.0.1:${apps[index].server.address().port}`;
  let next = 0;
  const request = (path, options) => fetch(`${base(next++ % 2)}${path}`, options);
  const missing = await fetch(`${base(2)}/api/seating/admin`);
  assert.equal(missing.status, 503);
  assert.match((await missing.json()).error, /not configured/);
  assert.equal((await fetch(`${base(2)}/api/attendees`)).status, 503);
  const sameOrigin = await fetch(`${base(0)}/api/seating/admin/tables`, {
    method: 'POST',
    headers: { Authorization: 'Bearer test seating password', Origin: base(0), 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(sameOrigin.status, 400);
  const createTable = (index, origin, number) => fetch(`${base(index)}/api/seating/admin/tables`, {
    method: 'POST',
    headers: { Authorization: 'Bearer test seating password', Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ number, capacity: 1 }),
  });
  assert.equal((await createTable(0, 'http://127.0.0.1:5173', 999)).status, 403);
  assert.equal((await createTable(3, 'http://evil.example', 999)).status, 403);
  const configured = await createTable(3, 'http://127.0.0.1:5173', 999);
  assert.equal(configured.status, 201);
  assert.equal(configured.headers.get('access-control-allow-origin'), null);
  const { id } = await configured.json();
  assert.equal((await fetch(`${base(3)}/api/seating/admin/tables/${id}`, {
    method: 'DELETE', headers: { Authorization: 'Bearer test seating password', Origin: 'http://127.0.0.1:5173' },
  })).status, 200);
  await checkSeating(request, 'test seating password');
  const auth = { Authorization: 'Bearer test seating password' };
  const roster = await (await fetch(`${base(1)}/api/seating/admin`, { headers: auth })).json();
  assert.equal(roster.tables.length, 1);
  assert.equal(roster.assignments[0].name, 'Other Updated');
  await new Promise((resolve) => apps[0].server.close(resolve));
  apps[0].closeDatabase();
  apps[0] = createRsvpServer(database, { seatingAdminPassword: 'test seating password', seatingAllowedOrigin: '' });
  await new Promise((resolve) => apps[0].server.listen(0, '127.0.0.1', resolve));
  assert.deepEqual(await (await fetch(`${base(0)}/api/seating?name=other%20updated`)).json(), {
    guest: { name: 'Other Updated', tableNumber: 2 },
  });

});

test('seating allowed origin rejects invalid configuration', () => {
  for (const origin of ['*', 'null', 'https://example.com/path', 'https://example.com?x=1', 'https://user@example.com']) {
    assert.throws(() => createRsvpServer('unused.sqlite', { seatingAllowedOrigin: origin }), /SEATING_ALLOWED_ORIGIN/);
    assert.throws(() => readConfig({ SEATING_ALLOWED_ORIGIN: origin }), /SEATING_ALLOWED_ORIGIN/);
  }
  assert.equal(readConfig({ SEATING_ALLOWED_ORIGIN: 'http://127.0.0.1:5173' }).seatingAllowedOrigin, 'http://127.0.0.1:5173');
});
