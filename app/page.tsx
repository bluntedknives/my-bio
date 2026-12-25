"use client";

import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { SiDiscord, SiGithub, SiSoundcloud } from "react-icons/si";
import Island, { type Tab } from "../components/Island";
import Player from "../components/Player";
import ProfileRow from "../components/ProfileRow";
import Work from "../components/Work";
import { useLanyard } from "../lib/lanyard";
import { SITE } from "../lib/site";

const icons = {
  discord: SiDiscord,
  github: SiGithub,
  soundcloud: SiSoundcloud,
};

function Views() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/views")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { views?: number } | null) => {
        if (typeof data?.views === "number") setCount(data.views);
      })
      .catch(() => {});
  }, []);

  if (count === null) return null;

  return (
    <div className="views">
      <Eye strokeWidth={1.8} />
      {count.toLocaleString("en-US")}
    </div>
  );
}

export default function Page() {
  const [tab, setTab] = useState<Tab>("home");
  const lanyard = useLanyard(SITE.discord);

  return (
    <div className="frame-outer">
      <div className="frame-inner">
        <div className="bg">
          <div className="bg-art" />
          <div className="bg-scrim" />
          <div className="bg-grain" />
        </div>

        <div className="scroll-area">
          <main className="panel">
            <div className="tabpanel" key={tab}>
              {tab === "home" && (
                <div className="hero">
                  <ProfileRow lanyard={lanyard} />
                  <p className="hero-bio">{SITE.bio}</p>
                  <ul className="hero-links">
                    {SITE.links.map((link) => {
                      const Icon = icons[link.icon];
                      const href =
                        link.icon === "discord" && lanyard?.discord_user?.id
                          ? `https://discord.com/users/${lanyard.discord_user.id}`
                          : link.href;
                      return (
                        <li key={link.label}>
                          <a className="hero-link" href={href} target="_blank" rel="noreferrer">
                            <Icon />
                            {link.label}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {tab === "work" && <Work />}
            </div>

            <Player showQueue={tab === "music"} />
          </main>
        </div>
      </div>

      <Island tab={tab} onChange={setTab} lanyard={lanyard} />
      <Views />
    </div>
  );
}
