"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import openingRoses from "../../public/art/opening-roses.webp";
import { useEntrancePlayback } from "./useEntrancePlayback";
import { FiHeart, FiPause, FiPlay } from "react-icons/fi";
import { mediaPath } from "@/lib/media";
import type { WeddingPageData } from "@/lib/types";

export function InvitationFilm({ wedding, locale = "EN", opening = false, active = true, onComplete, onReveal, onPrepare, label = "Open our invitation" }: {
  wedding: WeddingPageData; locale?: "EN" | "SI"; opening?: boolean; active?: boolean; onComplete?: () => void; onReveal?: () => void; onPrepare?: () => void; label?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [portrait, setPortrait] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [artworkReady, setArtworkReady] = useState(false);
  const [loadedMedia, setLoadedMedia] = useState<Record<string, boolean>>({});
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [loadingScreenDismissed, setLoadingScreenDismissed] = useState(false);
  const [still, setStill] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [useBundled, setUseBundled] = useState(false);
  const prefix = opening ? "opening" : "hero";
  const orientation = portrait ? "Portrait" : "Landscape";
  const bundledVideo = !opening && portrait ? "/art/films/hero-portrait-mobile.mp4" : `/art/films/${prefix}-${orientation.toLowerCase()}.mp4`;
  const customVideo = mediaPath(wedding[`${prefix}${orientation}VideoKey`]);
  const src = (!useBundled && customVideo) || bundledVideo;
  const poster = mediaPath(wedding[`${prefix}${orientation}PosterKey`]) || `/art/films/${prefix}-${orientation.toLowerCase()}.webp`;
  const heroPoster = mediaPath(wedding[`${"hero"}${orientation}PosterKey`]) || `/art/films/hero-${orientation.toLowerCase()}.webp`;
  const mediaKey = JSON.stringify([src, poster, heroPoster, still]);
  const markMediaReady = useCallback((key: string, media: string) => setLoadedMedia((previous) => ({ ...previous, [`${key}:${media}`]: true })), []);
  const openingPosterReady = Boolean(loadedMedia[`${mediaKey}:opening-poster`]);
  const heroPosterReady = Boolean(loadedMedia[`${mediaKey}:hero-poster`]);
  const openingVideoBytesReady = Boolean(loadedMedia[`${mediaKey}:opening-bytes`]);
  const openingFilmReady = Boolean(loadedMedia[`${mediaKey}:opening-film`]);
  const preloadTimedOut = Boolean(loadedMedia[`${mediaKey}:timeout`]);
  const entranceMediaReady = configured && artworkReady && openingPosterReady && heroPosterReady && (still || preloadTimedOut || (openingVideoBytesReady && openingFilmReady));
  const entrance = useEntrancePlayback({ videoRef: ref, enabled: opening, canPlay: configured && !still && !failed && !preloadTimedOut && openingVideoBytesReady, reducedMotion, src, onPrepare, onReveal, onComplete });
  const { started, leaving } = entrance;

  function mediaFailed() {
    if (customVideo && !useBundled) setUseBundled(true);
    else {
      setFailed(true);
      if (opening) entrance.fallback();
    }
  }

  useEffect(() => {
    const query = matchMedia("(max-width: 700px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection;
    const update = () => {
      if (!opening || !entrance.startedRef.current) setPortrait(query.matches);
      setConfigured(true);
      setReducedMotion(motion.matches);
      setStill(motion.matches || Boolean(connection?.saveData) || (!opening && ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "")));
    };
    update();
    query.addEventListener("change", update);
    motion.addEventListener("change", update);
    connection?.addEventListener("change", update);
    return () => { connection?.removeEventListener("change", update); query.removeEventListener("change", update); motion.removeEventListener("change", update); };
  }, [opening, entrance.startedRef]);

  useEffect(() => {
    if (!opening || !configured) return;
    const currentKey = mediaKey;

    const warmImage = (url: string, media: string) => {
      const image = new window.Image();
      const ready = () => markMediaReady(currentKey, media);
      image.onload = ready;
      image.onerror = ready;
      image.src = url;
      if (image.complete) ready();
    };
    warmImage(poster, "opening-poster");
    warmImage(heroPoster, "hero-poster");

    if (still) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      markMediaReady(currentKey, "timeout");
      controller.abort();
    }, 18000);
    const warmVideo = async (url: string, media: string) => {
      try {
        const response = await fetch(url, { cache: "force-cache", credentials: "same-origin", signal: controller.signal });
        if (!response.ok) throw new Error("The film could not be loaded");
        const total = Number(response.headers.get("content-length")) || 0;
        if (response.body) {
          const reader = response.body.getReader();
          let received = 0;
          while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            received += chunk.value.byteLength;
            const fraction = total ? Math.min(1, received / total) : Math.min(.9, received / 500_000);
            setDownloadProgress((previous) => ({ ...previous, [`${currentKey}:${media}`]: fraction }));
          }
        } else {
          await response.arrayBuffer();
        }
        setDownloadProgress((previous) => ({ ...previous, [`${currentKey}:${media}`]: 1 }));
        markMediaReady(currentKey, media);
      } catch {
        if (!controller.signal.aborted) markMediaReady(currentKey, "timeout");
      }
    };
    void warmVideo(src, "opening-bytes").finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [configured, heroPoster, markMediaReady, opening, poster, mediaKey, src, still]);

  useEffect(() => {
    if (entranceMediaReady) onPrepare?.();
  }, [entranceMediaReady, onPrepare]);

  useEffect(() => {
    if (!opening || !openingVideoBytesReady || openingFilmReady || preloadTimedOut) return;
    const timer = window.setTimeout(() => markMediaReady(mediaKey, "timeout"), 4000);
    return () => window.clearTimeout(timer);
  }, [markMediaReady, mediaKey, opening, openingFilmReady, openingVideoBytesReady, preloadTimedOut]);

  useEffect(() => {
    if (!entranceMediaReady) return;
    const timer = window.setTimeout(() => setLoadingScreenDismissed(true), 500);
    return () => window.clearTimeout(timer);
  }, [entranceMediaReady]);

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

  if (opening) {
    const couple = wedding.translations[locale];
    const openingFilmProgress = still || preloadTimedOut ? 1 : downloadProgress[`${mediaKey}:opening-bytes`] || Number(openingVideoBytesReady || openingFilmReady);
    const loadingProgress = Math.round(Number(artworkReady) * 20 + Number(openingPosterReady) * 20 + openingFilmProgress * 45 + Number(heroPosterReady) * 15);

    return <div className={`film-cover letter-cover${started ? " letter-cover-started" : ""}${entrance.visible ? " letter-cover-film-visible" : ""}${leaving ? " film-leaving" : ""}`}>
      <div className="letter-cover-florals" aria-hidden="true">
        <Image className="letter-cover-art" src={openingRoses} alt="" preload unoptimized
          sizes="(max-width: 1028px) 105vw, 1080px" onLoad={() => setArtworkReady(true)} onError={() => setArtworkReady(true)} />
      </div>
      {started && <div className="letter-window-video letter-window-poster" style={{ backgroundImage: `url("${poster}")` }} aria-hidden="true" />}
      {configured && !still && !failed && <video
        className="letter-window-video"
        ref={ref}
        src={openingVideoBytesReady ? src : undefined}
        poster={started ? poster : undefined}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        onCanPlay={() => markMediaReady(mediaKey, "opening-film")}
        onPlaying={entrance.onPlaying}
        onTimeUpdate={entrance.onTimeUpdate}
        onEnded={entrance.done}
        onError={() => { markMediaReady(mediaKey, "timeout"); mediaFailed(); }}
      />}
      {(!entranceMediaReady || !loadingScreenDismissed) && <div className={`letter-loading-screen${entranceMediaReady ? " is-complete" : ""}`} role="status" aria-live="polite" aria-label={locale === "SI" ? "ආරාධනය සූදානම් කරමින්" : "Preparing your invitation"}>
        <div className="letter-loading-wash" aria-hidden="true" />
        <svg className="letter-loading-ornament" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="48" /><circle cx="60" cy="60" r="39" />
          <path d="M60 97C42 83 32 68 39 52c4-9 15-10 21-2 7-11 20-7 22 3 4 17-10 32-22 44Z" />
          <path d="M60 94V46m0 23c-10-12-18-15-25-15m25 6c9-12 17-15 25-15" />
          <path d="M60 14v8m-4-4h8M17 60h8m70 0h8" />
        </svg>
        <p className="letter-loading-kicker">{locale === "SI" ? "විශේෂ දිනයක් සූදානම් වෙමින්" : "A little moment is being prepared"}</p>
        <p className="letter-loading-title">{locale === "SI" ? "ආරාධනා පත්‍රය සූදානම් කරමින්" : "Preparing your invitation"}</p>
        <div className="letter-loading-track" aria-hidden="true"><span style={{ width: `${loadingProgress}%` }} /></div>
        <span className="letter-loading-caption">{locale === "SI" ? "උද්‍යානය සහ චිත්‍රපටය සූදානම් කරමින්" : "Gathering the garden and its first scene"}</span>
      </div>}
      <div className="letter-reveal-light" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i /><i />
      </div>
      <div className="letter-cover-glow" aria-hidden="true" />
      <div className="letter-cover-content">
        <button
          className={`letter-envelope${started ? " letter-envelope-opening" : ""}`}
          type="button"
          onClick={entrance.open}
          disabled={started || !entranceMediaReady}
          aria-label={`${label}: ${couple.brideName} and ${couple.groomName}`}
          aria-expanded={started}
        >
          <span className="letter-envelope-back" />
          <span className="letter-envelope-pocket" />
          <span className="letter-envelope-flap" />
          <svg className="letter-envelope-trace" viewBox="0 0 470 300" preserveAspectRatio="none" aria-hidden="true">
            <path className="letter-trace-halo" pathLength="1" d="M235 158 L7 6" />
            <path className="letter-trace-halo" pathLength="1" d="M235 158 L463 6" />
            <path className="letter-trace-line" pathLength="1" d="M235 158 L7 6" />
            <path className="letter-trace-line" pathLength="1" d="M235 158 L463 6" />
            <g className="letter-trace-florals">
              <g className="letter-trace-sprig letter-trace-bloom" transform="translate(172 116) rotate(-34)">
                <path className="letter-trace-leaf" d="M1 1C-12-13-25-12-31-7C-25 3-13 8 1 1Z" /><path className="letter-trace-leaf" d="M1 1C12-14 25-13 31-8C25 3 13 8 1 1Z" />
                <g className="letter-trace-rose"><ellipse cy="-5" rx="3.5" ry="4.8" /><ellipse cx="4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(72 4.8 -1.5)" /><ellipse cx="3" cy="4" rx="3.5" ry="4.8" transform="rotate(144 3 4)" /><ellipse cx="-3" cy="4" rx="3.5" ry="4.8" transform="rotate(216 -3 4)" /><ellipse cx="-4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(288 -4.8 -1.5)" /><circle r="2" /></g>
              </g>
              <g className="letter-trace-sprig letter-trace-bloom" transform="translate(106 72) rotate(-34) scale(.82)">
                <path className="letter-trace-leaf" d="M1 1C-12-13-25-12-31-7C-25 3-13 8 1 1Z" /><path className="letter-trace-leaf" d="M1 1C12-14 25-13 31-8C25 3 13 8 1 1Z" />
                <g className="letter-trace-rose"><ellipse cy="-5" rx="3.5" ry="4.8" /><ellipse cx="4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(72 4.8 -1.5)" /><ellipse cx="3" cy="4" rx="3.5" ry="4.8" transform="rotate(144 3 4)" /><ellipse cx="-3" cy="4" rx="3.5" ry="4.8" transform="rotate(216 -3 4)" /><ellipse cx="-4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(288 -4.8 -1.5)" /><circle r="2" /></g>
              </g>
              <g className="letter-trace-sprig letter-trace-bloom" transform="translate(44 31) rotate(-34) scale(.68)">
                <path className="letter-trace-leaf" d="M1 1C-12-13-25-12-31-7C-25 3-13 8 1 1Z" /><path className="letter-trace-leaf" d="M1 1C12-14 25-13 31-8C25 3 13 8 1 1Z" />
                <g className="letter-trace-rose"><ellipse cy="-5" rx="3.5" ry="4.8" /><ellipse cx="4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(72 4.8 -1.5)" /><ellipse cx="3" cy="4" rx="3.5" ry="4.8" transform="rotate(144 3 4)" /><ellipse cx="-3" cy="4" rx="3.5" ry="4.8" transform="rotate(216 -3 4)" /><ellipse cx="-4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(288 -4.8 -1.5)" /><circle r="2" /></g>
              </g>
              <g className="letter-trace-sprig letter-trace-bloom" transform="translate(298 116) rotate(34)">
                <path className="letter-trace-leaf" d="M1 1C-12-13-25-12-31-7C-25 3-13 8 1 1Z" /><path className="letter-trace-leaf" d="M1 1C12-14 25-13 31-8C25 3 13 8 1 1Z" />
                <g className="letter-trace-rose"><ellipse cy="-5" rx="3.5" ry="4.8" /><ellipse cx="4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(72 4.8 -1.5)" /><ellipse cx="3" cy="4" rx="3.5" ry="4.8" transform="rotate(144 3 4)" /><ellipse cx="-3" cy="4" rx="3.5" ry="4.8" transform="rotate(216 -3 4)" /><ellipse cx="-4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(288 -4.8 -1.5)" /><circle r="2" /></g>
              </g>
              <g className="letter-trace-sprig letter-trace-bloom" transform="translate(364 72) rotate(34) scale(.82)">
                <path className="letter-trace-leaf" d="M1 1C-12-13-25-12-31-7C-25 3-13 8 1 1Z" /><path className="letter-trace-leaf" d="M1 1C12-14 25-13 31-8C25 3 13 8 1 1Z" />
                <g className="letter-trace-rose"><ellipse cy="-5" rx="3.5" ry="4.8" /><ellipse cx="4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(72 4.8 -1.5)" /><ellipse cx="3" cy="4" rx="3.5" ry="4.8" transform="rotate(144 3 4)" /><ellipse cx="-3" cy="4" rx="3.5" ry="4.8" transform="rotate(216 -3 4)" /><ellipse cx="-4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(288 -4.8 -1.5)" /><circle r="2" /></g>
              </g>
              <g className="letter-trace-sprig letter-trace-bloom" transform="translate(426 31) rotate(34) scale(.68)">
                <path className="letter-trace-leaf" d="M1 1C-12-13-25-12-31-7C-25 3-13 8 1 1Z" /><path className="letter-trace-leaf" d="M1 1C12-14 25-13 31-8C25 3 13 8 1 1Z" />
                <g className="letter-trace-rose"><ellipse cy="-5" rx="3.5" ry="4.8" /><ellipse cx="4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(72 4.8 -1.5)" /><ellipse cx="3" cy="4" rx="3.5" ry="4.8" transform="rotate(144 3 4)" /><ellipse cx="-3" cy="4" rx="3.5" ry="4.8" transform="rotate(216 -3 4)" /><ellipse cx="-4.8" cy="-1.5" rx="3.5" ry="4.8" transform="rotate(288 -4.8 -1.5)" /><circle r="2" /></g>
              </g>
              <g className="letter-trace-bud-anchor" transform="translate(235 8)"><g className="letter-trace-rose letter-trace-bud"><ellipse cy="-4" rx="3.4" ry="4.5" /><ellipse cx="4" cy="-1.3" rx="3.4" ry="4.5" transform="rotate(72 4 -1.3)" /><ellipse cx="2.5" cy="3.2" rx="3.4" ry="4.5" transform="rotate(144 2.5 3.2)" /><ellipse cx="-2.5" cy="3.2" rx="3.4" ry="4.5" transform="rotate(216 -2.5 3.2)" /><ellipse cx="-4" cy="-1.3" rx="3.4" ry="4.5" transform="rotate(288 -4 -1.3)" /><circle r="2" /></g></g>
            </g>
          </svg>
          <span className="letter-wax-seal"><FiHeart aria-hidden /></span>
        </button>
        {!started && entranceMediaReady && <p className="letter-opening-prompt">{locale === "SI" ? "ආරාධනා පත්‍රය විවෘත කරන්න" : "Tap the letter to open"}</p>}
      </div>
      {started && !entrance.visible && !leaving && <div className="letter-playback-status" role="status">
        {entrance.blocked
          ? <button type="button" className="button" onClick={entrance.play}>{locale === "SI" ? "වීඩියෝව නරඹන්න" : "Play entrance"}</button>
          : <span>{locale === "SI" ? "ආරාධනය විවෘත වෙමින්…" : "Opening your invitation…"}</span>}
      </div>}
    </div>;
  }

  return <div className="hero-film">
    <div className="film-scenery" style={poster ? { backgroundImage: `url("${poster}")` } : undefined} />
    {src && !still && !failed && active && <video key={src} ref={ref} src={src} poster={poster || undefined} muted playsInline loop preload="none" aria-hidden="true"
      onError={mediaFailed} />}
    {src && !still && !failed && active && <button className="film-control" onClick={() => setPaused(!paused)} aria-label={paused ? "Play garden film" : "Pause garden film"}>{paused ? <FiPlay /> : <FiPause />}</button>}
  </div>;
}
