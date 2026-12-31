import { authorizeAdmin, checkAdminOrigin, seating } from './seating.mjs';
import { createMediaArchive } from './media-archive.mjs';

const MAX_FILE_BYTES = 1024 ** 3;
const MAX_STORAGE_BYTES = 20 * 1024 ** 3;
const PART_BYTES = 8 * 1024 ** 2;
const SESSION_MS = 60 * 60 * 1000;
const MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']);
const CONTROLS = /[\u0000-\u001f\u007f-\u009f]/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

async function bytes(request, limit) {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) {
    throw problem(413, 'Request body too large.');
  }
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw problem(413, 'Request body too large.');
    }
    chunks.push(value);
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

async function readJson(request) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers.get('content-type') ?? '')) {
    throw problem(415, 'Content-Type must be application/json.');
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(await bytes(request, 8192)));
  } catch (error) {
    if (error instanceof SyntaxError) throw problem(400, 'Invalid JSON.');
    throw error;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw problem(400, 'Invalid request.');
  return body;
}

function page(url, fallback) {
  const limit = url.searchParams.get('limit') ?? String(fallback);
  const offset = url.searchParams.get('offset') ?? '0';
  if (!/^\d+$/.test(limit) || !/^\d+$/.test(offset) || !Number.isSafeInteger(Number(limit)) ||
      Number(limit) < 1 || Number(limit) > 50 || !Number.isSafeInteger(Number(offset))) {
    throw problem(400, 'Invalid pagination');
  }
  return [Number(limit), Number(offset)];
}

function normalize(value) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

function matchesType(data, mime) {
  const starts = (...values) => values.every((value, index) => data[index] === value);
  const text = (start, end) => new TextDecoder().decode(data.subarray(start, end));
  if (mime === 'image/jpeg') return starts(0xff, 0xd8, 0xff);
  if (mime === 'image/png') return starts(137, 80, 78, 71, 13, 10, 26, 10);
  if (mime === 'image/gif') return /^GIF8[79]a$/.test(text(0, 6));
  if (mime === 'image/webp') return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP';
  if (mime === 'video/mp4') return text(4, 8) === 'ftyp';
  if (mime === 'video/webm') return starts(0x1a, 0x45, 0xdf, 0xa3);
  return false;
}

async function createRsvp(request, env) {
  const body = await readJson(request);
  if (typeof body.firstName !== 'string' || typeof body.lastName !== 'string' ||
      !body.firstName.trim() || !body.lastName.trim() ||
      `${body.firstName.trim()} ${body.lastName.trim()}`.length > 120 ||
      CONTROLS.test(body.firstName + body.lastName) || typeof body.attending !== 'boolean') {
    throw problem(400, 'Invalid first name, last name, or attending value');
  }
  const firstName = body.firstName.trim();
  const lastName = body.lastName.trim();
  const name = `${firstName} ${lastName}`;
  const result = await env.DB.prepare(
    'INSERT INTO rsvps (name, first_name, last_name, first_key, last_key, attending) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(first_key, last_key) DO NOTHING',
  ).bind(name, firstName, lastName, normalize(firstName), normalize(lastName), Number(body.attending)).run();
  if (!result.meta.changes) {
    throw problem(409, 'An RSVP for this name already exists. Please contact the couple if you need to make changes.');
  }
  return json({ id: result.meta.last_row_id, name, firstName, lastName, attending: body.attending }, 201);
}

async function listAttendees(url, env) {
  const [limit, offset] = page(url, 20);
  const attendance = url.searchParams.get('attendance') ?? 'confirmed';
  if (!['confirmed', 'declined'].includes(attendance)) throw problem(400, 'Invalid attendance filter.');
  const attending = attendance === 'confirmed' ? 1 : 0;
  const search = url.searchParams.get('search') ?? '';
  if (search.length > 120 || CONTROLS.test(search)) {
    throw problem(400, 'Search must contain at most 120 characters without control characters.');
  }
  const pattern = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
  const [all, matched, attendees] = await env.DB.batch([
    env.DB.prepare('SELECT count(*) AS total FROM rsvps WHERE attending = ?').bind(attending),
    env.DB.prepare("SELECT count(*) AS total FROM rsvps WHERE attending = ? AND name LIKE ? ESCAPE '\\'").bind(attending, pattern),
    env.DB.prepare("SELECT id, name, created_at AS confirmedAt FROM rsvps WHERE attending = ? AND name LIKE ? ESCAPE '\\' ORDER BY id DESC LIMIT ? OFFSET ?").bind(attending, pattern, limit, offset),
  ]);
  return json({ attendees: attendees.results, total: all.results[0].total, matchedCount: matched.results[0].total });
}

