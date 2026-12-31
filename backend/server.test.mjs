import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import fsPromises from 'node:fs/promises';
import { request } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createRsvpServer, readConfig } from './server.mjs';

const testData = fileURLToPath(new URL('./test-data/', import.meta.url));
const adminHeaders = { Authorization: 'Bearer test seating password' };

test('configuration rejects invalid values', () => {
  assert.equal(readConfig({}).port, 3001);
  assert.equal(readConfig({}).host, '127.0.0.1');
  for (const port of ['', '0', '-1', '65536', '3001.5', '12abc']) {
    assert.throws(() => readConfig({ PORT: port }), /PORT/);
  }
  for (const host of ['', 'host name', 'http://localhost']) {
    assert.throws(() => readConfig({ HOST: host }), /HOST/);
  }
  for (const path of ['', '  ', 'bad\0path']) {
    assert.throws(() => readConfig({ SQLITE_PATH: path }), /SQLITE_PATH/);
  }
  assert.equal(readConfig({ PORT: '4444', HOST: '::1' }).port, 4444);
});

test('confirmed attendees and streamed media remain persistent and validate requests', async (t) => {
  mkdirSync(testData, { recursive: true });
  const directory = mkdtempSync(join(testData, 'guests-'));
  const databasePath = join(directory, 'rsvp.sqlite');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8WQAAAAASUVORK5CYII=', 'base64');
  let app;
  let base;
  async function start() {
    app = createRsvpServer(databasePath, { maxFileBytes: png.length, seatingAdminPassword: 'test seating password' });
    await new Promise((resolve, reject) => {
      app.server.once('error', reject);
      app.server.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${app.server.address().port}`;
  }
  async function stop() {
    await new Promise((resolve, reject) => app.server.close((error) => error ? reject(error) : resolve()));
    app.closeDatabase();
  }
  await start();
  t.after(async () => {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  });
  const headers = { 'Content-Type': 'image/png', 'X-File-Name': encodeURIComponent('../../photo.png') };
  const upload = (body, overrides = {}) => fetch(`${base}/api/media`, {
    method: 'POST', headers: { ...headers, ...overrides }, body,
  });

  await t.test('attendee search, totals, and pagination include only confirmations', async () => {
    for (const [firstName, lastName, attending] of [['Guest', 'One', true], ['Guest', 'Two', false], ['100%_', 'Guest', true]]) {
      const response = await fetch(`${base}/api/rsvp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, attending }),
      });
      assert.equal(response.status, 201);
    }
    assert.equal((await fetch(`${base}/api/attendees`)).status, 401);
    assert.equal((await fetch(`${base}/api/attendees`, { headers: { Authorization: 'Bearer wrong' } })).status, 401);
    const response = await fetch(`${base}/api/attendees?limit=1`, { headers: adminHeaders });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const all = await response.json();
    assert.equal(all.total, 2);
    assert.equal(all.matchedCount, 2);
    assert.equal(all.attendees.length, 1);
    assert.equal(all.attendees[0].name, '100%_ Guest');
    assert.match(all.attendees[0].confirmedAt, /^\d{4}-/);
    const filtered = await (await fetch(`${base}/api/attendees?search=${encodeURIComponent('%_')}`, { headers: adminHeaders })).json();
    assert.equal(filtered.total, 2);
    assert.equal(filtered.matchedCount, 1);
    assert.equal(filtered.attendees[0].name, '100%_ Guest');
    const injected = await (await fetch(`${base}/api/attendees?search=${encodeURIComponent("' OR 1=1--")}`, { headers: adminHeaders })).json();
    assert.equal(injected.matchedCount, 0);
    assert.equal((await fetch(`${base}/api/attendees?attendance=declined`)).status, 401);
    const declined = await (await fetch(`${base}/api/attendees?attendance=declined`, { headers: adminHeaders })).json();
    assert.equal(declined.total, 1);
    assert.equal(declined.matchedCount, 1);
    assert.equal(declined.attendees[0].name, 'Guest Two');
    const declinedSearch = await (await fetch(`${base}/api/attendees?attendance=declined&search=One`, { headers: adminHeaders })).json();
    assert.equal(declinedSearch.total, 1);
    assert.equal(declinedSearch.matchedCount, 0);
    assert.deepEqual(declinedSearch.attendees, []);
    const declinedOffset = await (await fetch(`${base}/api/attendees?attendance=declined&offset=1`, { headers: adminHeaders })).json();
    assert.equal(declinedOffset.total, 1);
    assert.deepEqual(declinedOffset.attendees, []);
    for (const query of ['limit=0', 'limit=51', 'offset=-1', 'attendance=all', 'attendance=', 'search=' + 'x'.repeat(121)]) {
      assert.equal((await fetch(`${base}/api/attendees?${query}`, { headers: adminHeaders })).status, 400);
    }
  });

  let uploaded;
  await t.test('valid upload is listed, downloadable, and supports video byte ranges', async () => {
    const response = await upload(png);
    assert.equal(response.status, 201);
    uploaded = await response.json();
    assert.equal(uploaded.bytes, png.length);
    assert.equal(uploaded.name, '../../photo.png');
    const gallery = await (await fetch(`${base}/api/media`)).json();
    assert.equal(gallery.total, 1);
    assert.deepEqual(gallery.items, [uploaded]);
    const archive = await fetch(`${base}/api/media/archive`);
    assert.equal(archive.status, 200);
    assert.equal(archive.headers.get('content-type'), 'application/zip');
    assert.match(archive.headers.get('content-disposition'), /guest-media\.zip/);
    const archiveBytes = new Uint8Array(await archive.arrayBuffer());
    assert.equal(new DataView(archiveBytes.buffer).getUint32(0, true), 0x04034b50);
    const filenameLength = new DataView(archiveBytes.buffer).getUint16(26, true);
    const extraLength = new DataView(archiveBytes.buffer).getUint16(28, true);
    assert.equal(new TextDecoder().decode(archiveBytes.slice(30, 30 + filenameLength)), '0001-photo.png');
    const dataStart = 30 + filenameLength + extraLength;
    assert.deepEqual(Buffer.from(archiveBytes.slice(dataStart, dataStart + png.length)), png);
    const download = await fetch(`${base}${uploaded.url}`);
    assert.equal(download.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), png);
    for (const [range, start, end] of [['bytes=4-9', 4, 9], ['bytes=-4', png.length - 4, png.length - 1]]) {
      const partial = await fetch(`${base}${uploaded.url}`, { headers: { Range: range } });
      assert.equal(partial.status, 206);
      assert.equal(partial.headers.get('content-range'), `bytes ${start}-${end}/${png.length}`);
      assert.deepEqual(Buffer.from(await partial.arrayBuffer()), png.subarray(start, end + 1));
    }
    for (const range of ['bytes=9999-', 'bytes=5-3', 'bytes=-0', 'bytes=0-1,4-5']) {
      assert.equal((await fetch(`${base}${uploaded.url}`, { headers: { Range: range } })).status, 416);
    }
    assert.equal((await fetch(`${base}${uploaded.url}`, { method: 'HEAD' })).headers.get('content-length'), String(png.length));
    assert.equal((await fetch(`${base}/api/media/missing`)).status, 404);
    assert.equal(readdirSync(join(directory, 'uploads')).length, 1);
  });

  await t.test('invalid media does not leave files or records', async () => {
    const cases = [
      [png, { 'Content-Type': 'text/html' }, 415],
      [png, { 'X-File-Name': '%ZZ' }, 400],
      [Buffer.alloc(0), {}, 400],
      [Buffer.from('<script>not an image</script>'), {}, 415],
      [Buffer.concat([png, Buffer.from([0])]), {}, 413],
    ];
    for (const [body, overrides, status] of cases) {
      const response = await upload(body, overrides);
      assert.equal(response.status, status);
      assert.equal(typeof (await response.json()).error, 'string');
    }
    const status = await new Promise((resolve, reject) => {
      const req = request(`${base}/api/media`, { method: 'POST', headers }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
      req.write(png);
      req.end(Buffer.from([0]));
    });
    assert.equal(status, 413, 'Chunked requests must enforce the streamed byte limit');
    assert.equal((await (await fetch(`${base}/api/media`)).json()).total, 1);
    assert.equal(readdirSync(join(directory, 'uploads')).length, 1);
  });

  await t.test('a full disk returns an explicit error without saving media', async (t) => {
    t.mock.method(fsPromises, 'statfs', async () => ({ bavail: 0n, bsize: 4096n }));
    syncBuiltinESMExports();
    try {
      const response = await upload(png);
      assert.equal(response.status, 507);
      assert.match((await response.json()).error, /storage is full/);
      assert.equal(readdirSync(join(directory, 'uploads')).length, 1);
    } finally {
      fsPromises.statfs.mock.restore();
      syncBuiltinESMExports();
    }
  });

  await t.test('an interrupted upload removes its temporary file and does not create a gallery record', async () => {
    const req = request(`${base}/api/media`, { method: 'POST', headers });
    const interrupted = new Promise((resolve) => req.once('error', resolve));
    req.write(png.subarray(0, 32));
    async function waitForFiles(expected) {
      for (let attempt = 0; attempt < 100; attempt++) {
        if (readdirSync(join(directory, 'uploads')).length === expected) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      assert.fail(`Expected ${expected} files in upload storage`);
    }
    await waitForFiles(2);
    req.destroy();
    assert.equal((await interrupted).code, 'ECONNRESET');
    await waitForFiles(1);
    assert.equal((await (await fetch(`${base}/api/media`)).json()).total, 1);
  });

  await t.test('files and confirmations remain available after restarting the server', async () => {
    await stop();
    await start();
    assert.equal((await (await fetch(`${base}/api/attendees`, { headers: adminHeaders })).json()).total, 2);
    assert.equal((await (await fetch(`${base}/api/media`)).json()).total, 1);
    assert.deepEqual(Buffer.from(await (await fetch(`${base}${uploaded.url}`)).arrayBuffer()), png);
  });

  await t.test('removing media deletes both its file and gallery entry', async () => {
    const response = await fetch(`${base}${uploaded.url}`, { method: 'DELETE' });
    assert.deepEqual(await response.json(), { deleted: true, id: uploaded.id });
    assert.equal((await fetch(`${base}${uploaded.url}`)).status, 404);
    assert.equal((await fetch(`${base}${uploaded.url}`, { method: 'DELETE' })).status, 404);
    assert.equal((await (await fetch(`${base}/api/media`)).json()).total, 0);
    assert.equal(readdirSync(join(directory, 'uploads')).length, 0);
  });

  await t.test('deleting RSVPs requires authorization and removes confirmed and declined responses', async () => {
    for (const attending of [true, false]) {
      const body = { firstName: attending ? 'DeleteConfirmed' : 'DeleteDeclined', lastName: 'Guest', attending };
      const create = () => fetch(`${base}/api/rsvp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const created = await (await create()).json();
      const path = `${base}/api/attendees/${created.id}`;
      assert.equal((await fetch(path, { method: 'DELETE' })).status, 401);
      assert.equal((await fetch(path, { method: 'DELETE', headers: { ...adminHeaders, Origin: 'https://other.example' } })).status, 403);
      const response = await fetch(path, { method: 'DELETE', headers: adminHeaders });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { deleted: true, id: created.id });
      assert.equal((await fetch(path, { method: 'DELETE', headers: adminHeaders })).status, 404);
      assert.equal((await create()).status, 201);
    }
    assert.equal((await fetch(`${base}/api/attendees/99999999999999999999`, { method: 'DELETE', headers: adminHeaders })).status, 404);
  });
});

test('the production upload limit rejects a declared file larger than exactly 1 GB', async (t) => {
  mkdirSync(testData, { recursive: true });
  const directory = mkdtempSync(join(testData, 'upload-limit-'));
  const app = createRsvpServer(join(directory, 'rsvp.sqlite'));
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.closeDatabase();
    rmSync(directory, { recursive: true, force: true });
  });
  const status = await new Promise((resolve, reject) => {
    const req = request(`http://127.0.0.1:${app.server.address().port}/api/media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png', 'X-File-Name': 'large.png',
        'Content-Length': String(1024 ** 3 + 1),
        Connection: 'close',
      },
    }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(status, 413);
  assert.deepEqual(readdirSync(join(directory, 'uploads')), []);
});

test('RSVP API persists valid requests and rejects invalid requests', async (t) => {
  mkdirSync(testData, { recursive: true });
  const directory = mkdtempSync(join(testData, 'rsvp-'));
  const databasePath = join(directory, 'rsvp.sqlite');
  const app = createRsvpServer(databasePath);
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  let closed = false;
  t.after(async () => {
    if (!closed) {
      await new Promise((resolve, reject) => app.server.close((error) => error ? reject(error) : resolve()));
      app.closeDatabase();
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = (body, contentType = 'application/json') => fetch(`${base}/api/rsvp`, {
    method: 'POST',
    headers: contentType ? { 'Content-Type': contentType } : {},
    body,
  });

  await t.test('route behavior', async () => {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });
    for (const [path, method] of [['/api/rsvp', 'GET'], ['/api/health', 'POST'], ['/unknown', 'GET']]) {
      const response = await fetch(`${base}${path}`, { method });
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { error: 'Not found' });
    }
  });

  await t.test('valid responses', async () => {
    for (const [firstName, lastName, attending] of [['  Jenny  ', '  Smith ', true], ['Kien', 'Jones', false], ['a'.repeat(118), 'b', true]]) {
      const response = await post(JSON.stringify({ firstName, lastName, attending }), 'application/json; charset=utf-8');
      assert.equal(response.status, 201);
      const result = await response.json();
      assert.equal(typeof result.id, 'number');
      assert.ok(Number.isInteger(result.id) && result.id > 0);
      assert.equal(result.firstName, firstName.trim());
      assert.equal(result.lastName, lastName.trim());
      assert.equal(result.name, `${firstName.trim()} ${lastName.trim()}`);
      assert.equal(result.attending, attending);
    }
  });

  await t.test('rejects duplicate names regardless of case, spacing, or attendance', async () => {
    for (const [firstName, lastName, attending] of [
      [' jEnNy ', '  SMITH ', false],
      [' KIEN ', ' jones ', true],
    ]) {
      const response = await post(JSON.stringify({ firstName, lastName, attending }));
      assert.equal(response.status, 409);
      assert.match((await response.json()).error, /already exists/);
    }
  });

  await t.test('invalid inputs', async () => {
    const cases = [
      ['{', 'application/json', 400],
      ['null', 'application/json', 400],
      [JSON.stringify({ name: 'Jenny Smith', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: '', lastName: 'Smith', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 'Jenny', lastName: '  ', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 'Jenny', attending: true }), 'application/json', 400],
      [JSON.stringify({ lastName: 'Smith', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 'a'.repeat(119), lastName: 'b', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 'Jen\nny', lastName: 'Smith', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 'Jenny', lastName: '\u0085Smith', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 7, lastName: 'Smith', attending: true }), 'application/json', 400],
      [JSON.stringify({ firstName: 'Jenny', lastName: 'Smith', attending: 'true' }), 'application/json', 400],
      [JSON.stringify({ firstName: 'Jenny', lastName: 'Smith' }), 'application/json', 400],
      ['{}', 'text/plain', 415],
      ['{}', '', 415],
      [' '.repeat(8193), 'application/json', 413],
    ];
    for (const [body, type, status] of cases) {
      const response = await post(body, type);
      assert.equal(response.status, status, `Unexpected status for ${body.slice(0, 30)}`);
      assert.equal(typeof (await response.json()).error, 'string');
    }
  });

  await new Promise((resolve, reject) => app.server.close((error) => error ? reject(error) : resolve()));
  app.closeDatabase();
  closed = true;
  const reopened = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const rows = reopened.prepare('SELECT name, first_name, last_name, attending, created_at FROM rsvps ORDER BY id').all();
    assert.equal(rows.length, 3);
    assert.deepEqual(rows.map(({ name, first_name, last_name, attending }) => ({ name, first_name, last_name, attending })), [
      { name: 'Jenny Smith', first_name: 'Jenny', last_name: 'Smith', attending: 1 },
      { name: 'Kien Jones', first_name: 'Kien', last_name: 'Jones', attending: 0 },
      { name: `${'a'.repeat(118)} b`, first_name: 'a'.repeat(118), last_name: 'b', attending: 1 },
    ]);
    for (const row of rows) assert.match(row.created_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  } finally {
    reopened.close();
  }
});

test('upgrading an existing RSVP database preserves names without guessing their parts', async (t) => {
  mkdirSync(testData, { recursive: true });
  const directory = mkdtempSync(join(testData, 'legacy-names-'));
  const databasePath = join(directory, 'rsvp.sqlite');
  const legacy = new DatabaseSync(databasePath);
  legacy.exec(`
    CREATE TABLE rsvps (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      attending INTEGER NOT NULL CHECK (attending IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    INSERT INTO rsvps (name, attending) VALUES ('Legacy Guest', 1), ('LEGACY  GUEST', 0);
  `);
  legacy.close();
  const app = createRsvpServer(databasePath, { seatingAdminPassword: 'test seating password' });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.closeDatabase();
    rmSync(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const attendees = await (await fetch(`${base}/api/attendees`, { headers: adminHeaders })).json();
  assert.equal(attendees.total, 1);
  assert.equal(attendees.attendees[0].name, 'Legacy Guest');
  const duplicate = await fetch(`${base}/api/rsvp`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName: 'legacy', lastName: '  Guest  ', attending: true }),
  });
  assert.equal(duplicate.status, 409);
  const inspect = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const row = inspect.prepare('SELECT name, first_name, last_name FROM rsvps WHERE id = 1').get();
    assert.deepEqual({ ...row }, { name: 'Legacy Guest', first_name: null, last_name: null });
    assert.equal(inspect.prepare('SELECT count(*) AS total FROM rsvps').get().total, 2);
  } finally {
    inspect.close();
  }
});

test('duplicate checks are atomic across servers and preserve distinct name parts', async (t) => {
  mkdirSync(testData, { recursive: true });
  const directory = mkdtempSync(join(testData, 'unique-names-'));
  const databasePath = join(directory, 'rsvp.sqlite');
  const apps = [createRsvpServer(databasePath), createRsvpServer(databasePath)];
  for (const app of apps) await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    for (const app of apps) {
      await new Promise((resolve) => app.server.close(resolve));
      app.closeDatabase();
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const post = (index, firstName, lastName, attending) => fetch(`http://127.0.0.1:${apps[index].server.address().port}/api/rsvp`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName, lastName, attending }),
  });
  const concurrent = await Promise.all([
    post(0, 'Marie  Louise', 'García', true),
    post(1, 'marie louise', 'GARCI\u0301A', false),
  ]);
  assert.deepEqual(concurrent.map((response) => response.status).sort(), [201, 409]);
  const distinct = await post(1, 'Marie', 'Louise García', true);
  assert.equal(distinct.status, 201);
  const db = new DatabaseSync(databasePath, { readOnly: true });
  try {
    assert.equal(db.prepare('SELECT count(*) AS total FROM rsvps').get().total, 2);
  } finally {
    db.close();
  }
});
