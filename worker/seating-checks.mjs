import assert from 'node:assert/strict';

export async function checkSeating(request, password) {
  const admin = '/api/seating/admin';
  const call = (path, method = 'GET', body, extraHeaders = {}) => request(path, {
    method,
    headers: {
      Authorization: `Bearer ${password}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...extraHeaders,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const saved = async (response, status) => {
    assert.equal(response.status, status, await response.clone().text());
    return response.json();
  };
  assert.equal((await request(admin)).status, 401);
  assert.equal((await call(`${admin}/unknown`, 'GET', undefined, { Authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await call(`${admin}/tables`, 'POST', { number: 1, capacity: 1 }, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await request('/api/seating')).status, 400);
  for (const name of ['', ' ', 'a\nb', 'x'.repeat(121)]) {
    assert.equal((await request(`/api/seating?name=${encodeURIComponent(name)}`)).status, 400);
  }
  assert.deepEqual(await saved(await request('/api/seating?name=Nobody'), 200), { guest: null });
  for (const value of [{ number: 0, capacity: 1 }, { number: 1000, capacity: 1 }, { number: 1, capacity: 0 }, { number: 1, capacity: 101 }, { number: '1', capacity: 1 }]) {
    assert.equal((await call(`${admin}/tables`, 'POST', value)).status, 400);
  }
  const first = await saved(await call(`${admin}/tables`, 'POST', { number: 1, capacity: 2 }), 201);
  const second = await saved(await call(`${admin}/tables`, 'POST', { number: 2, capacity: 1 }), 201);
  assert.deepEqual(Object.keys(first).sort(), ['capacity', 'id', 'number']);
  assert.equal((await call(`${admin}/tables`, 'POST', { number: 1, capacity: 2 })).status, 409);
  assert.equal((await call(`${admin}/tables/${second.id}`, 'PUT', { number: 1, capacity: 1 })).status, 409);
  const guest = await saved(await call(`${admin}/assignments`, 'POST', { name: '  Jo\u0301se   Guest  ', tableId: first.id }), 201);
  assert.equal(guest.name, 'J\u00f3se Guest');
  assert.deepEqual(await saved(await request('/api/seating?name=J%C3%93SE%20%20guest'), 200), { guest: { name: 'J\u00f3se Guest', tableNumber: 1 } });
  assert.deepEqual(await saved(await request('/api/seating?name=guest'), 200), { guest: null });
  assert.equal((await call(`${admin}/assignments`, 'POST', { name: 'J\u00d3SE guest', tableId: first.id })).status, 409);
  for (const name of ['', 'x'.repeat(121), 'bad\u0085name']) {
    assert.equal((await call(`${admin}/assignments`, 'POST', { name, tableId: first.id })).status, 400);
  }
  assert.equal((await call(`${admin}/assignments`, 'POST', { name: 'Missing Table', tableId: 999999 })).status, 404);
  const other = await saved(await call(`${admin}/assignments`, 'POST', { name: 'Other Guest', tableId: first.id }), 201);
  assert.equal((await call(`${admin}/tables/${first.id}`, 'PUT', { number: 1, capacity: 1 })).status, 409);
  assert.equal((await call(`${admin}/tables/${first.id}`, 'DELETE')).status, 409);
  assert.equal((await call(`${admin}/assignments/${other.id}`, 'PUT', { name: 'J\u00f3se Guest', tableId: second.id })).status, 409);
  assert.deepEqual(await saved(await call(`${admin}/assignments/${other.id}`, 'PUT', { name: 'Other Guest', tableId: second.id }), 200), { id: other.id, name: 'Other Guest', tableId: second.id });
  assert.equal((await call(`${admin}/assignments/${guest.id}`, 'PUT', { name: 'J\u00f3se Guest', tableId: second.id })).status, 409);
  assert.deepEqual(await saved(await call(`${admin}/assignments/${other.id}`, 'PUT', { name: 'Other Updated', tableId: second.id }), 200), { id: other.id, name: 'Other Updated', tableId: second.id });
  assert.deepEqual(await saved(await call(`${admin}/tables/${first.id}`, 'PUT', { number: 7, capacity: 1 }), 200), { id: first.id, number: 7, capacity: 1 });
  assert.deepEqual(await saved(await request('/api/seating?name=j%C3%B3se%20guest'), 200), { guest: { name: 'J\u00f3se Guest', tableNumber: 7 } });
  const roster = await saved(await call(admin), 200);
  assert.equal(roster.tables.length, 2);
  assert.equal(roster.assignments.length, 2);
  assert.deepEqual(await saved(await call(`${admin}/assignments/${guest.id}`, 'DELETE'), 200), { deleted: true });
  assert.equal((await call(`${admin}/assignments/${guest.id}`, 'DELETE')).status, 404);
  const concurrent = await Promise.all(['One Guest', 'Two Guest'].map((name) =>
    call(`${admin}/assignments`, 'POST', { name, tableId: first.id })));
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
  const winner = await concurrent.find((r) => r.status === 201).json();
  assert.deepEqual(await saved(await call(`${admin}/assignments/${winner.id}`, 'DELETE'), 200), { deleted: true });
  assert.equal((await call(`${admin}/tables/${first.id}`, 'PUT', { number: 7, capacity: 2 })).status, 200);
  const duplicates = await Promise.all(['Same Name', 'same  name'].map((name) =>
    call(`${admin}/assignments`, 'POST', { name, tableId: first.id })));
  assert.deepEqual(duplicates.map((r) => r.status).sort(), [201, 409]);
  const duplicateWinner = await duplicates.find((r) => r.status === 201).json();
  assert.deepEqual(await saved(await call(`${admin}/assignments/${duplicateWinner.id}`, 'DELETE'), 200), { deleted: true });
  assert.equal((await call(`${admin}/tables/${first.id}`, 'PUT', { number: 7, capacity: 1 })).status, 200);
  const source = await saved(await call(`${admin}/tables`, 'POST', { number: 8, capacity: 2 }), 201);
  const movers = await Promise.all(['Mover One', 'Mover Two'].map(async (name) =>
    saved(await call(`${admin}/assignments`, 'POST', { name, tableId: source.id }), 201)));
  const moves = await Promise.all(movers.map(({ id, name }) =>
    call(`${admin}/assignments/${id}`, 'PUT', { name, tableId: first.id })));
  assert.deepEqual(moves.map((r) => r.status).sort(), [200, 409]);
  for (const mover of movers) {
    assert.deepEqual(await saved(await call(`${admin}/assignments/${mover.id}`, 'DELETE'), 200), { deleted: true });
  }
  assert.deepEqual(await saved(await call(`${admin}/tables/${source.id}`, 'DELETE'), 200), { deleted: true });
  assert.deepEqual(await saved(await call(`${admin}/tables/${first.id}`, 'DELETE'), 200), { deleted: true });
  assert.equal((await call(`${admin}/tables/${first.id}`, 'DELETE')).status, 404);
}