async function listMedia(url, env) {
  const [limit, offset] = page(url, 6);
  const [count, media] = await env.DB.batch([
    env.DB.prepare('SELECT count(*) AS total FROM media'),
    env.DB.prepare('SELECT id, name, mime, bytes, created_at AS uploadedAt FROM media ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?').bind(limit, offset),
  ]);
  return json({ items: media.results.map((item) => ({ ...item, url: `/api/media/${item.id}` })), total: count.results[0].total });
}

async function getMedia(request, env, id) {
  if (!UUID.test(id)) throw problem(404, 'Uploaded file not found.');
  const record = await env.DB.prepare('SELECT * FROM media WHERE id = ?').bind(id).first();
  if (!record) throw problem(404, 'Uploaded file not found.');
  const headers = new Headers({
    'Content-Type': record.mime,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(record.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
  });
  let start = 0;
  let end = record.bytes - 1;
  const range = request.headers.get('range');
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${record.bytes}` } });
    const suffix = Number(match[2]);
    start = match[1] ? Number(match[1]) : Math.max(0, record.bytes - suffix);
    end = match[1] && match[2] ? Math.min(Number(match[2]), end) : end;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end ||
        start >= record.bytes || (!match[1] && (!Number.isSafeInteger(suffix) || suffix === 0))) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${record.bytes}` } });
    }
    headers.set('Content-Range', `bytes ${start}-${end}/${record.bytes}`);
  }
  headers.set('Content-Length', String(end - start + 1));
  const object = request.method === 'HEAD'
    ? await env.MEDIA.head(id)
    : await env.MEDIA.get(id, range ? { range: { offset: start, length: end - start + 1 } } : undefined);
  if (!object) throw problem(404, 'The uploaded file is no longer available.');
  return new Response(request.method === 'HEAD' ? null : object.body, { status: range ? 206 : 200, headers });
}

async function startUpload(request, env) {
  const body = await readJson(request);
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 255 || CONTROLS.test(body.name)) {
    throw problem(400, 'File names must contain 1 to 255 characters without control characters.');
  }
  if (!MEDIA_TYPES.has(body.mime)) throw problem(415, 'Use JPEG, PNG, WebP, GIF, MP4, or WebM files.');
  if (!Number.isSafeInteger(body.bytes) || body.bytes < 1 || body.bytes > MAX_FILE_BYTES) {
    throw problem(400, 'Each file must be nonempty and 1 GB or smaller.');
  }
  const stale = await env.DB.prepare('SELECT id FROM uploads WHERE expires_at < ? ORDER BY expires_at LIMIT 100')
    .bind(Date.now() - 7 * 24 * 60 * 60 * 1000).all();
  for (const { id } of stale.results) {
    if (await env.MEDIA.head(id)) {
      console.error('Completed object has an unresolved upload reservation', id);
      await env.DB.prepare('UPDATE uploads SET expires_at = ? WHERE id = ?')
        .bind(Date.now() - 6 * 24 * 60 * 60 * 1000, id).run();
    } else {
      await env.DB.prepare('DELETE FROM uploads WHERE id = ?').bind(id).run();
    }
  }
  const id = crypto.randomUUID();
  const upload = await env.MEDIA.createMultipartUpload(id, { httpMetadata: { contentType: body.mime } });
  try {
    const result = await env.DB.prepare(`INSERT INTO uploads (id, upload_id, name, mime, bytes, expires_at)
      SELECT ?, ?, ?, ?, ?, ?
      WHERE (SELECT COALESCE(SUM(bytes), 0) FROM media) +
            (SELECT COALESCE(SUM(bytes), 0) FROM uploads) + ? <= ?`)
      .bind(id, upload.uploadId, body.name.trim(), body.mime, body.bytes, Date.now() + SESSION_MS, body.bytes, MAX_STORAGE_BYTES).run();
    if (!result.meta.changes) throw problem(507, 'The gallery storage limit has been reached.');
  } catch (error) {
    try { await upload.abort(); } catch (abortError) { console.error('Unable to abort upload after database error', abortError); }
    throw error;
  }
  return json({ id, partBytes: PART_BYTES }, 201);
}

