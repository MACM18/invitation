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
  const heroPrefetchKey = useRef("");
  const [portrait, setPortrait] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [artworkReady, setArtworkReady] = useState(false);
  const [loadedMedia, setLoadedMedia] = useState<Record<string, boolean>>({});
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [loadingScreenDismissed, setLoadingScreenDismissed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [useBundled, setUseBundled] = useState(false);
  const prefix = opening ? "opening" : "hero";
  const orientation = portrait ? "Portrait" : "Landscape";
  const bundledFilmName = opening
    ? (portrait ? "opening-portrait-mobile" : "opening-landscape")
    : portrait
      ? "hero-portrait-mobile-lite-pingpong"
      : "hero-landscape-pingpong";
  const bundledVideo = `/api/films/${bundledFilmName}`;
  const customVideo = mediaPath(wedding[`${prefix}${orientation}VideoKey`]);
  const src = (!useBundled && customVideo) || bundledVideo;
  const poster = mediaPath(wedding[`${prefix}${orientation}PosterKey`]) || `/art/films/${prefix}-${orientation.toLowerCase()}.webp`;
  const heroPoster = mediaPath(wedding[`hero${orientation}PosterKey`]) || `/art/films/hero-${orientation.toLowerCase()}.webp`;
  const heroVideo = mediaPath(wedding[`hero${orientation}VideoKey`]) || `/api/films/${portrait ? "hero-portrait-mobile-lite-pingpong" : "hero-landscape-pingpong"}`;
  const mediaKey = src;
  const markMediaReady = useCallback((key: string, media: string) => setLoadedMedia((previous) => ({ ...previous, [`${key}:${media}`]: true })), []);
  const openingVideoBytesReady = Boolean(loadedMedia[`${mediaKey}:opening-bytes`]);
  const openingFilmReady = Boolean(loadedMedia[`${mediaKey}:opening-film`]);
  const [openingPosterVisible, setOpeningPosterVisible] = useState(false);
  const showOpeningPoster = useCallback(() => setOpeningPosterVisible(true), []);
  const entranceMediaReady = configured && (portrait || (artworkReady && (failed || (openingVideoBytesReady && openingFilmReady))));
  const entrance = useEntrancePlayback({ videoRef: ref, enabled: opening, canPlay: configured && !failed && (portrait || (openingVideoBytesReady && openingFilmReady)), reducedMotion, src, onPrepare, onReveal, onComplete, onFallback: showOpeningPoster });
  const { started, leaving, paused: entrancePaused, fallback: entranceFallback } = entrance;

  const mediaFailed = useCallback(() => {
    if (customVideo && !useBundled) setUseBundled(true);
    else {
      setFailed(true);
      if (opening) setOpeningPosterVisible(true);
      if (opening) entranceFallback();
    }
  }, [customVideo, entranceFallback, opening, useBundled]);

  useEffect(() => {
    const query = matchMedia("(max-width: 700px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (!opening || !entrance.startedRef.current) setPortrait(query.matches);
      setConfigured(true);
      setReducedMotion(motion.matches);
    };
    update();
    query.addEventListener("change", update);
    motion.addEventListener("change", update);
    return () => { query.removeEventListener("change", update); motion.removeEventListener("change", update); };
  }, [opening, entrance.startedRef]);

  useEffect(() => {
    // Mobile streams the smaller clip through the video element. Waiting for a
    // separate full-file fetch kept the envelope behind the loading screen.
    if (!opening || !configured || portrait) return;
    const currentKey = mediaKey;

    const controller = new AbortController();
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
        // Let the video element make its own request after a failed warm-up.
        // The entrance is only considered ready after it reports canplay.
        if (!controller.signal.aborted) markMediaReady(currentKey, media);
      }
    };
    void warmVideo(src, "opening-bytes");
    return () => controller.abort();
  }, [configured, markMediaReady, opening, portrait, mediaKey, src]);

  useEffect(() => {
    if (!opening || !configured || !entranceMediaReady || (portrait && (!started || !openingFilmReady))) return;
    const key = JSON.stringify([heroPoster, heroVideo]);
    if (heroPrefetchKey.current === key) return;
    heroPrefetchKey.current = key;

    const image = new window.Image();
    image.fetchPriority = "low";
    image.src = heroPoster;

    void fetch(heroVideo, { cache: "force-cache", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return;
        if (!response.body) { await response.arrayBuffer(); return; }
        const reader = response.body.getReader();
        try {
          while (!(await reader.read()).done) { /* consume to populate the browser cache */ }
        } finally {
          reader.releaseLock();
        }
      })
      .catch(() => { /* the hero video can load normally when its section appears */ });
  }, [configured, entranceMediaReady, heroPoster, heroVideo, opening, openingFilmReady, portrait, started]);

  useEffect(() => {
    if (!opening || !configured || portrait || entranceMediaReady) return;
    const timer = window.setTimeout(mediaFailed, 30_000);
    return () => window.clearTimeout(timer);
  }, [configured, entranceMediaReady, mediaFailed, opening, portrait]);

  useEffect(() => {
    if (entranceMediaReady && !portrait) onPrepare?.();
  }, [entranceMediaReady, onPrepare, portrait]);

  useEffect(() => {
    if (!entranceMediaReady || portrait) return;
    const timer = window.setTimeout(() => setLoadingScreenDismissed(true), 500);
    return () => window.clearTimeout(timer);
  }, [entranceMediaReady, portrait]);

  const openEnvelope = () => {
    // Prepare the inside page during the envelope animation, after the mobile
    // opening clip has had first claim on the network.
    if (portrait) onPrepare?.();
    entrance.open();
  };

  useEffect(() => {
    const video = ref.current;
    if (!video || opening || !active || failed) return;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && !paused) void video.play().catch(() => setPaused(true));
      else video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: .15 });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); video.pause(); };
  }, [active, opening, paused, src, failed]);

  if (opening) {
    const couple = wedding.translations[locale];
    const openingFilmProgress = failed ? 1 : Math.max(downloadProgress[`${mediaKey}:opening-bytes`] || 0, Number(openingVideoBytesReady || openingFilmReady));
    const loadingProgress = Math.round(Number(artworkReady) * 30 + openingFilmProgress * 70);

    return <div className={`film-cover letter-cover${started ? " letter-cover-started" : ""}${entrance.visible ? " letter-cover-film-visible" : ""}${openingPosterVisible ? " letter-cover-poster-visible" : ""}${entrancePaused ? " letter-cover-paused" : ""}${leaving ? " film-leaving" : ""}`}>
      <div className={`letter-cover-florals${artworkReady ? " is-ready" : ""}`} aria-hidden="true">
        <Image className="letter-cover-art" src={openingRoses} alt="" preload unoptimized
          sizes="(max-width: 1028px) 105vw, 1080px" onLoad={() => setArtworkReady(true)} onError={() => setArtworkReady(true)} />
      </div>
      {configured && !failed && <video
        className="letter-window-video"
        ref={ref}
        src={portrait || openingVideoBytesReady ? src : undefined}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        onCanPlay={() => markMediaReady(mediaKey, "opening-film")}
        onPlaying={entrance.onPlaying}
        onTimeUpdate={entrance.onTimeUpdate}
        onEnded={entrance.done}
        onError={mediaFailed}
      />}
      {openingPosterVisible && <Image className="letter-window-poster" src={poster} alt="" fill unoptimized sizes="100vw" />}
      {(!configured || (!portrait && (!entranceMediaReady || !loadingScreenDismissed))) && <div className={`letter-loading-screen${entranceMediaReady ? " is-complete" : ""}`} role="status" aria-live="polite" aria-label={locale === "SI" ? "ආරාධනය සූදානම් කරමින්" : "Preparing your invitation"}>
        <div className="letter-loading-wash" aria-hidden="true" />
        <div className="letter-loading-bloom" aria-hidden="true">
          <svg className="letter-loading-vine" viewBox="0 0 360 300">
            <g className="letter-loading-vine-side">
              <path className="letter-loading-stem" pathLength="1" d="M170 270C140 245 108 232 92 204C71 168 82 130 103 99C120 75 143 60 163 53" />
              <path className="letter-loading-leaf leaf-one" d="M107 216C84 219 69 207 68 188C87 187 102 196 107 216Z" />
              <path className="letter-loading-leaf leaf-two" d="M87 172C64 166 55 150 62 132C81 138 91 152 87 172Z" />
              <path className="letter-loading-leaf leaf-three" d="M95 119C78 104 78 86 91 73C106 88 108 105 95 119Z" />
              <path className="letter-loading-leaf leaf-four" d="M128 78C119 58 127 43 145 37C152 57 146 72 128 78Z" />
              <path className="letter-loading-vein" d="M104 213L75 193M85 167L65 139M94 114L88 82M130 74L141 45" />
            </g>
            <g className="letter-loading-vine-side" transform="translate(360 0) scale(-1 1)">
              <path className="letter-loading-stem" pathLength="1" d="M170 270C140 245 108 232 92 204C71 168 82 130 103 99C120 75 143 60 163 53" />
              <path className="letter-loading-leaf leaf-one" d="M107 216C84 219 69 207 68 188C87 187 102 196 107 216Z" />
              <path className="letter-loading-leaf leaf-two" d="M87 172C64 166 55 150 62 132C81 138 91 152 87 172Z" />
              <path className="letter-loading-leaf leaf-three" d="M95 119C78 104 78 86 91 73C106 88 108 105 95 119Z" />
              <path className="letter-loading-leaf leaf-four" d="M128 78C119 58 127 43 145 37C152 57 146 72 128 78Z" />
              <path className="letter-loading-vein" d="M104 213L75 193M85 167L65 139M94 114L88 82M130 74L141 45" />
            </g>
          </svg>
          <span className="letter-loading-halo letter-loading-halo-one" />
          <span className="letter-loading-halo letter-loading-halo-two" />
          <Image className="letter-loading-heart" src="/art/rose-heart.webp" width={1312} height={1199} sizes="(max-width: 500px) 118px, 150px" loading="lazy" alt="" />
          <i className="letter-loading-petal petal-one" />
          <i className="letter-loading-petal petal-two" />
          <i className="letter-loading-petal petal-three" />
        </div>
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
          onClick={openEnvelope}
          disabled={started || !entranceMediaReady}
          aria-label={`${label}: ${couple.groomName} and ${couple.brideName}`}
          aria-expanded={started}
        >
          <span className="letter-envelope-back" />
          <span className="letter-envelope-pocket" />
          <span className="letter-envelope-flap" />
          <svg className="letter-envelope-trace" viewBox="0 0 470 300" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="letter-stem-light" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#394d38" /><stop offset=".42" stopColor="#718451" /><stop offset=".72" stopColor="#4c6544" /><stop offset="1" stopColor="#8b8758" /></linearGradient>
              <linearGradient id="letter-leaf-light" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#a8ad72" /><stop offset=".34" stopColor="#6f8753" /><stop offset=".72" stopColor="#496344" /><stop offset="1" stopColor="#a28f5b" /></linearGradient>
              <linearGradient id="letter-rose-petal" x1=".15" y1="0" x2=".85" y2="1"><stop stopColor="#e87978" /><stop offset=".32" stopColor="#bd3c52" /><stop offset=".7" stopColor="#851f3b" /><stop offset="1" stopColor="#51172d" /></linearGradient>
              <linearGradient id="letter-rose-shadow" x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#b84255" /><stop offset=".45" stopColor="#7f1b36" /><stop offset="1" stopColor="#42142a" /></linearGradient>
              <radialGradient id="letter-rose-heart" cx="35%" cy="28%"><stop stopColor="#f4d28a" /><stop offset=".45" stopColor="#d29b55" /><stop offset="1" stopColor="#80412f" /></radialGradient>
            </defs>
            <path className="letter-trace-halo" pathLength="1" d="M235 158C211 143 200 132 187 122C170 109 148 116 140 99C132 82 150 74 140 61C130 48 108 48 99 33C89 17 70 16 57 21C39 27 24 18 7 6" />
            <path className="letter-trace-halo" pathLength="1" d="M235 158C259 143 270 132 283 122C300 109 322 116 330 99C338 82 320 74 330 61C340 48 362 48 371 33C381 17 400 16 413 21C431 27 446 18 463 6" />
            <path className="letter-trace-stem" pathLength="1" d="M235 158C211 143 200 132 187 122C170 109 148 116 140 99C132 82 150 74 140 61C130 48 108 48 99 33C89 17 70 16 57 21C39 27 24 18 7 6" />
            <path className="letter-trace-stem" pathLength="1" d="M235 158C259 143 270 132 283 122C300 109 322 116 330 99C338 82 320 74 330 61C340 48 362 48 371 33C381 17 400 16 413 21C431 27 446 18 463 6" />
            <path className="letter-trace-stem-highlight" pathLength="1" d="M235 157C211 142 200 131 187 121C170 108 148 115 140 98C132 81 150 73 140 60C130 47 108 47 99 32C89 16 70 15 57 20C39 26 24 17 7 5" />
            <path className="letter-trace-stem-highlight" pathLength="1" d="M235 157C259 142 270 131 283 121C300 108 322 115 330 98C338 81 320 73 330 60C340 47 362 47 371 32C381 16 400 15 413 20C431 26 446 17 463 5" />
            <g className="letter-trace-florals">
              <path className="letter-trace-branch branch-one" pathLength="1" d="M194 127C181 127 171 121 164 111M281 127C294 127 304 121 311 111" />
              <path className="letter-trace-branch branch-two" pathLength="1" d="M145 102C128 106 117 99 111 87M325 102C342 106 353 99 359 87" />
              <path className="letter-trace-branch branch-three" pathLength="1" d="M139 67C122 70 112 62 108 51M331 67C348 70 358 62 362 51" />
              <g className="letter-trace-sprig sprig-one" transform="translate(187 123) rotate(-23)">
                <path className="letter-trace-leaf" d="M0 0C-8-17-22-22-34-16C-31-3-17 5 0 0Z" /><path className="letter-trace-leaf" d="M0 0C7-19 20-24 32-19C29-5 16 4 0 0Z" /><path className="letter-trace-leaf-vein" d="M0 0C-12-8-22-13-31-15M-10-6l-2-8m-8 3-3-6M0 0C10-8 20-15 29-18M9-7l1-8m8 3 3-7" />
              </g>
              <g className="letter-trace-sprig sprig-two" transform="translate(154 107) rotate(-12)">
                <path className="letter-trace-leaf" d="M0 0C-9-19-23-24-35-18C-31-5-17 4 0 0Z" /><path className="letter-trace-leaf" d="M0 0C8-18 21-23 33-17C29-4 16 4 0 0Z" /><path className="letter-trace-leaf-vein" d="M0 0C-13-9-23-14-32-17M-11-7l-2-8m-8 3-3-7M0 0C11-8 21-14 30-16M10-7l2-8m7 2 3-6" />
              </g>
              <g className="letter-trace-sprig sprig-three" transform="translate(138 67) rotate(-19) scale(.9)">
                <path className="letter-trace-leaf" d="M0 0C-8-18-21-23-33-17C-29-4-16 5 0 0Z" /><path className="letter-trace-leaf" d="M0 0C8-18 21-23 33-17C29-4 16 5 0 0Z" /><path className="letter-trace-leaf-vein" d="M0 0C-12-9-22-14-30-16M-9-7l-2-8m-7 3-3-6M0 0C10-8 20-14 30-16M9-7l2-8m7 2 3-6" />
              </g>
              <g className="letter-trace-sprig sprig-four" transform="translate(283 123) rotate(23)">
                <path className="letter-trace-leaf" d="M0 0C-8-17-22-22-34-16C-31-3-17 5 0 0Z" /><path className="letter-trace-leaf" d="M0 0C7-19 20-24 32-19C29-5 16 4 0 0Z" /><path className="letter-trace-leaf-vein" d="M0 0C-12-8-22-13-31-15M-10-6l-2-8m-8 3-3-6M0 0C10-8 20-15 29-18M9-7l1-8m8 3 3-7" />
              </g>
              <g className="letter-trace-sprig sprig-five" transform="translate(316 107) rotate(12)">
                <path className="letter-trace-leaf" d="M0 0C-9-19-23-24-35-18C-31-5-17 4 0 0Z" /><path className="letter-trace-leaf" d="M0 0C8-18 21-23 33-17C29-4 16 4 0 0Z" /><path className="letter-trace-leaf-vein" d="M0 0C-13-9-23-14-32-17M-11-7l-2-8m-8 3-3-7M0 0C11-8 21-14 30-16M10-7l2-8m7 2 3-6" />
              </g>
              <g className="letter-trace-sprig sprig-six" transform="translate(332 67) rotate(19) scale(.9)">
                <path className="letter-trace-leaf" d="M0 0C-8-18-21-23-33-17C-29-4-16 5 0 0Z" /><path className="letter-trace-leaf" d="M0 0C8-18 21-23 33-17C29-4 16 5 0 0Z" /><path className="letter-trace-leaf-vein" d="M0 0C-12-9-22-14-30-16M-9-7l-2-8m-7 3-3-6M0 0C10-8 20-14 30-16M9-7l2-8m7 2 3-6" />
              </g>
              <g className="letter-trace-flower flower-one" transform="translate(174 111) rotate(-15)">
                <path className="rose-calyx" d="M0 8C-11 3-15-4-12-7C-7-7-3-3 0 1C4-7 9-9 12-5C12 0 7 6 0 8Z" />
                <g className="letter-flower-open"><ellipse className="rose-petal petal-back" cy="-7" rx="8" ry="11" /><ellipse className="rose-petal" cx="7" cy="-3" rx="8" ry="11" transform="rotate(72 7 -3)" /><ellipse className="rose-petal" cx="5" cy="6" rx="8" ry="11" transform="rotate(144 5 6)" /><ellipse className="rose-petal" cx="-5" cy="6" rx="8" ry="11" transform="rotate(216 -5 6)" /><ellipse className="rose-petal" cx="-7" cy="-3" rx="8" ry="11" transform="rotate(288 -7 -3)" /><g className="rose-layer rose-middle"><ellipse className="rose-petal" cy="-3" rx="5.6" ry="7.4" /><ellipse className="rose-petal petal-back" cx="4" cy="1" rx="5.6" ry="7.4" transform="rotate(80 4 1)" /><ellipse className="rose-petal" cx="-4" cy="1" rx="5.6" ry="7.4" transform="rotate(-80 -4 1)" /></g><g className="rose-layer rose-core"><path className="rose-core-petal" d="M0 4C-7 1-6-5-2-7C1-9 4-6 2-3C7-5 9 0 6 3C4 5 2 5 0 4Z" /><path className="rose-core-glint" d="M-2-3C-1-5 2-5 3-3" /></g><circle className="rose-center" r="2.1" /></g>
              </g>
              <g className="letter-trace-flower flower-two" transform="translate(296 111) rotate(15)">
                <path className="rose-calyx" d="M0 8C-11 3-15-4-12-7C-7-7-3-3 0 1C4-7 9-9 12-5C12 0 7 6 0 8Z" />
                <g className="letter-flower-open"><ellipse className="rose-petal petal-back" cy="-7" rx="8" ry="11" /><ellipse className="rose-petal" cx="7" cy="-3" rx="8" ry="11" transform="rotate(72 7 -3)" /><ellipse className="rose-petal" cx="5" cy="6" rx="8" ry="11" transform="rotate(144 5 6)" /><ellipse className="rose-petal" cx="-5" cy="6" rx="8" ry="11" transform="rotate(216 -5 6)" /><ellipse className="rose-petal" cx="-7" cy="-3" rx="8" ry="11" transform="rotate(288 -7 -3)" /><g className="rose-layer rose-middle"><ellipse className="rose-petal" cy="-3" rx="5.6" ry="7.4" /><ellipse className="rose-petal petal-back" cx="4" cy="1" rx="5.6" ry="7.4" transform="rotate(80 4 1)" /><ellipse className="rose-petal" cx="-4" cy="1" rx="5.6" ry="7.4" transform="rotate(-80 -4 1)" /></g><g className="rose-layer rose-core"><path className="rose-core-petal" d="M0 4C-7 1-6-5-2-7C1-9 4-6 2-3C7-5 9 0 6 3C4 5 2 5 0 4Z" /><path className="rose-core-glint" d="M-2-3C-1-5 2-5 3-3" /></g><circle className="rose-center" r="2.1" /></g>
              </g>
              <g className="letter-trace-flower flower-three" transform="translate(80 38) scale(.72)">
                <path className="rose-calyx" d="M0 8C-11 3-15-4-12-7C-7-7-3-3 0 1C4-7 9-9 12-5C12 0 7 6 0 8Z" />
                <g className="letter-flower-open"><ellipse className="rose-petal petal-back" cy="-7" rx="7" ry="9" /><ellipse className="rose-petal" cx="6" cy="-3" rx="7" ry="9" transform="rotate(72 6 -3)" /><ellipse className="rose-petal" cx="4" cy="5" rx="7" ry="9" transform="rotate(144 4 5)" /><ellipse className="rose-petal" cx="-4" cy="5" rx="7" ry="9" transform="rotate(216 -4 5)" /><ellipse className="rose-petal" cx="-6" cy="-3" rx="7" ry="9" transform="rotate(288 -6 -3)" /><g className="rose-layer rose-middle"><ellipse className="rose-petal" cy="-3" rx="5" ry="6.5" /><ellipse className="rose-petal petal-back" cx="3.5" cy="1" rx="5" ry="6.5" transform="rotate(80 3.5 1)" /><ellipse className="rose-petal" cx="-3.5" cy="1" rx="5" ry="6.5" transform="rotate(-80 -3.5 1)" /></g><g className="rose-layer rose-core"><path className="rose-core-petal" d="M0 4C-7 1-6-5-2-7C1-9 4-6 2-3C7-5 9 0 6 3C4 5 2 5 0 4Z" /><path className="rose-core-glint" d="M-2-3C-1-5 2-5 3-3" /></g><circle className="rose-center" r="1.9" /></g>
              </g>
              <g className="letter-trace-flower flower-four" transform="translate(390 38) scale(.72)">
                <path className="rose-calyx" d="M0 8C-11 3-15-4-12-7C-7-7-3-3 0 1C4-7 9-9 12-5C12 0 7 6 0 8Z" />
                <g className="letter-flower-open"><ellipse className="rose-petal petal-back" cy="-7" rx="7" ry="9" /><ellipse className="rose-petal" cx="6" cy="-3" rx="7" ry="9" transform="rotate(72 6 -3)" /><ellipse className="rose-petal" cx="4" cy="5" rx="7" ry="9" transform="rotate(144 4 5)" /><ellipse className="rose-petal" cx="-4" cy="5" rx="7" ry="9" transform="rotate(216 -4 5)" /><ellipse className="rose-petal" cx="-6" cy="-3" rx="7" ry="9" transform="rotate(288 -6 -3)" /><g className="rose-layer rose-middle"><ellipse className="rose-petal" cy="-3" rx="5" ry="6.5" /><ellipse className="rose-petal petal-back" cx="3.5" cy="1" rx="5" ry="6.5" transform="rotate(80 3.5 1)" /><ellipse className="rose-petal" cx="-3.5" cy="1" rx="5" ry="6.5" transform="rotate(-80 -3.5 1)" /></g><g className="rose-layer rose-core"><path className="rose-core-petal" d="M0 4C-7 1-6-5-2-7C1-9 4-6 2-3C7-5 9 0 6 3C4 5 2 5 0 4Z" /><path className="rose-core-glint" d="M-2-3C-1-5 2-5 3-3" /></g><circle className="rose-center" r="1.9" /></g>
              </g>
              <path className="letter-trace-tendril tendril-one" pathLength="1" d="M161 105C146 95 146 81 156 75C166 69 174 78 167 85C162 90 155 84 159 80M309 105C324 95 324 81 314 75C304 69 296 78 303 85C308 90 315 84 311 80" />
              <path className="letter-trace-tendril tendril-two" pathLength="1" d="M118 54C103 45 102 34 111 30C120 26 126 34 120 39C116 43 111 38 114 35M352 54C367 45 368 34 359 30C350 26 344 34 350 39C354 43 359 38 356 35" />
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
    {src && !failed && active && <video key={src} ref={ref} src={src} poster={poster || undefined} autoPlay muted playsInline loop preload="auto" aria-hidden="true"
      onError={mediaFailed} />}
    {src && !failed && active && <button className="film-control" onClick={() => setPaused(!paused)} aria-label={paused ? "Play garden film" : "Pause garden film"}>{paused ? <FiPlay /> : <FiPause />}</button>}
  </div>;
}
