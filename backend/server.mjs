import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { createReadStream, createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { rename, rm, stat, statfs } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { authorizeAdmin, checkAdminOrigin, seating } from '../worker/seating.mjs';
import { createMediaArchive } from '../worker/media-archive.mjs';

const BODY_LIMIT = 8 * 1024;
const MAX_FILE_BYTES = 1024 ** 3;
const MEDIA_TYPES = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
  ['image/gif', 'gif'], ['video/mp4', 'mp4'], ['video/webm', 'webm'],
]);
const DEFAULT_DATABASE = fileURLToPath(new URL('./data/rsvp.sqlite', import.meta.url));

function validateSeatingOrigin(value) {
  if (value === undefined || value === '') return null;
  try {
    const url = new URL(value);
    if (typeof value === 'string' && ['http:', 'https:'].includes(url.protocol) && value === url.origin) return value;
  } catch {}
  throw new Error('SEATING_ALLOWED_ORIGIN must be a single HTTP or HTTPS origin without a path');
}

export function readConfig(env = process.env) {
  const portText = env.PORT ?? '3001';
  if (!/^[0-9]+$/.test(portText) || Number(portText) < 1 || Number(portText) > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  const host = env.HOST ?? '127.0.0.1';
  const hostname = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
  if (!isIP(host) && !hostname.test(host)) {
    throw new Error('HOST must be an IP address or hostname');
  }
  const databasePath = env.SQLITE_PATH ?? DEFAULT_DATABASE;
  if (!databasePath.trim() || databasePath.includes('\0')) {
    throw new Error('SQLITE_PATH must be a nonempty file path');
  }
  return {
    port: Number(portText), host, databasePath: resolve(databasePath),
    seatingAllowedOrigin: validateSeatingOrigin(env.SEATING_ALLOWED_ORIGIN),
  };
}

function respond(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let length = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      length += chunk.length;
      if (length > BODY_LIMIT) {
        chunks.length = 0;
        rejectBody(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.resume();
      } else {
        chunks.push(chunk);
      }
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', rejectBody);
    req.on('aborted', () => rejectBody(Object.assign(new Error('Request aborted'), { status: 400 })));
  });
}

function requestError(status, message) {
  return Object.assign(new Error(message), { status });
}

function normalizeRsvpName(value) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

function readPage(url, defaultLimit) {
  const limitText = url.searchParams.get('limit') ?? String(defaultLimit);
  const offsetText = url.searchParams.get('offset') ?? '0';
  if (!/^\d+$/.test(limitText) || !/^\d+$/.test(offsetText)) {
    throw requestError(400, 'Invalid pagination');
  }
  const limit = Number(limitText);
  const offset = Number(offsetText);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50 ||
      !Number.isSafeInteger(offset) || offset < 0) {
    throw requestError(400, 'Invalid pagination');
  }
  return { limit, offset };
}

function matchesMediaType(prefix, mime) {
  if (mime === 'image/jpeg') return prefix.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (mime === 'image/png') return prefix.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === 'image/gif') return /^GIF8[79]a$/.test(prefix.subarray(0, 6).toString('ascii'));
  if (mime === 'image/webp') return prefix.subarray(0, 4).toString('ascii') === 'RIFF' && prefix.subarray(8, 12).toString('ascii') === 'WEBP';
  if (mime === 'video/mp4') return prefix.subarray(4, 8).toString('ascii') === 'ftyp';
  if (mime === 'video/webm') return prefix.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
}

class MediaVerifier extends Transform {
  constructor(mime, maximum) {
    super();
    this.mime = mime;
    this.maximum = maximum;
    this.bytes = 0;
    this.prefix = Buffer.alloc(0);
    this.verified = false;
  }

  _transform(chunk, encoding, callback) {
    this.bytes += chunk.length;
    if (this.bytes > this.maximum) {
      callback(requestError(413, 'Each file must be 1 GB or smaller.'));
      return;
    }
    if (this.verified) {
      callback(null, chunk);
      return;
    }
    this.prefix = Buffer.concat([this.prefix, chunk]);
    if (this.prefix.length < 16) {
      callback();
      return;
    }
    this.verify(callback);
  }