async function lockUpload(env, id) {
  if (!UUID.test(id)) throw problem(404, 'Upload not found.');
  const record = await env.DB.prepare(
    'UPDATE uploads SET busy = 1 WHERE id = ? AND busy = 0 AND expires_at > ? RETURNING *',
  ).bind(id, Date.now()).first();
  if (!record) throw problem(409, 'Upload is unavailable or expired. Please retry the file.');
  return record;
}

async function unlockUpload(env, id) {
  await env.DB.prepare('UPDATE uploads SET busy = 0 WHERE id = ?').bind(id).run();
}

async function uploadPart(request, env, id, partText) {
  const record = await lockUpload(env, id);
  try {
    const part = Number(partText);
    const expected = Math.min(PART_BYTES, record.bytes - (record.next_part - 1) * PART_BYTES);
    if (!/^\d+$/.test(partText) || part !== record.next_part || expected < 1) throw problem(400, 'Invalid upload part.');
    const data = await bytes(request, expected);
    if (data.length !== expected) throw problem(400, 'Upload part has an invalid size.');
    if (part === 1 && !matchesType(data, record.mime)) throw problem(415, 'File content does not match its media type.');
    const result = await env.MEDIA.resumeMultipartUpload(id, record.upload_id).uploadPart(part, data);
    const parts = JSON.parse(record.parts);
    parts.push({ partNumber: result.partNumber, etag: result.etag });
    await env.DB.prepare('UPDATE uploads SET next_part = ?, parts = ? WHERE id = ?')
      .bind(part + 1, JSON.stringify(parts), id).run();
    return json({ part });
  } finally {
    await unlockUpload(env, id);
  }
}

async function completeUpload(env, id) {
  const record = await lockUpload(env, id);
  try {
    const parts = JSON.parse(record.parts);
    if (parts.length !== Math.ceil(record.bytes / PART_BYTES) || record.next_part !== parts.length + 1) {
      throw problem(400, 'Upload is incomplete.');
    }
    const object = await env.MEDIA.head(id) ?? await env.MEDIA.resumeMultipartUpload(id, record.upload_id).complete(parts);
    if (object.size !== record.bytes) throw new Error('Completed upload has an unexpected size.');
    await env.DB.batch([
      env.DB.prepare('INSERT INTO media (id, name, mime, bytes) VALUES (?, ?, ?, ?)').bind(id, record.name, record.mime, record.bytes),
      env.DB.prepare('DELETE FROM uploads WHERE id = ?').bind(id),
    ]);
    const item = await env.DB.prepare('SELECT id, name, mime, bytes, created_at AS uploadedAt FROM media WHERE id = ?').bind(id).first();
    if (!item) throw new Error('Saved upload is missing from the database.');
    return json({ ...item, url: `/api/media/${id}` }, 201);
  } finally {
    await unlockUpload(env, id);
  }
}

async function cancelUpload(env, id) {
  const record = await lockUpload(env, id);
  try {
    await env.MEDIA.resumeMultipartUpload(id, record.upload_id).abort();
    await env.DB.prepare('DELETE FROM uploads WHERE id = ?').bind(id).run();
    return json({ cancelled: true });
  } finally {
    await unlockUpload(env, id);
  }
}

async function deleteMedia(env, id) {
  if (!UUID.test(id)) throw problem(404, 'Uploaded file not found.');
  const record = await env.DB.prepare('SELECT id FROM media WHERE id = ?').bind(id).first();
  if (!record) throw problem(404, 'Uploaded file not found.');
  await env.MEDIA.delete(id);
  await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  return json({ deleted: true, id });
}

