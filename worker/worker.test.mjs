import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import handler from './index.mjs';
import { checkSeating } from './seating-checks.mjs';

let worker;
const endpoint = 'http://localhost';

before(async () => {
  const options = convertV4MiniflareOptions({
    modules: true,
    scriptPath: 'worker/index.mjs',
    compatibilityDate: '2026-12-01',
    bindings: { SEATING_ADMIN_PASSWORD: 'test seating password' },
    d1Databases: ['DB'],
    r2Buckets: ['MEDIA'],
    ratelimits: {
      MEDIA_RATE: { namespace_id: '723980001', simple: { limit: 30, period: 60 } },
      PART_RATE: { namespace_id: '723980002', simple: { limit: 1200, period: 60 } },
    },
  });
  options.workers[0].config.manifest.modules['worker/seating.mjs'] = {
    type: 'esm', contents: await readFile(new URL('./seating.mjs', import.meta.url), 'utf8'),
  };
  options.workers[0].config.manifest.modules['worker/media-archive.mjs'] = {
    type: 'esm', contents: await readFile(new URL('./media-archive.mjs', import.meta.url), 'utf8'),
  };
  worker = new Miniflare(options);
  const db = await worker.getD1Database('DB');
  for (const migration of ['0001_initial.sql', '0002_seating.sql']) {
    const sql = await readFile(new URL(`./migrations/${migration}`, import.meta.url), 'utf8');
    await db.batch(sql.split(';').map((statement) => statement.trim()).filter(Boolean).map((statement) => db.prepare(statement)));
  }
});

after(async () => {
  if (worker) await worker.dispose();
});

async function request(path, options) {
  return worker.dispatchFetch(`${endpoint}${path}`, options);
}

function post(value) {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}

test('seating admin configuration, CRUD, exact lookup and capacity', async () => {
  const missing = await handler.fetch(new Request('https://example.test/api/seating/admin'), {});
  assert.equal(missing.status, 503);
  assert.match((await missing.json()).error, /not configured/);
  const limited = await handler.fetch(new Request('https://example.test/api/seating/admin'), {
    SEATING_ADMIN_PASSWORD: 'secret', MEDIA_RATE: { limit: async () => ({ success: false }) },
  });
  assert.equal(limited.status, 429);
  const crossOrigin = await handler.fetch(new Request('https://example.test/api/seating/admin/unknown', {
    method: 'POST', headers: { Authorization: 'Bearer secret', Origin: 'http://127.0.0.1:5173' },
  }), { SEATING_ADMIN_PASSWORD: 'secret', SEATING_ALLOWED_ORIGIN: 'http://127.0.0.1:5173' });
  assert.equal(crossOrigin.status, 403);
  await checkSeating(request, 'test seating password');
});

