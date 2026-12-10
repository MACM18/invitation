"use client";

import { useEffect, useRef, useState } from "react";

type FallingPetal = {
  id: number;
  left: number;
  drift: number;
  duration: number;
  delay: number;
  turn: number;
  scale: number;
  tone: number;
  column: number;
  pileHeight: number;
  settled: boolean;
};

const maxPetals = 52;
const columnWidth = 10;

export function PetalWeather() {
  const layerRef = useRef<HTMLDivElement>(null);
  const petalsRef = useRef<FallingPetal[]>([]);
  const nextId = useRef(0);
  const [petals, setPetals] = useState<FallingPetal[]>([]);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    petalsRef.current = [];

    const addPetal = (settled: boolean, delay?: number) => {
      const id = nextId.current++;
      const catcherWidth = Math.min(Math.max(window.innerWidth - 32, 120), 620);
      const catcherStart = (window.innerWidth - catcherWidth) / 2;
      const left = ((catcherStart + 20 + Math.random() * Math.max(catcherWidth - 40, 1)) / Math.max(window.innerWidth, 1)) * 100;
      const drift = (Math.random() - 0.5) * 54;
      const landingLeft = Math.max(0, Math.min(99.9, left + (drift / Math.max(window.innerWidth, 1)) * 100));
      const column = Math.min(9, Math.floor(landingLeft / columnWidth));
      const layers = petalsRef.current.filter((petal) => petal.settled && petal.column === column).length;
      const duration = 8 + Math.random() * 4;
      const petal: FallingPetal = {
        id,
        left,
        drift,
        duration,
        delay: settled ? 0 : delay ?? -(Math.random() * duration * 0.72),
        turn: (Math.random() - 0.5) * 680,
        scale: .72 + Math.random() * .52,
        tone: Math.floor(Math.random() * 5),
        column,
        pileHeight: Math.min(78, Math.floor(layers / 2) * 11 + Math.random() * 4),
        settled,
      };

      let next = [...petalsRef.current, petal];
      if (next.length > maxPetals) {
        const oldestSettled = next.findIndex((item) => item.settled);
        next = next.filter((_, index) => index !== (oldestSettled < 0 ? 0 : oldestSettled));
      }
      petalsRef.current = next;
      setPetals(next);
    };

    if (reducedMotion) {
      for (let index = 0; index < 14; index += 1) addPetal(true);
      return;
    }

    for (let index = 0; index < 12; index += 1) addPetal(true);
    for (let index = 0; index < 8; index += 1) addPetal(false);
    const rainTimer = setInterval(() => addPetal(false, 0), 1250);
    return () => clearInterval(rainTimer);
  }, [reducedMotion]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    let previousScroll = window.scrollY;
    let scrollWind = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const update = (pointerX: number) => {
      const pointerWind = ((pointerX / Math.max(window.innerWidth, 1)) - 0.5) * 30;
      layer.style.setProperty("--wind-shift", `${Math.round(pointerWind + scrollWind)}px`);
    };
    const onPointerMove = (event: PointerEvent) => update(event.clientX);
    const onScroll = () => {
      const currentScroll = window.scrollY;
      scrollWind = Math.max(-36, Math.min(36, (currentScroll - previousScroll) * 1.5));
      previousScroll = currentScroll;
      update(window.innerWidth / 2);
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        scrollWind = 0;
        update(window.innerWidth / 2);
      }, 650);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, []);

  function settlePetal(id: number) {
    setPetals((current) => {
      const next = current.map((petal) => petal.id === id ? { ...petal, settled: true } : petal);
      petalsRef.current = next;
      return next;
    });
  }

  return (
    <div className="petal-weather" ref={layerRef} aria-hidden="true">
      <div className="rose-petal-catcher" />
      {petals.map((petal) => (
        <i
          className={`wind-petal wind-petal-tone-${petal.tone}${petal.settled ? " is-settled" : " is-falling"}`}
          key={petal.id}
          onAnimationEnd={() => settlePetal(petal.id)}
          style={{
            left: `${petal.left}%`,
            "--petal-scale": petal.scale,
            "--petal-drift": `${petal.drift}px`,
            "--petal-turn": `${petal.turn}deg`,
            "--petal-delay": `${petal.delay}s`,
            "--petal-duration": `${petal.duration}s`,
            "--petal-fall-distance": `calc(100dvh - var(--petal-catcher-height) + var(--petal-surface-offset) - ${petal.pileHeight}px)`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
