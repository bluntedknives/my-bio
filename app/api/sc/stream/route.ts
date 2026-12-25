import { hlsToBuffer, parseHls, patchDuration } from "../../../../lib/hls";
import { trackMedia } from "../../../../lib/soundcloud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Proxying keeps the audio same-origin, which the visualiser needs: a
 * cross-origin source cannot be tapped by Web Audio.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return new Response("missing id", { status: 400 });

  let media: { progressive: string | null; hls: string | null; duration: number } = {
    progressive: null,
    hls: null,
    duration: 0,
  };
  try {
    media = await trackMedia(id);
  } catch {
    return new Response("upstream refused", { status: 502 });
  }

  if (media.progressive) {
    const range = request.headers.get("range");
    const upstream = await fetch(media.progressive, {
      headers: range ? { range, "user-agent": "Mozilla/5.0" } : { "user-agent": "Mozilla/5.0" },
    });
    if (!upstream.ok && upstream.status !== 206) {
      return new Response("upstream refused", { status: 502 });
    }

    const headers = new Headers();
    headers.set("content-type", upstream.headers.get("content-type") ?? "audio/mpeg");
    headers.set("accept-ranges", "bytes");
    headers.set("cache-control", "public, max-age=3600");
    for (const key of ["content-length", "content-range"]) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  }

  if (media.hls) {
    try {
      const manifest = await parseHls(media.hls);
      if (manifest.encrypted) {
        return Response.json(
          { error: "This upload is only available as DRM audio", code: "encrypted" },
          { status: 422 },
        );
      }
      const assembled = await hlsToBuffer(manifest);
      const bytes = media.duration ? patchDuration(assembled, media.duration) : assembled;
      return new Response(bytes, {
        status: 200,
        headers: {
          "content-type": "audio/mp4",
          "content-length": String(bytes.byteLength),
          "accept-ranges": "none",
          "cache-control": "public, max-age=3600",
        },
      });
    } catch {
      return new Response("assembly failed", { status: 502 });
    }
  }

  return Response.json(
    { error: "This upload is only available as DRM audio", code: "encrypted" },
    { status: 422 },
  );
}
