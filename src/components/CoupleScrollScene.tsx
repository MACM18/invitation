"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { mediaPath } from "@/lib/media";
import type { WeddingPageData } from "@/lib/types";

const FIRST_POSTER = "/art/films/new-couple-first.webp";
const LAST_POSTER = "/art/films/new-couple-last.webp";
const FILM_DURATION = 7.04;

export function CoupleScrollScene({ wedding, children, active }: { wedding: WeddingPageData; children: ReactNode; active: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const backdropVideoRef = useRef<HTMLVideoElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const targetTime = useRef(0);
  const [portrait, setPortrait] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failedSource, setFailedSource] = useState("");
  const [useBundled, setUseBundled] = useState(false);

  useEffect(() => {
    const narrow = matchMedia("(max-width: 700px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setPortrait(narrow.matches);
      setDesktop(!narrow.matches);
      setReducedMotion(motion.matches);
    };
    update();
    narrow.addEventListener("change", update);
    motion.addEventListener("change", update);
    return () => { narrow.removeEventListener("change", update); motion.removeEventListener("change", update); };
  }, []);

  const customVideo = mediaPath(portrait ? wedding.couplePortraitVideoKey : wedding.coupleLandscapeVideoKey);
  const videoSrc = (!useBundled && customVideo) || `/api/films/new-couple-${portrait ? "mobile" : "desktop"}`;
  const failed = failedSource === videoSrc;
  const customPoster = mediaPath(portrait ? wedding.couplePortraitPosterKey : wedding.coupleLandscapePosterKey);
  const poster = customPoster || FIRST_POSTER;

  useEffect(() => {
    if (!active) return;
    const section = sectionRef.current;
    if (!section) return;
    const video = videoRef.current;
    const backdropVideo = backdropVideoRef.current;
    const videos = [video, backdropVideo].filter((item): item is HTMLVideoElement => Boolean(item));
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const seek = () => {
      if (document.hidden) return;
      for (const currentVideo of videos) {
        if (currentVideo.readyState < 1 || currentVideo.seeking) continue;
        const duration = Number.isFinite(currentVideo.duration) && currentVideo.duration > 0 ? currentVideo.duration : FILM_DURATION;
        const next = Math.min(targetTime.current, Math.max(0, duration - 0.04));
        if (Math.abs(currentVideo.currentTime - next) > 0.035) currentVideo.currentTime = next;
      }
    };
    const update = () => {
      frame = 0;
      const distance = Math.max(section.offsetHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, -section.getBoundingClientRect().top / distance));
      const filmProgress = Math.min(1, progress / 0.73);
      const reveal = Math.max(0, Math.min(1, (progress - 0.73) / 0.23));
      const copyVisible = motion.matches || reveal > 0.55;
      section.classList.toggle("couple-copy-visible", copyVisible);
      if (copyRef.current) {
        copyRef.current.inert = !copyVisible;
        copyRef.current.setAttribute("aria-hidden", String(!copyVisible));
      }
      section.style.setProperty("--film-progress", filmProgress.toFixed(3));
      section.style.setProperty("--hero-reveal", (motion.matches ? 1 : reveal).toFixed(3));
      section.style.setProperty("--film-blur", `${Math.round((motion.matches ? 1 : reveal) * 10)}px`);
      const knownDuration = videos.find((currentVideo) => Number.isFinite(currentVideo.duration) && currentVideo.duration > 0)?.duration;
      const duration = knownDuration || FILM_DURATION;
      targetTime.current = (motion.matches ? 1 : filmProgress) * duration;
      seek();
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onVisibility = () => { if (!document.hidden) schedule(); };
    for (const currentVideo of videos) {
      currentVideo.pause();
      currentVideo.addEventListener("loadedmetadata", schedule);
      currentVideo.addEventListener("seeked", seek);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", schedule);
    update();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      for (const currentVideo of videos) {
        currentVideo.removeEventListener("loadedmetadata", schedule);
        currentVideo.removeEventListener("seeked", seek);
      }
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", schedule);
    };
  }, [active, desktop, videoSrc]);

  return <section className={`hero-section couple-scroll-scene${reducedMotion ? " couple-scroll-reduced" : ""}`} id="home" ref={sectionRef}>
    <div className="couple-scroll-stage">
      <div className="couple-film-frame">
        <Image className="couple-film-backdrop-poster" src={poster} alt="" fill unoptimized sizes="100vw" aria-hidden="true" />
        {desktop && !failed && <video key={`backdrop-${videoSrc}`} className="couple-film-backdrop-video" ref={backdropVideoRef} src={videoSrc} poster={poster} muted playsInline preload="metadata" aria-hidden="true" onError={() => { if (customVideo && !useBundled) setUseBundled(true); else setFailedSource(videoSrc); }} />}
        <div className="couple-film-portrait-frame">
          <Image className="couple-film-first" src={poster} alt="" fill unoptimized sizes="(max-width: 700px) 100vw, 56.25svh" aria-hidden="true" />
          <Image className="couple-reduced-poster" src={customPoster || LAST_POSTER} alt="" fill unoptimized sizes="(max-width: 700px) 100vw, 56.25svh" aria-hidden="true" />
          {!failed && <video key={videoSrc} className="couple-film-center-video" ref={videoRef} src={videoSrc} poster={poster} muted playsInline preload="auto" aria-hidden="true" onError={() => { if (customVideo && !useBundled) setUseBundled(true); else setFailedSource(videoSrc); }} />}
          {failed && <Image className="couple-film-last" src={LAST_POSTER} alt="" fill unoptimized sizes="(max-width: 700px) 100vw, 56.25svh" aria-hidden="true" />}
        </div>
      </div>
      <div className="couple-film-wash" aria-hidden="true" />
      <div className="couple-film-copy" ref={copyRef} inert aria-hidden="true">{children}</div>
      <div className="couple-film-cue" aria-hidden="true"><span /> Scroll to enter our story</div>
    </div>
  </section>;
}
