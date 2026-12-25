/**
 * Ported from the grayscale player. The public client_id SoundCloud embeds in
 * its own web bundle rotates without notice, so it is harvested on demand and
 * refreshed whenever a call returns 401.
 */
const API = "https://api-v2.soundcloud.com";
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

let cachedId: string | null = null;
let cachedAt = 0;
const TTL = 60 * 60_000;

/* eslint-disable @typescript-eslint/no-explicit-any */

const ENTRY_PAGES = [
  "https://soundcloud.com/",
  "https://soundcloud.com/discover",
  "https://m.soundcloud.com/",
];

const ASSET_RE = /https:\/\/a-v2\.sndcdn\.com\/assets\/[a-z0-9-]+\.js/g;
const INLINE_RE = /client_id:"([A-Za-z0-9]{20,})"/;

async function accepted(id: string): Promise<boolean> {
  try {
    const response = await fetch(
      `${API}/search/tracks?q=test&limit=1&client_id=${encodeURIComponent(id)}`,
      { headers: { "user-agent": UA }, signal: AbortSignal.timeout(8000) },
    );
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * The key is not in the page markup any more, only inside the bundles, so the
 * bundles are scanned and every candidate is checked against the API.
 */
async function harvest(): Promise<string> {
  const assets = new Set<string>();
  const inline: string[] = [];

  await Promise.all(
    ENTRY_PAGES.map(async (page) => {
      try {
        const response = await fetch(page, {
          headers: { "user-agent": UA, accept: "text/html" },
          signal: AbortSignal.timeout(10000),
        });
        const html = await response.text();
        for (const match of html.matchAll(ASSET_RE)) assets.add(match[0]);
        const direct = html.match(INLINE_RE);
        if (direct) inline.push(direct[1]);
      } catch {
        // next entry page
      }
    }),
  );

  for (const id of inline) {
    if (await accepted(id)) return id;
  }

  const queue = [...assets];
  let found: string | null = null;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length && !found) {
        const asset = queue.shift();
        if (!asset) break;
        try {
          const response = await fetch(asset, {
            headers: { "user-agent": UA },
            signal: AbortSignal.timeout(10000),
          });
          const match = (await response.text()).match(INLINE_RE);
          if (match && (await accepted(match[1]))) found = match[1];
        } catch {
          // try the next bundle
        }
      }
    }),
  );

  if (found) return found;
  throw new Error("Could not obtain a SoundCloud client_id");
}

async function clientId(force = false): Promise<string> {
  if (!force && cachedId && Date.now() - cachedAt < TTL) return cachedId;
  cachedId = await harvest();
  cachedAt = Date.now();
  return cachedId;
}

async function apiJson(path: string, retry = true): Promise<any> {
  const id = await clientId();
  const separator = path.includes("?") ? "&" : "?";
  const response = await fetch(`${API}${path}${separator}client_id=${encodeURIComponent(id)}`, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  if ((response.status === 401 || response.status === 403) && retry) {
    await clientId(true);
    return apiJson(path, false);
  }
  if (!response.ok) throw new Error(`SoundCloud responded ${response.status}`);
  return response.json();
}

export type ScTrack = {
  id: string;
  title: string;
  artist: string;
  artwork: string | null;
  duration: number;
  permalink: string;
};

const mapTrack = (raw: any): ScTrack | null => {
  if (!raw?.id) return null;
  return {
    id: String(raw.id),
    title: raw.title ?? "Unknown",
    artist: raw.user?.username ?? "",
    artwork: raw.artwork_url ?? raw.user?.avatar_url ?? null,
    duration: raw.duration ?? 0,
    permalink: raw.permalink_url ?? "",
  };
};

export async function searchTracks(query: string, limit = 8): Promise<ScTrack[]> {
  const data = await apiJson(`/search/tracks?q=${encodeURIComponent(query)}&limit=${limit}`);
  return (data.collection ?? [])
    .map(mapTrack)
    .filter((track: ScTrack | null): track is ScTrack => Boolean(track));
}

export type ScPlaylist = {
  title: string;
  owner: string;
  tracks: ScTrack[];
};

/**
 * A /likes URL is not a playlist, so the profile is resolved first and the
 * likes collection is paged through.
 */
export async function resolveLikes(url: string): Promise<ScPlaylist> {
  const profileUrl = url.replace(/\/?likes\/?$/i, "");
  const user = await apiJson(`/resolve?url=${encodeURIComponent(profileUrl)}`);
  const owner = user.username ?? "soundcloud";

  const tracks: ScTrack[] = [];
  let next = `/users/${user.id}/likes?limit=200&linked_partitioning=1`;
  for (let page = 0; page < 5 && next; page += 1) {
    const data = await apiJson(next);
    for (const entry of data.collection ?? []) {
      const track = mapTrack(entry.track ?? entry);
      if (track) tracks.push(track);
    }
    next = data.next_href ? data.next_href.replace(/^https:\/\/api-v2\.soundcloud\.com/, "") : null;
  }

  return { title: `${owner}'s likes`, owner, tracks };
}

export async function resolvePlaylist(url: string): Promise<ScPlaylist> {
  if (/\/likes\/?$/i.test(url)) return resolveLikes(url);
  const data = await apiJson(`/resolve?url=${encodeURIComponent(url)}`);
  const raw: any[] = (data.tracks ?? []).filter((track: any) => track && track.id);

  // Playlist entries arrive as {id} stubs; the details need a second call.
  const stubs = raw.filter((track) => !track.title).map((track) => track.id);
  if (stubs.length) {
    const hydrated: any[] = await apiJson(`/tracks?ids=${stubs.join(",")}`);
    const byId = new Map(hydrated.map((track) => [String(track.id), track]));
    for (let index = 0; index < raw.length; index += 1) {
      const full = byId.get(String(raw[index].id));
      if (full) raw[index] = full;
    }
  }

  return {
    title: data.title ?? "",
    owner: data.user?.username ?? "",
    tracks: raw
      .map(mapTrack)
      .filter((track: ScTrack | null): track is ScTrack => Boolean(track)),
  };
}

/**
 * Resolves the two delivery shapes SoundCloud uses. Progressive is a single
 * file; HLS has to be stitched. A Go+ upload offers neither without an account.
 */
export async function trackMedia(
  id: string,
): Promise<{ progressive: string | null; hls: string | null; duration: number }> {
  const raw = await apiJson(`/tracks/${id}`);
  const transcodings: any[] = raw.media?.transcodings ?? [];
  const key = await clientId();

  const resolve = async (transcoding: any): Promise<string | null> => {
    if (!transcoding?.url) return null;
    const separator = transcoding.url.includes("?") ? "&" : "?";
    const response = await fetch(
      `${transcoding.url}${separator}client_id=${encodeURIComponent(key)}`,
      {
        headers: { "user-agent": UA, accept: "application/json" },
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { url?: string };
    return body.url ?? null;
  };

  const progressive = transcodings.find(
    (entry) => entry.format?.protocol === "progressive",
  );
  const hls = transcodings
    .filter((entry) => entry.format?.protocol === "hls")
    .sort((a, b) => {
      const rank = (entry: any) => (entry.preset?.includes("160k") ? 2 : 1);
      return rank(b) - rank(a);
    })[0];

  return {
    progressive: progressive ? await resolve(progressive) : null,
    hls: hls ? await resolve(hls) : null,
    duration: Number(raw.duration ?? 0),
  };
}
