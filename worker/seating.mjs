const controls = /[\u0000-\u001f\u007f-\u009f]/;
const encoder = new TextEncoder();

function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

function nameParts(value) {
  if (typeof value !== 'string' || value.length > 120 || controls.test(value)) {
    throw problem(400, 'Name must contain 1 to 120 characters without control characters.');
  }
  const name = value.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (!name || name.length > 120) throw problem(400, 'Name must contain 1 to 120 characters.');
  return { name, key: name.toLowerCase() };
}

function tableValues(body) {
  if (!Number.isSafeInteger(body.number) || body.number < 1 || body.number > 999 ||
      !Number.isSafeInteger(body.capacity) || body.capacity < 1 || body.capacity > 100) {
    throw problem(400, 'Table number must be 1 to 999 and capacity must be 1 to 100.');
  }
  return [body.number, body.capacity];
}

function assignmentValues(body) {
  const { name, key } = nameParts(body.name);
  if (!Number.isSafeInteger(body.tableId) || body.tableId < 1) throw problem(400, 'Invalid table ID.');
  return [name, key, body.tableId];
}

async function passwordMatches(password, supplied) {
  const [expected, actual] = await Promise.all([password, supplied].map((value) =>
    crypto.subtle.digest('SHA-256', encoder.encode(value))));
  const algorithm = { name: 'HMAC', hash: 'SHA-256' };
  const [expectedKey, actualKey] = await Promise.all([expected, actual].map((hash) =>
    crypto.subtle.importKey('raw', hash, algorithm, false, ['sign', 'verify'])));
  const message = encoder.encode('seating admin authentication');
  const signature = await crypto.subtle.sign('HMAC', actualKey, message);
  return crypto.subtle.verify('HMAC', expectedKey, signature, message);
}

export async function authorizeAdmin(request, password, rateLimit) {
  if (typeof password !== 'string' || !password) throw problem(503, 'Seating admin password is not configured.');
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer (.+)$/i.exec(header);
  if (!await passwordMatches(password, match?.[1] ?? '')) {
    if (rateLimit) await rateLimit();
    throw problem(401, 'Invalid seating admin credentials.');
  }
}

export function checkAdminOrigin(request, allowedOrigin = null) {
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== new URL(request.url).origin && origin !== allowedOrigin) {
    throw problem(403, 'Origin does not match request origin.');
  }
}

export async function seating(request, db, password, readJson, rateLimit, allowedOrigin = null) {
  const url = new URL(request.url);
  const path = url.pathname;
  const isAdmin = path.startsWith('/api/seating/admin');
  const query = (sql, ...args) => db.prepare(sql).bind(...args);
  const respond = (body, status = 200) => Response.json(body, {
    status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
  if (isAdmin) {
    await authorizeAdmin(request, password, rateLimit);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      checkAdminOrigin(request, allowedOrigin);
    }
  }
  if (path === '/api/seating' && request.method === 'GET') {
    const { key } = nameParts(url.searchParams.get('name'));
    const guest = await query(`SELECT a.name, t.number AS tableNumber FROM seating_assignments a
      JOIN seating_tables t ON t.id = a.table_id WHERE a.name_key = ?`, key).first();
    return respond({ guest: guest ?? null });
  }
  if (path === '/api/seating/admin' && request.method === 'GET') {
    const tables = await query('SELECT id, number, capacity FROM seating_tables ORDER BY number').all();
    const assignments = await query('SELECT id, name, table_id AS tableId FROM seating_assignments ORDER BY id').all();
    return respond({ tables: tables.results, assignments: assignments.results });
  }
  const match = /^\/api\/seating\/admin\/(tables|assignments)(?:\/([1-9]\d*))?$/.exec(path);
  if (!match) return respond({ error: 'Not found' }, 404);
  const [, resource, idText] = match;
  const id = idText ? Number(idText) : null;
  if (id !== null && !Number.isSafeInteger(id)) return respond({ error: 'Not found' }, 404);
  if (request.method === 'POST' && id === null && resource === 'tables') {
    const [number, capacity] = tableValues(await readJson());
    const row = await query(`INSERT INTO seating_tables (number, capacity)
      SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM seating_tables WHERE number = ?)
      RETURNING id, number, capacity`, number, capacity, number).first();
    if (!row) throw problem(409, 'Table number already exists.');
    return respond(row, 201);
  }
  if (request.method === 'PUT' && id !== null && resource === 'tables') {
    const [number, capacity] = tableValues(await readJson());
    const row = await query(`UPDATE seating_tables SET number = ?, capacity = ?
      WHERE id = ? AND NOT EXISTS (SELECT 1 FROM seating_tables WHERE number = ? AND id != ?)
      AND (SELECT count(*) FROM seating_assignments WHERE table_id = ?) <= ?
      RETURNING id, number, capacity`, number, capacity, id, number, id, id, capacity).first();
    if (!row) {
      if (!await query('SELECT id FROM seating_tables WHERE id = ?', id).first()) throw problem(404, 'Table not found.');
      throw problem(409, 'Table number exists or capacity is below the assigned count.');
    }
    return respond(row);
  }
  if (request.method === 'DELETE' && id !== null && resource === 'tables') {
    const row = await query(`DELETE FROM seating_tables WHERE id = ?
      AND NOT EXISTS (SELECT 1 FROM seating_assignments WHERE table_id = ?) RETURNING id`, id, id).first();
    if (!row) {
      if (!await query('SELECT id FROM seating_tables WHERE id = ?', id).first()) throw problem(404, 'Table not found.');
      throw problem(409, 'Table has assignments.');
    }
    return respond({ deleted: true });
  }
  if ((request.method === 'POST' && id === null || request.method === 'PUT' && id !== null) && resource === 'assignments') {
    const [name, key, tableId] = assignmentValues(await readJson());
    let row;
    if (id === null) {
      row = await query(`INSERT INTO seating_assignments (name, name_key, table_id)
        SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM seating_tables t WHERE t.id = ?
          AND (SELECT count(*) FROM seating_assignments WHERE table_id = t.id) < t.capacity)
        AND NOT EXISTS (SELECT 1 FROM seating_assignments WHERE name_key = ?)
        RETURNING id, name, table_id AS tableId`, name, key, tableId, tableId, key).first();
    } else {
      row = await query(`UPDATE seating_assignments SET name = ?, name_key = ?, table_id = ?
        WHERE id = ? AND EXISTS (SELECT 1 FROM seating_tables t WHERE t.id = ?
          AND (SELECT count(*) FROM seating_assignments WHERE table_id = t.id AND id != ?) < t.capacity)
        AND NOT EXISTS (SELECT 1 FROM seating_assignments WHERE name_key = ? AND id != ?)
        RETURNING id, name, table_id AS tableId`, name, key, tableId, id, tableId, id, key, id).first();
    }
    if (!row) {
      if (id !== null && !await query('SELECT id FROM seating_assignments WHERE id = ?', id).first()) throw problem(404, 'Assignment not found.');
      if (!await query('SELECT id FROM seating_tables WHERE id = ?', tableId).first()) throw problem(404, 'Table not found.');
      throw problem(409, 'Name already exists or table is full.');
    }
    return respond(row, id === null ? 201 : 200);
  }
  if (request.method === 'DELETE' && id !== null && resource === 'assignments') {
    const row = await query('DELETE FROM seating_assignments WHERE id = ? RETURNING id', id).first();
    if (!row) throw problem(404, 'Assignment not found.');
    return respond({ deleted: true });
  }
  return respond({ error: 'Not found' }, 404);
}
