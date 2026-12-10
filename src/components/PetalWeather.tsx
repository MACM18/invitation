"use client";

import { useEffect, useRef } from "react";

const petals = Array.from({ length: 15 }, (_, index) => {
  const drift = (index % 2 === 0 ? -1 : 1) * (38 + ((index * 29) % 74));
  const middle = (index % 2 === 0 ? 1 : -1) * (12 + ((index * 17) % 40));
  const turn = (index % 2 === 0 ? 1 : -1) * (200 + ((index * 47) % 420));
  return {
    left: `${(index * 37 + 7) % 100}%`,
    delay: `${-((index * 1.91) % 16)}s`,
    duration: `${13 + ((index * 7) % 9)}s`,
    drift: `${drift}px`,
    middle: `${middle}px`,
    turn: `${turn}deg`,
    middleTurn: `${turn * 0.35}deg`,
    lateTurn: `${turn * 0.7}deg`,
    scale: `${0.72 + ((index * 13) % 40) / 100}`,
    tone: index % 5,
  };
});

export function PetalWeather() {
  const layerRef = useRef<HTMLDivElement>(null);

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

  return (
    <div className="petal-weather" ref={layerRef} aria-hidden="true">
      {petals.map((petal, index) => (
        <i
          className={`wind-petal wind-petal-tone-${petal.tone}`}
          key={index}
          style={{
            left: petal.left,
            animationDelay: petal.delay,
            animationDuration: petal.duration,
            "--petal-scale": petal.scale,
            "--petal-drift": petal.drift,
            "--petal-middle": petal.middle,
            "--petal-turn": petal.turn,
            "--petal-middle-turn": petal.middleTurn,
            "--petal-late-turn": petal.lateTurn,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