  _flush(callback) {
    if (this.verified) callback();
    else this.verify(callback);
  }

  verify(callback) {
    if (!this.bytes) {
      callback(requestError(400, 'Empty files cannot be uploaded.'));
    } else if (!matchesMediaType(this.prefix, this.mime)) {
      callback(requestError(415, 'File content does not match its media type.'));
    } else {
      this.verified = true;
      this.push(this.prefix);
      this.prefix = Buffer.alloc(0);
      callback();
    }
  }
}

async function streamMedia(req, res, directory, record) {
  const filePath = join(directory, record.storage_name);
  let info;
  try {
    info = await stat(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') throw requestError(404, 'The uploaded file is no longer available.');
    throw error;
  }
  let start = 0;
  let end = info.size - 1;
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
      end = match[1] && match[2] ? Math.min(Number(match[2]), end) : end;
    }
    if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) || start > end || start >= info.size ||
        (!match[1] && (!Number.isSafeInteger(Number(match[2])) || Number(match[2]) === 0))) {
      res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
      res.end();
      return;
    }
  }
  res.writeHead(range ? 206 : 200, {
    'Content-Type': record.mime,
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(record.name)}`,
    ...(range ? { 'Content-Range': `bytes ${start}-${end}/${info.size}` } : {}),
  });
  if (req.method === 'HEAD') res.end();
  else await pipeline(createReadStream(filePath, { start, end }), res);
}

export function createRsvpServer(databasePath, {
  maxFileBytes = MAX_FILE_BYTES,
  seatingAdminPassword = process.env.SEATING_ADMIN_PASSWORD,
  seatingAllowedOrigin = process.env.SEATING_ALLOWED_ORIGIN,
} = {}) {
  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1 || maxFileBytes > MAX_FILE_BYTES) {
    throw new Error('Invalid upload file size limit');
  }
  const allowedOrigin = validateSeatingOrigin(seatingAllowedOrigin);
  mkdirSync(dirname(databasePath), { recursive: true });
  const uploadDirectory = join(dirname(databasePath), 'uploads');
  mkdirSync(uploadDirectory, { recursive: true });
  const db = new DatabaseSync(databasePath);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS rsvps (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        attending INTEGER NOT NULL CHECK (attending IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE TABLE IF NOT EXISTS media (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        storage_name TEXT NOT NULL UNIQUE,
        mime TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX IF NOT EXISTS rsvps_attending ON rsvps (attending, id);
    `);
    db.exec(readFileSync(new URL('../worker/migrations/0002_seating.sql', import.meta.url), 'utf8'));
    db.exec('BEGIN IMMEDIATE');
    try {
      const columns = db.prepare('PRAGMA table_info(rsvps)').all().map((column) => column.name);
      if (!columns.includes('first_name')) db.exec('ALTER TABLE rsvps ADD COLUMN first_name TEXT');
      if (!columns.includes('last_name')) db.exec('ALTER TABLE rsvps ADD COLUMN last_name TEXT');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    const insert = db.prepare('INSERT INTO rsvps (name, first_name, last_name, attending) VALUES (?, ?, ?, ?)');
    const rsvpNames = db.prepare('SELECT name, first_name, last_name FROM rsvps');
    const health = db.prepare('SELECT 1');
    const attendeeTotal = db.prepare('SELECT count(*) AS total FROM rsvps WHERE attending = ?');
    const attendeeMatches = db.prepare("SELECT count(*) AS total FROM rsvps WHERE attending = ? AND name LIKE ? ESCAPE '\\'");
    const attendeeList = db.prepare("SELECT id, name, created_at AS confirmedAt FROM rsvps WHERE attending = ? AND name LIKE ? ESCAPE '\\' ORDER BY id DESC LIMIT ? OFFSET ?");
    const deleteAttendee = db.prepare('DELETE FROM rsvps WHERE id = ? RETURNING id');
    const mediaTotal = db.prepare('SELECT count(*) AS total FROM media');
    const mediaList = db.prepare('SELECT id, name, mime, bytes, created_at AS uploadedAt FROM media ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?');
    const mediaArchiveList = db.prepare('SELECT id, name, created_at AS uploadedAt, storage_name FROM media ORDER BY created_at DESC, id DESC');
    const mediaById = db.prepare('SELECT * FROM media WHERE id = ?');
    const insertMedia = db.prepare('INSERT INTO media (id, name, storage_name, mime, bytes) VALUES (?, ?, ?, ?, ?)');
    const deleteMedia = db.prepare('DELETE FROM media WHERE id = ?');
    const seatingDb = {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              first: async () => db.prepare(sql).get(...args) ?? null,
              all: async () => ({ results: db.prepare(sql).all(...args) }),
            };
          },
        };
      },
    };
    const seatingAttempts = new Map();
    let activeUploads = 0;
    const server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        const path = url.pathname;
        const rateLimitAdmin = async () => {
          const now = Date.now();
          for (const [key, entry] of seatingAttempts) if (entry.expires <= now) seatingAttempts.delete(key);
          const key = req.socket.remoteAddress || 'unknown';
          const entry = seatingAttempts.get(key) ?? { count: 0, expires: now + 60_000 };
          if (++entry.count > 30) throw requestError(429, 'Too many requests. Please retry in a minute.');
          seatingAttempts.set(key, entry);
        };
        if (path === '/api/seating' || path.startsWith('/api/seating/admin')) {
          const request = { url: url.href, method: req.method, headers: new Headers(req.headers) };
          const readSeatingJson = async () => {
            if (!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type'] ?? '')) {
              throw requestError(415, 'Content-Type must be application/json.');
            }
            let body;
            try {
              body = JSON.parse(await readBody(req));
            } catch (error) {
              if (error instanceof SyntaxError) throw requestError(400, 'Invalid JSON.');
              throw error;
            }
            if (!body || typeof body !== 'object' || Array.isArray(body)) throw requestError(400, 'Invalid request.');
            return body;
          };
          const response = await seating(request, seatingDb, seatingAdminPassword, readSeatingJson, rateLimitAdmin, allowedOrigin);
          respond(res, response.status, await response.json());
          return;
        }
        if (req.method === 'GET' && path === '/api/health') {
          health.get();
          respond(res, 200, { status: 'ok' });
          return;
        }
        if (req.method === 'GET' && path === '/api/attendees') {
          await authorizeAdmin({ headers: new Headers(req.headers) }, seatingAdminPassword, rateLimitAdmin);
          const { limit, offset } = readPage(url, 20);
          const attendance = url.searchParams.get('attendance') ?? 'confirmed';
          if (!['confirmed', 'declined'].includes(attendance)) throw requestError(400, 'Invalid attendance filter.');
          const attending = attendance === 'confirmed' ? 1 : 0;
          const search = url.searchParams.get('search') ?? '';
          if (search.length > 120 || /[\u0000-\u001f\u007f-\u009f]/.test(search)) {
            throw requestError(400, 'Search must contain at most 120 characters without control characters.');
          }
          const pattern = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
          respond(res, 200, {
            attendees: attendeeList.all(attending, pattern, limit, offset),
            total: attendeeTotal.get(attending).total,
            matchedCount: attendeeMatches.get(attending, pattern).total,
          });
          return;
        }
        if (req.method === 'DELETE' && path.startsWith('/api/attendees/')) {
          const request = { url: url.href, headers: new Headers(req.headers) };
          await authorizeAdmin(request, seatingAdminPassword, rateLimitAdmin);
          checkAdminOrigin(request, allowedOrigin);
          const idText = path.slice('/api/attendees/'.length);
          const id = Number(idText);
          if (!/^[1-9]\d*$/.test(idText) || !Number.isSafeInteger(id) || !deleteAttendee.get(id)) {
            throw requestError(404, 'RSVP not found.');
          }
          respond(res, 200, { deleted: true, id });
          return;
        }
        if (req.method === 'GET' && path === '/api/media') {
          const { limit, offset } = readPage(url, 6);
          respond(res, 200, {
            items: mediaList.all(limit, offset).map((item) => ({ ...item, url: `/api/media/${item.id}` })),
            total: mediaTotal.get().total,
          });
          return;
        }
        if (req.method === 'GET' && path === '/api/media/archive') {
          const entries = mediaArchiveList.all();
          res.writeHead(200, {
            'Content-Type': 'application/zip',
            'Content-Disposition': 'attachment; filename="guest-media.zip"',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          });
          await pipeline(Readable.from(createMediaArchive(entries, (item) =>
            Readable.toWeb(createReadStream(join(uploadDirectory, item.storage_name))))), res);
          return;
        }
        if ((req.method === 'GET' || req.method === 'HEAD') && path.startsWith('/api/media/')) {
          const record = mediaById.get(path.slice('/api/media/'.length));
          if (!record) throw requestError(404, 'Uploaded file not found.');
          await streamMedia(req, res, uploadDirectory, record);
          return;
        }
        if (req.method === 'DELETE' && path.startsWith('/api/media/')) {
          const id = path.slice('/api/media/'.length);
          const record = mediaById.get(id);
          if (!record) throw requestError(404, 'Uploaded file not found.');
          await rm(join(uploadDirectory, record.storage_name), { force: true });
          deleteMedia.run(id);
          respond(res, 200, { deleted: true, id });
          return;
        }
        if (req.method === 'POST' && path === '/api/media') {
          const mime = req.headers['content-type']?.toLowerCase();
          if (!MEDIA_TYPES.has(mime)) throw requestError(415, 'Use JPEG, PNG, WebP, GIF, MP4, or WebM files.');
          let name;
          try {
            name = decodeURIComponent(req.headers['x-file-name'] ?? '');
          } catch {
            throw requestError(400, 'Invalid file name.');
          }
          if (!name.trim() || name.length > 255 || /[\u0000-\u001f\u007f-\u009f]/.test(name)) {
            throw requestError(400, 'File names must contain 1 to 255 characters without control characters.');
          }
          const length = req.headers['content-length'] === undefined ? null : Number(req.headers['content-length']);
          if (length !== null && (!Number.isSafeInteger(length) || length < 1 || length > maxFileBytes)) {
            throw requestError(length === 0 ? 400 : 413, length === 0 ? 'Empty files cannot be uploaded.' : 'Each file must be 1 GB or smaller.');
          }
          if (activeUploads >= 2) throw requestError(503, 'Uploads are busy. Please retry in a moment.');
          activeUploads++;
          const id = randomUUID();
          const storageName = `${id}.${MEDIA_TYPES.get(mime)}`;
          const temporaryPath = join(uploadDirectory, `${id}.part`);
          const finalPath = join(uploadDirectory, storageName);
          const verifier = new MediaVerifier(mime, maxFileBytes);
          const onError = (error) => verifier.destroy(error);
          const onAbort = () => verifier.destroy(requestError(400, 'Upload was interrupted.'));
          let saved = false;
          try {
            const disk = await statfs(uploadDirectory, { bigint: true });
            if (disk.bavail * disk.bsize <= 0n || (length !== null && BigInt(length) > disk.bavail * disk.bsize)) {
              throw requestError(507, 'Upload storage is full. Please contact the couple.');
            }
            if (req.destroyed || req.aborted) throw requestError(400, 'Upload was interrupted.');
            req.on('error', onError);
            req.on('aborted', onAbort);
            req.setTimeout(60_000, () => req.destroy(requestError(408, 'Upload timed out. Please retry.')));
            // Keep the request outside pipeline so validation errors can return JSON.
            req.pipe(verifier);
            await pipeline(verifier, createWriteStream(temporaryPath, { flags: 'wx', mode: 0o600 }));
            await rename(temporaryPath, finalPath);
            insertMedia.run(id, name.trim(), storageName, mime, verifier.bytes);
            saved = true;
            const record = mediaById.get(id);
            respond(res, 201, {
              id, name: record.name, mime, bytes: record.bytes,
              uploadedAt: record.created_at, url: `/api/media/${id}`,
            });
          } catch (error) {
            if (error.code === 'ENOSPC' || error.code === 'EDQUOT') {
              throw requestError(507, 'Upload storage is full. Please contact the couple.');
            }
            throw error;
          } finally {
            req.unpipe(verifier);
            const removeListeners = () => {
              req.removeListener('error', onError);
              req.removeListener('aborted', onAbort);
            };
            if (req.complete || req.destroyed) removeListeners();
            else req.once('close', removeListeners);
            req.setTimeout(0);
            activeUploads--;
            if (!saved) {
              await rm(temporaryPath, { force: true });
              await rm(finalPath, { force: true });
            }
          }
          return;
        }
        if (req.method !== 'POST' || path !== '/api/rsvp') {
          respond(res, 404, { error: 'Not found' });
          return;
        }
        if (!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type'] ?? '')) {
          req.resume();
          respond(res, 415, { error: 'Content-Type must be application/json' });
          return;
        }
        let body;
        try {
          body = JSON.parse(await readBody(req));
        } catch (error) {
          if (error.status === 413) {
            respond(res, 413, { error: 'Request body too large' });
          } else if (error instanceof SyntaxError) {
            respond(res, 400, { error: 'Invalid JSON' });
          } else if (error.status === 400) {
            respond(res, 400, { error: 'Request aborted' });
          } else {
            throw error;
          }
          return;
        }
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
            typeof body.firstName !== 'string' || !body.firstName.trim() ||
            typeof body.lastName !== 'string' || !body.lastName.trim() ||
            `${body.firstName.trim()} ${body.lastName.trim()}`.length > 120 ||
            /[\u0000-\u001f\u007f-\u009f]/.test(body.firstName + body.lastName) ||
            typeof body.attending !== 'boolean') {
          respond(res, 400, { error: 'Invalid first name, last name, or attending value' });
          return;
        }
        const firstName = body.firstName.trim();
        const lastName = body.lastName.trim();
        const name = `${firstName} ${lastName}`;
        const firstKey = normalizeRsvpName(firstName);
        const lastKey = normalizeRsvpName(lastName);
        const fullKey = normalizeRsvpName(name);
        let result;
        // The write lock keeps duplicate checks and inserts atomic across server instances.
        db.exec('BEGIN IMMEDIATE');
        try {
          const duplicate = [...rsvpNames.iterate()].some((row) =>
            row.first_name !== null && row.last_name !== null
              ? normalizeRsvpName(row.first_name) === firstKey && normalizeRsvpName(row.last_name) === lastKey
              : normalizeRsvpName(row.name) === fullKey);
          if (!duplicate) result = insert.run(name, firstName, lastName, Number(body.attending));
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        if (!result) {
          respond(res, 409, { error: 'An RSVP for this name already exists. Please contact the couple if you need to make changes.' });
          return;
        }
        respond(res, 201, { id: Number(result.lastInsertRowid), name, firstName, lastName, attending: body.attending });
      } catch (error) {
        req.resume();
        if (res.destroyed) {
          if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.warn('Request disconnected before completion');
          return;
        }
        if (error.status && !res.headersSent) {
          respond(res, error.status, { error: error.message });
          return;
        }
        console.error('Unexpected invitation server or database error', error);
        if (!res.headersSent) respond(res, 500, { error: 'Internal server error' });
        else res.destroy();
      }
    });
    server.requestTimeout = 60 * 60 * 1000;
    return { server, closeDatabase: () => db.close() };
  } catch (error) {
    db.close();
    throw error;
  }
}

async function main() {
  let config;
  try {
    config = readConfig();
  } catch (error) {
    console.error(`Invalid RSVP server configuration: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  let app;
  try {
    app = createRsvpServer(config.databasePath, { seatingAllowedOrigin: config.seatingAllowedOrigin ?? '' });
    app.server.on('error', () => {
      console.error('Failed to start RSVP server');
      app.closeDatabase();
      process.exitCode = 1;
    });
    app.server.listen(config.port, config.host, () => {
      console.log(`RSVP server listening on ${config.host}:${config.port}`);
    });
    let closing = false;
    const shutdown = () => {
      if (closing) return;
      closing = true;
      app.server.close(() => {
        try {
          app.closeDatabase();
        } catch {
          console.error('Failed to close RSVP database');
          process.exitCode = 1;
        }
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch {
    console.error('Failed to initialize RSVP database or server');
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
