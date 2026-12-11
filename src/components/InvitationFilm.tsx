"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiHeart, FiPause, FiPlay } from "react-icons/fi";
import { mediaPath } from "@/lib/media";
import type { WeddingPageData } from "@/lib/types";

export function InvitationFilm({ wedding, locale = "EN", opening = false, active = true, onComplete, onReveal, label = "Open our invitation" }: {
  wedding: WeddingPageData; locale?: "EN" | "SI"; opening?: boolean; active?: boolean; onComplete?: () => void; onReveal?: () => void; label?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishing = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [portrait, setPortrait] = useState(true);
  const [still, setStill] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const prefix = opening ? "opening" : "hero";
  const orientation = portrait ? "Portrait" : "Landscape";
  const bundledVideo = !opening && portrait ? "/art/films/hero-portrait-mobile.mp4" : `/art/films/${prefix}-${orientation.toLowerCase()}.mp4`;
  const src = mediaPath(wedding[`${prefix}${orientation}VideoKey`]) || bundledVideo;
  const poster = mediaPath(wedding[`${prefix}${orientation}PosterKey`]) || `/art/films/${prefix}-${orientation.toLowerCase()}.webp`;
  const done = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (opening) ref.current?.pause();
    onReveal?.();
    setLeaving(true);
    if (opening && reducedMotion) onComplete?.();
    else exitTimer.current = setTimeout(() => onComplete?.(), 400);
  }, [onComplete, onReveal, opening, reducedMotion]);

  useEffect(() => {
    const query = matchMedia("(max-width: 700px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection;
    const update = () => {
      setPortrait(query.matches);
      setReducedMotion(motion.matches);
      setStill(motion.matches || Boolean(connection?.saveData) || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? ""));
    };
    update();
    query.addEventListener("change", update);
    motion.addEventListener("change", update);
    connection?.addEventListener("change", update);
    return () => { connection?.removeEventListener("change", update); query.removeEventListener("change", update); motion.removeEventListener("change", update); if (timer.current) clearTimeout(timer.current); if (exitTimer.current) clearTimeout(exitTimer.current); };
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

  useEffect(() => {
    if (!opening || !started || finishing.current) return;
    if (reducedMotion) { done(); return; }
    // A poster completes the same reveal when playback is unavailable. A stalled
    // connection must never trap the guest behind the opening screen.
    timer.current = setTimeout(done, still || failed ? 2200 : 14000);
    const video = ref.current;
    if (video && !still && !failed) {
      void video.play().catch(() => setFailed(true));
    }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [opening, started, still, failed, reducedMotion, done]);

  function openLetter() {
    if (started || finishing.current) return;
    if (reducedMotion) { done(); return; }
    setStarted(true);
  }

  if (opening) {
    const couple = wedding.translations[locale];

    return <div className={`film-cover letter-cover${started ? " letter-cover-started" : ""}${leaving ? " film-leaving" : ""}`}>
      <div className="letter-cover-florals" aria-hidden="true" />
      <div className="letter-window-video letter-window-poster" style={{ backgroundImage: `url("${poster}")` }} aria-hidden="true" />
      {started && !still && !failed && <video
        className="letter-window-video"
        ref={ref}
        src={src}
        poster={poster || undefined}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        onEnded={done}
        onError={() => setFailed(true)}
      />}
      <div className="letter-shutters" aria-hidden="true"><span /><span /></div>
      <div className="letter-window-frame" aria-hidden="true" />
      <div className="letter-reveal-light" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i /><i />
      </div>
      <div className="letter-cover-glow" aria-hidden="true" />
      <div className="letter-cover-content">
        <button
          className={`letter-envelope${started ? " letter-envelope-opening" : ""}`}
          type="button"
          onClick={openLetter}
          disabled={started}
          aria-label={`${label}: ${couple.brideName} and ${couple.groomName}`}
          aria-expanded={started}
        >
          <span className="letter-envelope-back" />
          <span className="letter-envelope-insert" aria-hidden="true">
            <span className="letter-insert-monogram">{couple.brideName.trim().slice(0, 1)}<i>&amp;</i>{couple.groomName.trim().slice(0, 1)}</span>
            <span className="letter-insert-rule" />
            <span className="letter-insert-rose" />
          </span>
          <span className="letter-envelope-pocket" />
          <span className="letter-envelope-flap" />
          <span className="letter-wax-seal"><FiHeart aria-hidden /></span>
        </button>
        {!started && <p className="letter-opening-prompt">{locale === "SI" ? "ආරාධනා පත්‍රය විවෘත කරන්න" : "Tap the letter to open"}</p>}
      </div>
    </div>;
  }

  return <div className="hero-film">
    <div className="film-scenery" style={poster ? { backgroundImage: `url("${poster}")` } : undefined} />
    {src && !still && !failed && active && <video key={src} ref={ref} src={src} poster={poster || undefined} muted playsInline loop preload="none" aria-hidden="true"
      onError={() => setFailed(true)} />}
    {src && !still && !failed && active && <button className="film-control" onClick={() => setPaused(!paused)} aria-label={paused ? "Play garden film" : "Pause garden film"}>{paused ? <FiPlay /> : <FiPause />}</button>}
  </div>;
}