test('RSVPs reject duplicate normalized names and list confirmed attendees', async () => {
  const first = await request('/api/rsvp', post({ firstName: '  Jo\u0301se ', lastName: '  Guest  ', attending: true }));
  assert.equal(first.status, 201);
  const saved = await first.json();
  assert.equal(saved.name, 'Jo\u0301se Guest');
  const duplicate = await request('/api/rsvp', post({ firstName: 'J\u00d3SE', lastName: 'guest', attending: false }));
  assert.equal(duplicate.status, 409);
  const missing = await request('/api/rsvp', post({ firstName: '', lastName: 'Guest', attending: true }));
  assert.equal(missing.status, 400);
  assert.equal((await request('/api/attendees')).status, 401);
  assert.equal((await request('/api/attendees', { headers: { Authorization: 'Bearer wrong' } })).status, 401);
  const missingPassword = await handler.fetch(new Request('https://example.test/api/attendees'), {});
  assert.equal(missingPassword.status, 503);
  const limited = await handler.fetch(new Request('https://example.test/api/attendees'), {
    SEATING_ADMIN_PASSWORD: 'secret', MEDIA_RATE: { limit: async () => ({ success: false }) },
  });
  assert.equal(limited.status, 429);
  const response = await request('/api/attendees?search=Guest', { headers: { Authorization: 'Bearer test seating password' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const list = await response.json();
  assert.equal(list.total, 1);
  assert.equal(list.matchedCount, 1);
  assert.equal(list.attendees[0].name, saved.name);
  assert.equal((await request('/api/rsvp', post({ firstName: 'Declined', lastName: 'Guest', attending: false }))).status, 201);
  assert.equal((await request('/api/attendees?attendance=declined')).status, 401);
  const headers = { Authorization: 'Bearer test seating password' };
  const declinedResponse = await request('/api/attendees?attendance=declined&search=Guest', { headers });
  assert.equal(declinedResponse.status, 200);
  assert.equal(declinedResponse.headers.get('cache-control'), 'no-store');
  const declined = await declinedResponse.json();
  assert.equal(declined.total, 1);
  assert.equal(declined.matchedCount, 1);
  assert.equal(declined.attendees[0].name, 'Declined Guest');
  const noMatch = await (await request('/api/attendees?attendance=declined&search=absent', { headers })).json();
  assert.equal(noMatch.total, 1);
  assert.equal(noMatch.matchedCount, 0);
  assert.deepEqual(noMatch.attendees, []);
  const offset = await (await request('/api/attendees?attendance=declined&offset=1', { headers })).json();
  assert.deepEqual(offset.attendees, []);
  assert.equal((await request('/api/attendees?attendance=all', { headers })).status, 400);
  assert.equal((await request('/api/attendees?attendance=', { headers })).status, 400);
  assert.equal((await (await request('/api/attendees', { headers })).json()).total, 1);
  const simultaneous = await Promise.all([
    request('/api/rsvp', post({ firstName: 'Concurrent', lastName: 'Guest', attending: true })),
    request('/api/rsvp', post({ firstName: 'concurrent', lastName: 'guest', attending: false })),
  ]);
  assert.deepEqual(simultaneous.map((response) => response.status).sort(), [201, 409]);
});

test('deleting RSVPs requires authorization and removes confirmed and declined responses', async () => {
  const headers = { Authorization: 'Bearer test seating password' };
  for (const attending of [true, false]) {
    const body = { firstName: attending ? 'DeleteConfirmed' : 'DeleteDeclined', lastName: 'Guest', attending };
    const created = await (await request('/api/rsvp', post(body))).json();
    const path = `/api/attendees/${created.id}`;
    assert.equal((await request(path, { method: 'DELETE' })).status, 401);
    assert.equal((await request(path, { method: 'DELETE', headers: { ...headers, Origin: 'https://other.example' } })).status, 403);
    const response = await request(path, { method: 'DELETE', headers });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { deleted: true, id: created.id });
    assert.equal((await request(path, { method: 'DELETE', headers })).status, 404);
    assert.equal((await request('/api/rsvp', post(body))).status, 201);
  }
  assert.equal((await request('/api/attendees/99999999999999999999', { method: 'DELETE', headers })).status, 404);
});

test('multipart uploads validate, persist and serve ranges', async () => {
  const oversized = await request('/api/uploads', post({ name: 'large.gif', mime: 'image/gif', bytes: 1024 ** 3 + 1, consent: true }));
  assert.equal(oversized.status, 400);
  const data = new Uint8Array(8 * 1024 ** 2 + 10);
  data.set(new TextEncoder().encode('GIF89a'));
  data[data.length - 1] = 123;
  const started = await request('/api/uploads', post({ name: 'file.gif', mime: 'image/gif', bytes: data.length }));
  assert.equal(started.status, 201);
  const { id, partBytes } = await started.json();
  const invalid = await request(`/api/uploads/${id}/parts/2`, { method: 'PUT', body: data.slice(partBytes) });
  assert.equal(invalid.status, 400);
  const incomplete = await request(`/api/uploads/${id}/complete`, { method: 'POST' });
  assert.equal(incomplete.status, 400);
  const part1 = await request(`/api/uploads/${id}/parts/1`, { method: 'PUT', body: data.slice(0, partBytes) });
  assert.equal(part1.status, 200);
  const part2 = await request(`/api/uploads/${id}/parts/2`, { method: 'PUT', body: data.slice(partBytes) });
  assert.equal(part2.status, 200);
  const completed = await request(`/api/uploads/${id}/complete`, { method: 'POST' });
  assert.equal(completed.status, 201);
  const item = await completed.json();
  assert.equal(item.bytes, data.length);
  const archive = await request('/api/media/archive');
  assert.equal(archive.status, 200);
  assert.equal(archive.headers.get('content-type'), 'application/zip');
  assert.match(archive.headers.get('content-disposition'), /guest-media\.zip/);
  const archiveBytes = new Uint8Array(await archive.arrayBuffer());
  assert.equal(new DataView(archiveBytes.buffer).getUint32(0, true), 0x04034b50);
  const archiveNameLength = new DataView(archiveBytes.buffer).getUint16(26, true);
  const archiveExtraLength = new DataView(archiveBytes.buffer).getUint16(28, true);
  assert.equal(new TextDecoder().decode(archiveBytes.slice(30, 30 + archiveNameLength)), `0001-${item.name}`);
  const archiveDataStart = 30 + archiveNameLength + archiveExtraLength;
  assert.deepEqual(archiveBytes.slice(archiveDataStart, archiveDataStart + data.length), data);
  assert.equal(new DataView(archiveBytes.buffer).getUint32(archiveBytes.length - 22, true), 0x06054b50);
  const gallery = await (await request('/api/media')).json();
  assert.equal(gallery.total, 1);
  assert.equal(gallery.items[0].id, id);
  const range = await request(item.url, { headers: { Range: 'bytes=0-5' } });
  assert.equal(range.status, 206);
  assert.equal(range.headers.get('content-range'), `bytes 0-5/${data.length}`);
  assert.equal(await range.text(), 'GIF89a');
  const suffix = await request(item.url, { headers: { Range: 'bytes=-1' } });
  assert.equal(new Uint8Array(await suffix.arrayBuffer())[0], 123);
  assert.equal((await request(item.url, { headers: { Range: `bytes=${data.length}-` } })).status, 416);
  const head = await request(item.url, { method: 'HEAD' });
  assert.equal(head.headers.get('content-length'), String(data.length));
});

test('invalid file signatures are not published and uploads can be cancelled', async () => {
  const started = await request('/api/uploads', post({ name: 'invalid.png', mime: 'image/png', bytes: 8, consent: true }));
  const { id } = await started.json();
  const part = await request(`/api/uploads/${id}/parts/1`, { method: 'PUT', body: 'not png!' });
  assert.equal(part.status, 415);
  assert.equal((await request(`/api/uploads/${id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await request(`/api/uploads/${id}/complete`, { method: 'POST' })).status, 409);
  assert.equal((await (await request('/api/media')).json()).total, 1);
});

test('accepts the 1 GiB limit and stores a small single-part file', async () => {
  const maximum = await request('/api/uploads', post({ name: 'large.mp4', mime: 'video/mp4', bytes: 1024 ** 3, consent: true }));
  assert.equal(maximum.status, 201);
  const large = await maximum.json();
  assert.equal((await request(`/api/uploads/${large.id}`, { method: 'DELETE' })).status, 200);

  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const started = await request('/api/uploads', post({ name: 'small.png', mime: 'image/png', bytes: png.length, consent: true }));
  const { id } = await started.json();
  assert.equal((await request(`/api/uploads/${id}/parts/1`, { method: 'PUT', body: png })).status, 200);
  assert.equal((await request(`/api/uploads/${id}/complete`, { method: 'POST' })).status, 201);
  const response = await request(`/api/media/${id}`);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), png);
  const removed = await request(`/api/media/${id}`, { method: 'DELETE' });
  assert.deepEqual(await removed.json(), { deleted: true, id });
  assert.equal((await request(`/api/media/${id}`)).status, 404);
  assert.equal((await request(`/api/media/${id}`, { method: 'DELETE' })).status, 404);
});

test('reserves the 20 GiB quota atomically for concurrent uploads', async () => {
  const db = await worker.getD1Database('DB');
  const used = await db.prepare('SELECT COALESCE(SUM(bytes), 0) AS total FROM media').first();
  const id = '00000000-0000-4000-8000-000000000099';
  await db.prepare('INSERT INTO uploads (id, upload_id, name, mime, bytes, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, 'test-reservation', 'reserved.mp4', 'video/mp4', 19 * 1024 ** 3 - used.total, Date.now() + 60_000).run();
  const results = await Promise.all([
    request('/api/uploads', post({ name: 'one.mp4', mime: 'video/mp4', bytes: 1024 ** 3, consent: true })),
    request('/api/uploads', post({ name: 'two.mp4', mime: 'video/mp4', bytes: 1024 ** 3, consent: true })),
  ]);
  assert.deepEqual(results.map((response) => response.status).sort(), [201, 507]);
  const accepted = await results.find((response) => response.status === 201).json();
  assert.equal((await request(`/api/uploads/${accepted.id}`, { method: 'DELETE' })).status, 200);
  await db.prepare('DELETE FROM uploads WHERE id = ?').bind(id).run();
});

test('cleans expired reservations without losing track of completed objects', async () => {
  const db = await worker.getD1Database('DB');
  const bucket = await worker.getR2Bucket('MEDIA');
  const orphan = '00000000-0000-4000-8000-000000000091';
  const expired = '00000000-0000-4000-8000-000000000092';
  const old = Date.now() - 8 * 24 * 60 * 60 * 1000;
  for (const id of [orphan, expired]) {
    await db.prepare('INSERT INTO uploads (id, upload_id, name, mime, bytes, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, 'expired', 'test.gif', 'image/gif', 8, old).run();
  }
  await bucket.put(orphan, 'GIF89a00');
  const response = await request('/api/uploads', post({ name: 'new.gif', mime: 'image/gif', bytes: 8, consent: true }));
  assert.equal(response.status, 201);
  const { id } = await response.json();
  assert.equal(await db.prepare('SELECT id FROM uploads WHERE id = ?').bind(expired).first(), null);
  const retained = await db.prepare('SELECT expires_at FROM uploads WHERE id = ?').bind(orphan).first();
  assert.ok(retained.expires_at > old);
  assert.equal((await request(`/api/uploads/${id}`, { method: 'DELETE' })).status, 200);
  await bucket.delete(orphan);
  await db.prepare('DELETE FROM uploads WHERE id = ?').bind(orphan).run();
});

test('rejects rate-limited upload and removal requests', async () => {
  const deny = { limit: async () => ({ success: false }) };
  for (const [path, method] of [
    ['/api/uploads', 'POST'],
    ['/api/uploads/00000000-0000-4000-8000-000000000001/parts/1', 'PUT'],
    ['/api/media/00000000-0000-4000-8000-000000000001', 'DELETE'],
  ]) {
    const response = await handler.fetch(new Request(`https://example.test${path}`, { method }), { MEDIA_RATE: deny, PART_RATE: deny });
    assert.equal(response.status, 429);
  }
});

test('uploads a complete 1 GiB file', { skip: process.env.TEST_LARGE_UPLOAD !== '1' }, async () => {
  const size = 1024 ** 3;
  const started = await request('/api/uploads', post({ name: 'large.gif', mime: 'image/gif', bytes: size, consent: true }));
  assert.equal(started.status, 201);
  const { id, partBytes } = await started.json();
  const data = new Uint8Array(partBytes);
  const totalParts = size / partBytes;
  for (let part = 1; part <= totalParts; part++) {
    data.fill(part);
    if (part === 1) data.set(new TextEncoder().encode('GIF89a'));
    const response = await request(`/api/uploads/${id}/parts/${part}`, { method: 'PUT', body: data });
    assert.equal(response.status, 200, `part ${part}`);
  }
  const completed = await request(`/api/uploads/${id}/complete`, { method: 'POST' });
  assert.equal(completed.status, 201);
  assert.equal((await completed.json()).bytes, size);
  for (const part of [1, 2, totalParts]) {
    const offset = (part - 1) * partBytes + 6;
    const range = await request(`/api/media/${id}`, { headers: { Range: `bytes=${offset}-${offset}` } });
    assert.equal(range.status, 206);
    assert.equal(new Uint8Array(await range.arrayBuffer())[0], part);
  }
  assert.equal((await request(`/api/media/${id}`, { method: 'DELETE' })).status, 200);
});
