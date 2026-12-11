"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { mediaPath } from "@/lib/media";
import type { WeddingPageData } from "@/lib/types";

const DEFAULT_STAGE = "/art/story/wedding-stage.webp";

export function CoupleScrollScene({ wedding, children, active }: { wedding: WeddingPageData; children: ReactNode; active: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const [portrait, setPortrait] = useState(false);

  useEffect(() => {
    const narrow = matchMedia("(max-width: 700px)");
    const update = () => setPortrait(narrow.matches);
    update();
    narrow.addEventListener("change", update);
    return () => narrow.removeEventListener("change", update);
  }, []);

  const stageKey = portrait ? wedding.couplePortraitPosterKey : wedding.coupleLandscapePosterKey;
  const stageImage = mediaPath(stageKey) || DEFAULT_STAGE;

  useEffect(() => {
    if (!active) return;
    const section = sectionRef.current;
    if (!section) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const distance = Math.max(section.offsetHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, -section.getBoundingClientRect().top / distance));
      const stageProgress = Math.min(1, progress / 0.73);
      const reveal = Math.max(0, Math.min(1, (progress - 0.73) / 0.23));
      const copyVisible = motion.matches || reveal > 0.55;
      section.classList.toggle("couple-copy-visible", copyVisible);
      if (copyRef.current) {
        copyRef.current.inert = !copyVisible;
        copyRef.current.setAttribute("aria-hidden", String(!copyVisible));
      }
      section.style.setProperty("--stage-progress", stageProgress.toFixed(3));
      section.style.setProperty("--stage-scale", (1 + stageProgress * 0.04).toFixed(3));
      section.style.setProperty("--couple-scale", (0.96 + stageProgress * 0.04).toFixed(3));
      section.style.setProperty("--couple-lift", `${Math.round((1 - stageProgress) * 14)}px`);
      section.style.setProperty("--hero-reveal", (motion.matches ? 1 : reveal).toFixed(3));
      section.style.setProperty("--stage-blur", `${Math.round((motion.matches ? 1 : reveal) * 8)}px`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    motion.addEventListener("change", schedule);
    update();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
    };
  }, [active]);

  return <section className="hero-section couple-scroll-scene" id="home" ref={sectionRef}>
    <div className="couple-scroll-stage">
      <div className="couple-stage-art" aria-hidden="true">
        <div className="couple-stage-sky" />
        <div className="couple-stage-arch-frame">
          <Image className="couple-stage-arch" src={stageImage} alt="" fill unoptimized loading="eager" sizes="100vw" />
        </div>
        <div className="couple-stage-couple">
          <Image className="couple-stage-bride" src="/art/story/bride-standing.webp" alt="" width={744} height={1258} unoptimized loading="eager" sizes="(max-width: 700px) 44vw, 25vw" />
          <Image className="couple-stage-groom" src="/art/story/groom-standing.webp" alt="" width={500} height={1553} unoptimized loading="eager" sizes="(max-width: 700px) 30vw, 17vw" />
        </div>
      </div>
      <div className="couple-stage-wash" aria-hidden="true" />
      <div className="couple-stage-copy" ref={copyRef} inert aria-hidden="true">{children}</div>
      <div className="couple-stage-cue" aria-hidden="true"><span /> Scroll to enter our story</div>
    </div>
  </section>;
}
