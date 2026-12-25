"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import type Hls from "hls.js";

type Track = {
  id: string;
  title: string;
  artist?: string;
  artwork?: string | null;
  duration?: number;
};

type MediaKind = "hls" | "progressive" | "none";

const clock = (value: number) => {
  if (!Number.isFinite(value) || value <= 0) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};

export default function Player({ showQueue = false }: { showQueue?: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const intentRef = useRef(false);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const eqRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<{ ctx: AudioContext; analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> } | null>(null);
  const rafRef = useRef<number | null>(null);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const current = tracks[index];

  const ensureGraph = () => {
    const audio = audioRef.current;
    if (!audio) return null;
    if (!graphRef.current) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.82;
      ctx.createMediaElementSource(audio).connect(analyser);
      analyser.connect(ctx.destination);
      graphRef.current = { ctx, analyser, data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)) };
    }
    return graphRef.current;
  };

  const startMeter = () => {
    const graph = ensureGraph();
    if (!graph) return;
    if (graph.ctx.state === "suspended") graph.ctx.resume().catch(() => {});
    if (rafRef.current !== null) return;

    const bars = eqRef.current ? (Array.from(eqRef.current.children) as HTMLElement[]) : [];
    const tick = () => {
      graph.analyser.getByteFrequencyData(graph.data);
      bars.forEach((bar, position) => {
        const level = graph.data[position * 2 + 1] / 255;
        bar.style.height = `${3 + level * 11}px`;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const stopMeter = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  };

  useEffect(() => {
    let active = true;
    fetch("/api/sc/playlist")
      .then((response) => response.json())
      .then((data: { tracks?: Track[] }) => {
        if (!active || !Array.isArray(data?.tracks)) return;
        setTracks(
          data.tracks.map((track) => ({
            id: String(track.id),
            title: track.title,
            artist: track.artist,
            artwork: track.artwork ?? null,
            duration: track.duration,
          })),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Browsers need a gesture before audio may start, so the first click or key
  // anywhere on the page arms playback.
  useEffect(() => {
    const arm = () => {
      intentRef.current = true;
      const audio = audioRef.current;
      if (audio?.src) audio.play().then(() => { setPlaying(true); startMeter(); }).catch(() => {});
    };
    document.addEventListener("pointerdown", arm, { once: true });
    document.addEventListener("keydown", arm, { once: true });
    return () => {
      document.removeEventListener("pointerdown", arm);
      document.removeEventListener("keydown", arm);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;

    let cancelled = false;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    setDuration((current.duration ?? 0) / 1000);
    setElapsed(0);
    if (fillRef.current) fillRef.current.style.width = "0%";

    const start = () => {
      if (!intentRef.current) return;
      audio.play().then(() => { setPlaying(true); startMeter(); }).catch(() => setPlaying(false));
    };

    const load = async () => {
      const info = (await fetch(`/api/sc/media?id=${encodeURIComponent(current.id)}`)
        .then((response) => response.json())
        .catch(() => null)) as { kind?: MediaKind } | null;
      if (cancelled) return;

      const kind = info?.kind ?? "none";
      if (kind === "none") {
        setIndex((value) => (tracks.length > 1 ? (value + 1) % tracks.length : value));
        return;
      }

      if (kind === "progressive") {
        audio.src = `/api/sc/stream?id=${encodeURIComponent(current.id)}`;
        audio.load();
        start();
        return;
      }

      const { default: HlsPlayer } = await import("hls.js");
      if (cancelled) return;
      if (!HlsPlayer.isSupported()) {
        audio.src = `/api/sc/hls?id=${encodeURIComponent(current.id)}`;
        audio.load();
        start();
        return;
      }

      const hls = new HlsPlayer({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(`/api/sc/hls?id=${encodeURIComponent(current.id)}`);
      hls.attachMedia(audio);
      hls.on(HlsPlayer.Events.MANIFEST_PARSED, start);
      hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
        if (!data?.fatal) return;
        hls.destroy();
        hlsRef.current = null;
        setIndex((value) => (tracks.length > 1 ? (value + 1) % tracks.length : value));
      });
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [current?.id, current?.duration, tracks.length]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    };
    const onTime = () => {
      setElapsed(audio.currentTime);
      if (fillRef.current && audio.duration) {
        fillRef.current.style.width = `${Math.min(100, (audio.currentTime / audio.duration) * 100)}%`;
      }
    };
    const onEnd = () => setIndex((value) => (tracks.length ? (value + 1) % tracks.length : 0));
    const onError = () =>
      setIndex((value) => (tracks.length > 1 ? (value + 1) % tracks.length : value));

    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("error", onError);
    };
  }, [tracks.length]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--artwork",
      current?.artwork ? `url("${current.artwork}")` : "none",
    );
  }, [current?.artwork]);

  useEffect(() => {
    if (playing) return;
    const audio = audioRef.current;
    if (audio) audio.pause();
    stopMeter();
  }, [playing]);

  useEffect(() => stopMeter, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      intentRef.current = true;
      audio.play().then(() => { setPlaying(true); startMeter(); }).catch(() => setPlaying(false));
    } else {
      audio.pause();
      setPlaying(false);
      stopMeter();
    }
  };

  const step = (delta: number) =>
    setIndex((value) => (tracks.length ? (value + delta + tracks.length) % tracks.length : 0));

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
  };

  return (
    <div className="card player">
      <div className="player-top">
        <div className="player-art">
          {current?.artwork ? (
            <img src={current.artwork} alt="" />
          ) : (
            <div className="player-art-fallback">
              <span className="dot" />
            </div>
          )}
        </div>

        <div className="player-meta">
          <div className="player-title">{current?.title ?? "loading"}</div>
          <div className="player-artist">{current?.artist ?? "soundcloud"}</div>
        </div>

        <div className="eq" ref={eqRef} data-idle={!playing} aria-hidden="true">
          {Array.from({ length: 5 }).map((_, position) => (
            <i key={position} />
          ))}
        </div>

        <div className="player-controls">
          <button className="icon-btn" onClick={() => step(-1)} aria-label="previous">
            <SkipBack fill="currentColor" strokeWidth={0} />
          </button>
          <button className="icon-btn" onClick={toggle} aria-label={playing ? "pause" : "play"}>
            {playing ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />}
          </button>
          <button className="icon-btn" onClick={() => step(1)} aria-label="next">
            <SkipForward fill="currentColor" strokeWidth={0} />
          </button>
        </div>
      </div>

      <div className="player-bar" onClick={seek}>
        <div className="player-bar-fill" ref={fillRef} />
      </div>

      <div className="player-times">
        <span>{clock(elapsed)}</span>
        <span>{clock(duration)}</span>
      </div>

      {showQueue && tracks.length > 0 && (
        <ul className="queue">
          {tracks.map((track, position) => (
            <li key={`${track.id}-${position}`}>
              <button
                className="queue-item"
                data-active={position === index}
                onClick={() => setIndex(position)}
              >
                <span className="queue-index">{String(position + 1).padStart(2, "0")}</span>
                <span className="queue-name">{track.title}</span>
                <span className="queue-artist">{track.artist}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <audio ref={audioRef} preload="metadata" />
    </div>
  );
}
