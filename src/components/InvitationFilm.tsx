"use client";

import { useEffect, useRef, useState } from "react";
import { FiPause, FiPlay } from "react-icons/fi";
import { mediaPath } from "@/lib/media";
import type { WeddingPageData } from "@/lib/types";

export function InvitationFilm({ wedding, locale = "EN", opening = false, active = true, onComplete, label = "Open our invitation" }: {
  wedding: WeddingPageData; locale?: "EN" | "SI"; opening?: boolean; active?: boolean; onComplete?: () => void; label?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishing = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [portrait, setPortrait] = useState(true);
  const [still, setStill] = useState(true);
  const [started, setStarted] = useState(false);
  const [openingOrientation, setOpeningOrientation] = useState<"Portrait" | "Landscape" | null>(null);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const prefix = opening ? "opening" : "hero";
  const orientation = openingOrientation ?? (portrait ? "Portrait" : "Landscape");
  const src = mediaPath(wedding[`${prefix}${orientation}VideoKey`]) || `/art/films/${prefix}-${orientation.toLowerCase()}.mp4`;
  const poster = mediaPath(wedding[`${prefix}${orientation}PosterKey`]) || `/art/films/${prefix}-${orientation.toLowerCase()}.webp`;
  const done = () => {
    if (finishing.current) return;
    finishing.current = true;
    if (timer.current) clearTimeout(timer.current);
    setLeaving(true);
    if (still) onComplete?.();
    else exitTimer.current = setTimeout(() => onComplete?.(), 400);
  };

  useEffect(() => {
    const query = matchMedia("(max-width: 700px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setPortrait(query.matches);
      setStill(motion.matches || Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData));
    };
    update();
    query.addEventListener("change", update);
    motion.addEventListener("change", update);
    return () => { query.removeEventListener("change", update); motion.removeEventListener("change", update); if (timer.current) clearTimeout(timer.current); if (exitTimer.current) clearTimeout(exitTimer.current); };
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video || opening || !active || still || failed) return;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && !paused) void video.play().catch(() => setPaused(true));
      else video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: .15 });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); video.pause(); };
  }, [active, opening, paused, still, src, failed]);

  function start() {
    if (still || !src || failed) { done(); return; }
    setOpeningOrientation(orientation);
    setStarted(true);
    timer.current = setTimeout(done, 8000);
    void ref.current?.play().catch(done);
  }

  return <div className={opening ? `film-cover${leaving ? " film-leaving" : ""}` : "hero-film"}>
    <div className="film-scenery" style={poster ? { backgroundImage: `url("${poster}")` } : undefined} />
    {src && !still && !failed && (opening || active) && <video key={src} ref={ref} src={src} poster={poster || undefined} muted playsInline loop={!opening} preload="none" aria-hidden="true"
      onPlaying={() => { if (timer.current) clearTimeout(timer.current); }}
      onWaiting={() => { if (opening && started && !finishing.current) { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(done, 8000); } }}
      onError={() => { setFailed(true); if (started) done(); }}
      onEnded={opening ? done : undefined} />}
    {opening ? <div className={started ? "film-entry film-started" : "film-entry"}>
      {!started && <><p>{locale === "SI" ? "ආදරයේ සැමරුමක්" : "A celebration of love"}</p><button className="film-open" onClick={start}><FiPlay aria-hidden />{label}</button></>}
      <button className="film-skip" onClick={done}>{locale === "SI" ? "ආරාධනය බලන්න" : started ? "Skip film" : "Explore invitation"}</button>
    </div> : src && !still && !failed && <button className="film-control" onClick={() => setPaused(!paused)} aria-label={paused ? "Play garden film" : "Pause garden film"}>{paused ? <FiPlay /> : <FiPause />}</button>}
  </div>;
}
