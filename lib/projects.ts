export type Project = {
  slug: string;
  name: string;
  tagline: string;
  year: string;
  href: string;
  logo: string;
  image: string;
  accent: string;
  stats: Array<{ label: string; value: string }>;
  stack: string[];
  sections: Array<{ label: string; body: string[] }>;
  features?: Array<{ title: string; body: string }>;
};

export const PROJECTS: Project[] = [
  {
    slug: "grayscale",
    name: "grayscale",
    tagline: "soundcloud player with an eq and visualisers.",
    year: "2025",
    href: "https://github.com/bluntedknives/grayscale",
    logo: "g",
    image: "/projects/grayscale.png",
    accent: "120 120 140",
    stats: [
      { label: "role", value: "built & maintain" },
      { label: "tracks", value: "on demand" },
      { label: "since", value: "2025" },
    ],
    stack: ["Next.js", "TypeScript", "SoundCloud API", "Web Audio", "hls.js"],
    sections: [
      {
        label: "what it is",
        body: [
          "a soundcloud front end that keeps the part everyone actually wants: the player. full screen artwork, a real equaliser, and visualisers that move with the track instead of a decorative loop.",
          "search, playlists and albums run through a thin api layer, so nothing is scraped at render time and nothing ships as a bundled file.",
        ],
      },
      {
        label: "how it works",
        body: [
          "soundcloud serves most uploads as hls rather than a single file, so segments are stitched and proxied through the app. that keeps the audio same-origin, which is what makes the analyser able to read it at all.",
        ],
      },
    ],
    features: [
      { title: "fullscreen player", body: "artwork, controls and queue laid out the way the desktop apps do it." },
      { title: "eq + visualisers", body: "bands driven by a live analyser, not by timers." },
      { title: "search & playlists", body: "tracks, sets and albums resolved on demand." },
    ],
  },
  {
    slug: "crusedanime",
    name: "crused.wtf",
    tagline: "anime streaming front end with a schedule and a watchlist.",
    year: "2026",
    href: "https://crusedanime.vercel.app/",
    logo: "c",
    image: "/projects/crusedanime.png",
    accent: "168 138 72",
    stats: [
      { label: "role", value: "built" },
      { label: "library", value: "browse + watchlist" },
      { label: "since", value: "2026" },
    ],
    stack: ["Next.js", "React", "Vercel", "Edge cache"],
    sections: [
      {
        label: "what it is",
        body: [
          "a streaming catalogue with the parts a viewer actually uses: a featured slot that rotates, airing-this-week rows, a watchlist and a schedule, all behind one search.",
          "artwork, episode metadata and ratings come from a single cached layer so the browse grid paints immediately instead of waiting on each title.",
        ],
      },
      {
        label: "how it works",
        body: [
          "the catalogue is fetched ahead of navigation and pinned at the edge. cards share one image pipeline, so scrolling a long row does not fire a request per cover.",
        ],
      },
    ],
    features: [
      { title: "featured rail", body: "a rotating hero that links straight into playback." },
      { title: "watchlist", body: "persisted locally, no account needed." },
      { title: "schedule", body: "airing this week grouped by day." },
      { title: "one search", body: "titles, genres and seasons in a single field." },
    ],
  },
  {
    slug: "bio",
    name: "my-bio",
    tagline: "this page. presence, links and a player that keeps playing.",
    year: "2026",
    href: "https://github.com/bluntedknives/my-bio",
    logo: "b",
    image: "/projects/bio.png",
    accent: "120 120 140",
    stats: [
      { label: "role", value: "built" },
      { label: "tracks", value: "liked songs" },
      { label: "since", value: "2026" },
    ],
    stack: ["Next.js", "Lanyard", "hls.js", "Poppins"],
    sections: [
      {
        label: "what it is",
        body: [
          "a single column bio with an island nav, discord presence pulled from lanyard, and a player wired to my soundcloud likes. the artwork behind the page follows whatever is playing.",
        ],
      },
      {
        label: "how it works",
        body: [
          "the player never unmounts, so audio survives every tab. streams are proxied and stitched server side, then handed to hls.js so seeking and duration behave.",
        ],
      },
    ],
    features: [
      { title: "presence", body: "lanyard polling keeps the avatar and status live." },
      { title: "backdrop", body: "current artwork blurred behind the whole frame." },
      { title: "one player", body: "playback persists across tabs and detail views." },
    ],
  },
];
