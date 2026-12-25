"use client";

import { useEffect, useState } from "react";

export type LanyardUser = {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  avatar_decoration_data?: { asset: string; sku_id?: string } | null;
  primary_guild?: { tag?: string; badge?: string; identity_enabled?: boolean } | null;
  display_name?: string | null;
};

export type LanyardData = {
  discord_user?: LanyardUser;
  discord_status?: "online" | "idle" | "dnd" | "offline";
  listening_to_spotify?: boolean;
  spotify?: { song?: string; artist?: string; album_art_url?: string } | null;
  activities?: Array<{ name?: string; type?: number }>;
};

export const avatarUrl = (user?: LanyardUser, size = 128) => {
  if (!user?.avatar) return null;
  const ext = user.avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=${size}`;
};

/** Lanyard polls Discord presence; refreshed on a slow interval. */
export function useLanyard(username: string) {
  const [data, setData] = useState<LanyardData | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const next = await fetch(`/api/lanyard?user=${encodeURIComponent(username)}`)
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
      if (active && next) setData(next as LanyardData);
    };

    load();
    const timer = setInterval(load, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [username]);

  return data;
}
