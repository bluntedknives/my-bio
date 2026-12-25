import { trackMedia } from "../../../../lib/soundcloud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tells the client how this track is delivered, since SoundCloud mixes single
 * files and segmented streams from upload to upload.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return Response.json({ kind: "none" }, { status: 400 });

  try {
    const media = await trackMedia(id);
    if (media.hls) return Response.json({ kind: "hls", duration: media.duration });
    if (media.progressive) return Response.json({ kind: "progressive", duration: media.duration });
    return Response.json({ kind: "none", duration: media.duration });
  } catch {
    return Response.json({ kind: "none", duration: 0 });
  }
}
