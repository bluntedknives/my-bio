import { trackMedia } from "../../../../lib/soundcloud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const proxyUrl = (target: string) => `/api/sc/segment?u=${encodeURIComponent(target)}`;

const rewrite = (line: string, base: string) => {
  if (line.startsWith("#")) {
    return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
      try {
        return `URI="${proxyUrl(new URL(uri, base).toString())}"`;
      } catch {
        return _match;
      }
    });
  }
  try {
    return proxyUrl(new URL(line, base).toString());
  } catch {
    return line;
  }
};

/**
 * hls.js fetches segments itself, so every URI is rewritten to travel back
 * through this origin. That also keeps the audio tappable by Web Audio.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return new Response("missing id", { status: 400 });

  const media = await trackMedia(id).catch(() => null);
  if (!media?.hls) return new Response("no hls stream", { status: 404 });

  const upstream = await fetch(media.hls, {
    headers: { "user-agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!upstream.ok) return new Response("manifest refused", { status: 502 });

  const base = upstream.url || media.hls;
  const body = (await upstream.text())
    .split("\n")
    .map((line) => rewrite(line.trim(), base))
    .join("\n");

  return new Response(body, {
    headers: {
      "content-type": "application/vnd.apple.mpegurl",
      "cache-control": "public, max-age=60",
    },
  });
}
