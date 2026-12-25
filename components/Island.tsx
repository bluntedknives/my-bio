"use client";

import { Home, LayoutGrid, Music2 } from "lucide-react";
import { avatarUrl, type LanyardData } from "../lib/lanyard";
import { SITE } from "../lib/site";

export type Tab = "home" | "music" | "work";

const tabs: Array<{ id: Tab; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "music", label: "Music", icon: Music2 },
  { id: "work", label: "Work", icon: LayoutGrid },
];

export default function Island({
  tab,
  onChange,
  lanyard,
}: {
  tab: Tab;
  onChange: (next: Tab) => void;
  lanyard: LanyardData | null;
}) {
  const avatar = avatarUrl(lanyard?.discord_user, 64);

  return (
    <nav className="island">
      <div className="island-row">
        <button className="island-sigil" onClick={() => onChange("home")} aria-label="home">
          <span className="island-mono">
            {avatar ? <img src={avatar} alt="" width={22} height={22} /> : <span>{SITE.initial}</span>}
          </span>
        </button>

        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className="island-link"
            aria-current={tab === id}
            onClick={() => onChange(id)}
          >
            <Icon strokeWidth={1.8} />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
