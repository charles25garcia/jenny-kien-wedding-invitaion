const encoder = new TextEncoder();
const CRC_TABLE = new Uint32Array(256);

for (let index = 0; index < CRC_TABLE.length; index++) {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[index] = value >>> 0;
}

function bytes(length, write) {
  const output = new Uint8Array(length);
  write(new DataView(output.buffer));
  return output;
}

function u16(value) {
  return bytes(2, (view) => view.setUint16(0, value, true));
}

function u32(value) {
  return bytes(4, (view) => view.setUint32(0, value >>> 0, true));
}

function u64(value) {
  return bytes(8, (view) => view.setBigUint64(0, BigInt(value), true));
}

function join(...parts) {
  const output = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function dosDateTime(value) {
  const date = new Date(value);
  const year = Math.max(1980, Math.min(2107, date.getUTCFullYear()));
  return {
    time: (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate(),
  };
}

function archiveName(name, index) {
  const basename = name.replace(/\\/g, '/').split('/').pop()?.replace(/[\u0000-\u001f\u007f]/g, '_').trim();
  return encoder.encode(`${String(index + 1).padStart(4, '0')}-${basename || 'media-file'}`);
}

function crc32(crc, chunk) {
  for (const value of chunk) crc = CRC_TABLE[(crc ^ value) & 0xff] ^ (crc >>> 8);
  return crc >>> 0;
}

async function* readBody(body) {
  if (body instanceof Uint8Array || body instanceof ArrayBuffer) {
    yield new Uint8Array(body);
    return;
  }
  if (body && typeof body.getReader === 'function') {
    const reader = body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        yield value;
      }
    } finally {
      reader.releaseLock();
    }
    return;
  }
  for await (const chunk of body) yield new Uint8Array(chunk);
}

async function* archiveChunks(entries, open) {
  const central = [];
  let offset = 0n;

  for (const [index, entry] of entries.entries()) {
    const name = archiveName(entry.name, index);
    const { time, date } = dosDateTime(entry.uploadedAt);
    const header = join(
      u32(0x04034b50), u16(45), u16(0x0808), u16(0), u16(time), u16(date), u32(0),
      u32(0xffffffff), u32(0xffffffff), u16(name.length), u16(20),
      name, u16(1), u16(16), u64(0), u64(0),
    );
    yield header;
    offset += BigInt(header.length);

    const body = await open(entry);
    if (!body) throw new Error(`Guest media ${entry.id} is missing from storage.`);
    let crc = 0xffffffff;
    let size = 0n;
    for await (const chunk of readBody(body)) {
      crc = crc32(crc, chunk);
      size += BigInt(chunk.length);
      yield chunk;
      offset += BigInt(chunk.length);
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    const descriptor = join(u32(0x08074b50), u32(crc), u64(size), u64(size));
    yield descriptor;
    offset += BigInt(descriptor.length);

    const extra = join(u16(1), u16(24), u64(size), u64(size), u64(offset - BigInt(header.length) - size - BigInt(descriptor.length)));
    const record = join(
      u32(0x02014b50), u16(45), u16(45), u16(0x0808), u16(0), u16(time), u16(date), u32(crc),
      u32(0xffffffff), u32(0xffffffff), u16(name.length), u16(extra.length), u16(0), u16(0), u16(0),
      u32(0), u32(0xffffffff), name, extra,
    );
    central.push(record);
  }

  const centralOffset = offset;
  const centralSize = central.reduce((total, record) => total + BigInt(record.length), 0n);
  for (const record of central) {
    yield record;
    offset += BigInt(record.length);
  }
  const zip64Offset = offset;
  yield join(
    u32(0x06064b50), u64(44), u16(45), u16(45), u32(0), u32(0),
    u64(entries.length), u64(entries.length), u64(centralSize), u64(centralOffset),
    u32(0x07064b50), u32(0), u64(zip64Offset), u32(1),
    u32(0x06054b50), u16(0), u16(0), u16(0xffff), u16(0xffff),
    u32(0xffffffff), u32(0xffffffff), u16(0),
  );
}

export function createMediaArchive(entries, open) {
  const chunks = archiveChunks(entries, open);
  return new ReadableStream({
    async pull(controller) {
      try {
        const result = await chunks.next();
        if (result.done) controller.close();
        else controller.enqueue(result.value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await chunks.return();
    },
  });
}
