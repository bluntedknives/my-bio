import { resolvePlaylist, type ScPlaylist } from "../../../../lib/soundcloud";
import { PLAYLIST_URL } from "../../../../lib/playlist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cached: { value: ScPlaylist; at: number } | null = null;
const TTL = 5 * 60_000;

/** Paging through a few hundred likes is slow, so the result is held in memory. */
export async function GET() {
  if (cached && Date.now() - cached.at < TTL) {
    return Response.json(cached.value, { headers: { "cache-control": "public, max-age=60" } });
  }

  try {
    const playlist = await resolvePlaylist(PLAYLIST_URL);
    if (playlist.tracks.length) cached = { value: playlist, at: Date.now() };
    return Response.json(playlist, { headers: { "cache-control": "public, max-age=60" } });
  } catch {
    if (cached) return Response.json(cached.value);
    return Response.json({ title: "likes", owner: "", tracks: [] }, { status: 200 });
  }
}
