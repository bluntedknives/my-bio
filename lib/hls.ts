/**
 * Ported from grayscale. SoundCloud serves most uploads as HLS rather than a
 * single file, so the playlist is parsed and the segments are concatenated into
 * one fragmented MP4 that <audio> can read.
 */
export type HlsManifest = {
  init?: string;
  segments: string[];
  variant?: string;
  encrypted: boolean;
};

const absolute = (base: string, path: string) => {
  try {
    return new URL(path, base).toString();
  } catch {
    return path;
  }
};

export async function parseHls(manifestUrl: string): Promise<HlsManifest> {
  const response = await fetch(manifestUrl, {
    headers: { "user-agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`manifest ${response.status}`);

  const text = await response.text();
  const encrypted = text.includes("#EXT-X-KEY");
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (text.includes("#EXT-X-STREAM-INF")) {
    let best = { bandwidth: -1, uri: "" };
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (!line.startsWith("#EXT-X-STREAM-INF")) continue;
      const bandwidth = Number(line.match(/BANDWIDTH=(\d+)/)?.[1] ?? 0);
      const next = lines[index + 1];
      if (next && !next.startsWith("#") && bandwidth > best.bandwidth) {
        best = { bandwidth, uri: absolute(manifestUrl, next) };
      }
    }
    if (best.uri) {
      const child = await parseHls(best.uri);
      return { ...child, encrypted: encrypted || child.encrypted };
    }
  }

  let init: string | undefined;
  const segments: string[] = [];
  for (const line of lines) {
    if (line.startsWith("#EXT-X-MAP")) {
      const uri = line.match(/URI="([^"]+)"/)?.[1];
      if (uri) init = absolute(manifestUrl, uri);
    } else if (!line.startsWith("#")) {
      segments.push(absolute(manifestUrl, line));
    }
  }

  return { init, segments, variant: manifestUrl, encrypted };
}

const DROP_BOXES = new Set(["styp", "sidx"]);

/**
 * Each segment carries its own styp/sidx, and a stale sidx makes players report
 * the duration of the first fragment only.
 */
function stripBoxes(input: Uint8Array): Uint8Array {
  if (input.byteLength < 16) return input;
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const keep: Uint8Array[] = [];
  let offset = 0;

  while (offset + 8 <= input.byteLength) {
    let size = view.getUint32(offset);
    const type = String.fromCharCode(
      input[offset + 4],
      input[offset + 5],
      input[offset + 6],
      input[offset + 7],
    );
    if (size === 1) {
      if (offset + 16 > input.byteLength) return input;
      const high = view.getUint32(offset + 8);
      const low = view.getUint32(offset + 12);
      size = high * 2 ** 32 + low;
    }
    if (size < 8 || offset + size > input.byteLength) return input;
    if (!DROP_BOXES.has(type)) keep.push(input.subarray(offset, offset + size));
    offset += size;
  }

  if (offset !== input.byteLength) return input;
  if (keep.length === 1) return keep[0];

  const total = keep.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of keep) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return out;
}

/**
 * A concatenated HLS stream keeps the duration of its first fragment in the
 * container headers, so players stop early. The real length is written into
 * mvhd and mehd (both in the 1000 Hz timescale set here).
 */
export function patchDuration(input: Uint8Array, durationMs: number): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(input);
  const clamp = Math.max(1, Math.min(Math.round(durationMs), 0xffffffff));

  const mvhd = buf.indexOf("mvhd");
  if (mvhd > 0) {
    const version = buf[mvhd + 4];
    if (version === 0) {
      buf.writeUInt32BE(1000, mvhd + 16);
      buf.writeUInt32BE(clamp, mvhd + 20);
    } else {
      buf.writeUInt32BE(1000, mvhd + 24);
      buf.writeBigUInt64BE(BigInt(clamp), mvhd + 28);
    }
  }

  const mehd = buf.indexOf("mehd");
  if (mehd > 0) {
    // indexOf lands on the type field, so the payload starts at +8
    const version = buf[mehd + 4];
    if (version === 0) buf.writeUInt32BE(clamp, mehd + 8);
    else buf.writeBigUInt64BE(BigInt(clamp), mehd + 8);
  }

  const out = new Uint8Array(buf.byteLength);
  out.set(buf);
  return out;
}

export async function hlsToBuffer(manifest: HlsManifest): Promise<Uint8Array<ArrayBuffer>> {
  const urls = [...(manifest.init ? [manifest.init] : []), ...manifest.segments];
  const chunks: Buffer[] = [];
  const concurrency = 6;

  for (let index = 0; index < urls.length; index += concurrency) {
    const batch = urls.slice(index, index + concurrency);
    const results = await Promise.all(
      batch.map(async (url) => {
        const response = await fetch(url, {
          headers: { "user-agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok) throw new Error(`segment ${response.status}`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        return Buffer.from(url === manifest.init ? bytes : stripBoxes(bytes));
      }),
    );
    chunks.push(...results);
  }

  const concatenated = Buffer.concat(chunks);
  const out = new Uint8Array(concatenated.byteLength);
  out.set(concatenated);
  return out;
}
