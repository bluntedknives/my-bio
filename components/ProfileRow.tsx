"use client";

import type { LanyardData } from "../lib/lanyard";
import { avatarUrl } from "../lib/lanyard";
import { SITE } from "../lib/site";

const presenceLabel = (data: LanyardData | null) => {
  if (!data?.discord_status) return "offline";
  if (data.listening_to_spotify && data.spotify?.song) return `listening to ${data.spotify.song}`;
  const activity = data.activities?.find((entry) => entry.name);
  if (activity?.name && data.discord_status !== "offline") return activity.name;
  switch (data.discord_status) {
    case "online":
      return "online";
    case "idle":
      return "idle";
    case "dnd":
      return "do not disturb";
    default:
      return "offline";
  }
};

export default function ProfileRow({ lanyard }: { lanyard: LanyardData | null }) {
  const user = lanyard?.discord_user;
  const avatar = avatarUrl(user, 128);
  const decoration = user?.avatar_decoration_data
    ? `https://cdn.discordapp.com/avatar-decoration-presets/${user.avatar_decoration_data.asset}.png?passthrough=true`
    : SITE.decoration;
  const status = lanyard?.discord_status ?? "offline";
  const tag = user?.primary_guild?.tag;
  const href = user ? `https://discord.com/users/${user.id}` : "https://discord.com/users/";

  return (
    <a className="profile-row" href={href} target="_blank" rel="noreferrer">
      <span className="profile-nameplate" aria-hidden="true" />

      <span className="avatar-wrap">
        {avatar ? (
          <img className="avatar" src={avatar} alt="" width={32} height={32} />
        ) : (
          <span className="avatar-fallback">{SITE.initial}</span>
        )}
        {decoration && <img className="avatar-decoration" src={decoration} alt="" aria-hidden="true" />}
        <span className={`status-dot status-${status}`} />
      </span>

      <span className="profile-meta">
        <span className="name-row">
          <span className="profile-name">{user?.global_name || user?.username || SITE.name}</span>
          {tag && <span className="guild-tag">{tag}</span>}
        </span>
        <span className="profile-sub">{presenceLabel(lanyard)}</span>
      </span>
    </a>
  );
}
