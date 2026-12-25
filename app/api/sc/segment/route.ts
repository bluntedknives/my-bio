export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowed = (hostname: string) =>
  hostname.endsWith(".sndcdn.com") ||
  hostname === "sndcdn.com" ||
  hostname.endsWith(".soundcloud.cloud");

/** Byte proxy for HLS segments, restricted to SoundCloud's media hosts. */
export async function GET(request: Request) {
  const target = new URL(request.url).searchParams.get("u");
  if (!target) return new Response("missing u", { status: 400 });

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new Response("bad u", { status: 400 });
  }
  if (!allowed(parsed.hostname)) return new Response("host not allowed", { status: 403 });

  const range = request.headers.get("range");
  const upstream = await fetch(parsed.toString(), {
    headers: range ? { range, "user-agent": "Mozilla/5.0" } : { "user-agent": "Mozilla/5.0" },
  });
  if (!upstream.ok && upstream.status !== 206) {
    return new Response("upstream refused", { status: 502 });
  }

  const headers = new Headers();
  headers.set("content-type", upstream.headers.get("content-type") ?? "video/mp4");
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "public, max-age=600");
  for (const key of ["content-length", "content-range"]) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