async function checkRate(request, env, parts = false) {
  const address = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `${parts ? 'part' : new URL(request.url).pathname.startsWith('/api/media/') ? 'delete' : 'upload'}:${address}`;
  const { success } = await (parts ? env.PART_RATE : env.MEDIA_RATE).limit({ key });
  if (!success) throw problem(429, 'Too many requests. Please retry in a minute.');
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const { pathname } = url;
      if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
      const rateLimitAdmin = env.MEDIA_RATE && (async () => {
        const { success } = await env.MEDIA_RATE.limit({ key: `seating:${request.headers.get('CF-Connecting-IP') || 'unknown'}` });
        if (!success) throw problem(429, 'Too many requests. Please retry in a minute.');
      });
      if (pathname === '/api/seating' || pathname.startsWith('/api/seating/admin')) {
        return await seating(request, env.DB, env.SEATING_ADMIN_PASSWORD, () => readJson(request), rateLimitAdmin);
      }
      if (request.method === 'GET' && pathname === '/api/health') {
        await env.DB.prepare('SELECT 1').first();
        return json({ status: 'ok' });
      }
      if (request.method === 'POST' && pathname === '/api/rsvp') return await createRsvp(request, env);
      if (request.method === 'GET' && pathname === '/api/attendees') {
        await authorizeAdmin(request, env.SEATING_ADMIN_PASSWORD, rateLimitAdmin);
        return await listAttendees(url, env);
      }
      if (request.method === 'DELETE' && pathname.startsWith('/api/attendees/')) {
        await authorizeAdmin(request, env.SEATING_ADMIN_PASSWORD, rateLimitAdmin);
        checkAdminOrigin(request);
        const idText = pathname.slice('/api/attendees/'.length);
        const id = Number(idText);
        if (!/^[1-9]\d*$/.test(idText) || !Number.isSafeInteger(id)) throw problem(404, 'RSVP not found.');
        const deleted = await env.DB.prepare('DELETE FROM rsvps WHERE id = ? RETURNING id').bind(id).first();
        if (!deleted) throw problem(404, 'RSVP not found.');
        return json({ deleted: true, id });
      }
      if (request.method === 'GET' && pathname === '/api/media/archive') {
        const media = await env.DB.prepare('SELECT id, name, created_at AS uploadedAt FROM media ORDER BY created_at DESC, id DESC').all();
        return new Response(createMediaArchive(media.results, async (item) => (await env.MEDIA.get(item.id))?.body ?? null), {
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': 'attachment; filename="guest-media.zip"',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
      if (request.method === 'GET' && pathname === '/api/media') return await listMedia(url, env);
      if ((request.method === 'GET' || request.method === 'HEAD') && pathname.startsWith('/api/media/')) {
        return await getMedia(request, env, pathname.slice('/api/media/'.length));
      }
      if (request.method === 'DELETE' && pathname.startsWith('/api/media/')) {
        await checkRate(request, env);
        return await deleteMedia(env, pathname.slice('/api/media/'.length));
      }
      if (request.method === 'POST' && pathname === '/api/uploads') {
        await checkRate(request, env);
        return await startUpload(request, env);
      }
      const part = /^\/api\/uploads\/([^/]+)\/parts\/([^/]+)$/.exec(pathname);
      if (request.method === 'PUT' && part) {
        await checkRate(request, env, true);
        return await uploadPart(request, env, part[1], part[2]);
      }
      const session = /^\/api\/uploads\/([^/]+)(\/complete)?$/.exec(pathname);
      if (session && session[2] && request.method === 'POST') {
        await checkRate(request, env);
        return await completeUpload(env, session[1]);
      }
      if (session && !session[2] && request.method === 'DELETE') {
        await checkRate(request, env);
        return await cancelUpload(env, session[1]);
      }
      return json({ error: 'Not found' }, 404);
    } catch (error) {
      if (error.status) return json({ error: error.message }, error.status);
      console.error('Unexpected invitation Worker error', error);
      return json({ error: 'Internal server error' }, 500);
    }
  },
};
