"use client";

import { useEffect, useRef } from "react";

type Sprite = { image: HTMLCanvasElement; top: number[]; bottom: number[]; width: number; height: number };
type Petal = { sprite: Sprite; x: number; y: number; speed: number; phase: number; sway: number };
const colors = [["#d75764", "#9d2338"], ["#e9858a", "#bd3d50"], ["#f4c5b9", "#dc8588"], ["#b73549", "#771b32"]];

// Cache the same rotated silhouette for both flight and landing. Its opaque
// pixels also define contact with the floor, rather than its rectangular box.
function makeSprite(size: number): Sprite {
  const image = document.createElement("canvas");
  image.width = image.height = Math.ceil(size * 2);
  const ctx = image.getContext("2d")!;
  ctx.translate(image.width / 2, image.height / 2);
  ctx.rotate(Math.random() * Math.PI * 2);
  const [light, dark] = colors[Math.floor(Math.random() * colors.length)];
  const gradient = ctx.createLinearGradient(-size / 3, -size / 2, size / 3, size / 2);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(0, -size / 2);
  ctx.bezierCurveTo(size * .5, -size * .43, size * .5, size * .1, size * .12, size * .43);
  ctx.bezierCurveTo(-size * .35, size * .5, -size * .5, -size * .33, 0, -size / 2);
  ctx.fill();
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const top = Array<number>(image.width).fill(image.height);
  const bottom = Array<number>(image.width).fill(-1);
  for (let x = 0; x < image.width; x++) {
    for (let y = 0; y < image.height; y++) {
      if (data[(y * image.width + x) * 4 + 3] > 16) {
        top[x] = Math.min(top[x], y);
        bottom[x] = y;
      }
    }
  }
  return { image, top, bottom, width: image.width, height: image.height };
}

export function PetalWeather() {
  const layerRef = useRef<HTMLDivElement>(null);
  const pileRef = useRef<HTMLCanvasElement>(null);
  const fallRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const pile = pileRef.current;
    const fall = fallRef.current;
    if (!layer || !pile || !fall) return;
    const pileCtx = pile.getContext("2d");
    const fallCtx = fall.getContext("2d");
    if (!pileCtx || !fallCtx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 1;
    let height = 1;
    let floor: number[] = [];
    let petals: Petal[] = [];
    let sprites: Sprite[] = [];
    let frame = 0;
    let lastTime = 0;
    let elapsed = 0;
    let nextPetal = 0;
    let nextGust = 0;
    let wind = 0;
    let targetWind = 0;
    let pointerWind = 0;
    let scrollWind = 0;
    let previousScroll = window.scrollY;

    function landingY(sprite: Sprite, x: number) {
      let contact = height;
      for (let i = 0; i < sprite.width; i++) {
        const column = Math.round(x) + i;
        if (sprite.bottom[i] < 0 || column < 0 || column >= width) continue;
        contact = Math.min(contact, floor[column] - sprite.bottom[i] - 1);
      }
      return contact;
    }

    function settle(petal: Petal, x: number, y: number) {
      const { sprite } = petal;
      pileCtx!.drawImage(sprite.image, x, y);
      // Old petals stay painted. Once the shallow bed is full, new arrivals
      // overlap it instead of growing a wall over the invitation controls.
      const maxDepth = Math.min(72, height * .1);
      for (let i = 0; i < sprite.width; i++) {
        const column = x + i;
        if (sprite.bottom[i] < 0 || column < 0 || column >= width) continue;
        floor[column] = Math.max(height - maxDepth, Math.min(floor[column], y + sprite.top[i]));
      }
    }

    function spawn(seed = false) {
      const sprite = sprites[Math.floor(Math.random() * sprites.length)];
      const x = Math.random() * Math.max(1, width - sprite.width);
      const petal = { sprite, x, y: seed ? Math.random() * height * .65 : -sprite.height, speed: height / (13 + Math.random() * 7), phase: Math.random() * Math.PI * 2, sway: 3 + Math.random() * 5 };
      petals.push(petal);
    }

    function resize() {
      const bounds = layer!.getBoundingClientRect();
      const newWidth = Math.max(1, Math.round(bounds.width));
      const newHeight = Math.max(1, Math.round(bounds.height));
      if (newWidth === width && newHeight === height) return;
      const oldWidth = width;
      const oldHeight = height;
      const previous = document.createElement("canvas");
      previous.width = pile!.width;
      previous.height = pile!.height;
      previous.getContext("2d")?.drawImage(pile!, 0, 0);
      width = newWidth;
      height = newHeight;
      floor = Array.from({ length: width }, (_, i) => height - (oldHeight - (floor[Math.min(oldWidth - 1, Math.floor(i * oldWidth / width))] ?? oldHeight)));
      const ratio = Math.min(devicePixelRatio || 1, 2);
      for (const canvas of [pile!, fall!]) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.getContext("2d")!.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      pileCtx!.drawImage(previous, 0, 0, previous.width, previous.height, 0, height - oldHeight, width, oldHeight);
      petals = petals.map(petal => ({ ...petal, x: petal.x * width / oldWidth, y: petal.y * height / oldHeight, speed: petal.speed * height / oldHeight }));
      sprites = Array.from({ length: 24 }, () => makeSprite((width < 700 ? 12 : 16) + Math.random() * 8));
    }

    function tick(time: number) {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, .05) : 0;
      lastTime = time;
      elapsed += dt;
      if (elapsed >= nextGust) {
        targetWind = Math.random() < .3 ? 0 : (Math.random() - .5) * 26;
        nextGust = elapsed + 3 + Math.random() * 5;
      }
      wind += (targetWind + pointerWind + scrollWind - wind) * Math.min(1, dt * .7);
      scrollWind *= Math.exp(-dt * 3);
      if (elapsed >= nextPetal && petals.length < 20) {
        spawn();
        nextPetal = elapsed + (width < 700 ? 2.3 : 1.6) + Math.random() * 1.5;
      }
      fallCtx!.clearRect(0, 0, width, height);
      petals = petals.filter(petal => {
        const distanceToFloor = Math.max(0, landingY(petal.sprite, petal.x) - petal.y);
        // Wind tapers out near contact so a petal cannot slide off the pile.
        const windWeight = Math.min(1, distanceToFloor / 100);
        petal.x = Math.max(0, Math.min(width - petal.sprite.width, petal.x + (wind + Math.sin(elapsed * 1.3 + petal.phase) * petal.sway) * windWeight * dt));
        const x = Math.round(petal.x);
        const contact = landingY(petal.sprite, x);
        // Another petal can raise the bed during this frame. Preserve the
        // visible position in that case rather than snapping this petal upward.
        petal.y = Math.max(petal.y, Math.min(contact, petal.y + petal.speed * dt));
        const y = Math.round(petal.y);
        if (petal.y >= contact) { settle(petal, x, y); return false; }
        fallCtx!.drawImage(petal.sprite.image, x, y);
        return true;
      });
      frame = requestAnimationFrame(tick);
    }

    function syncMotion() {
      cancelAnimationFrame(frame);
      lastTime = 0;
      if (motion.matches) {
        petals = [];
        fallCtx!.clearRect(0, 0, width, height);
      } else if (!document.hidden) frame = requestAnimationFrame(tick);
    }
    const onPointer = (event: PointerEvent) => { pointerWind = (event.clientX / width - .5) * 8; };
    const onScroll = () => {
      scrollWind = Math.max(-12, Math.min(12, (window.scrollY - previousScroll) * .2));
      previousScroll = window.scrollY;
    };
    resize();
    // Start with a sparse bed touching the physical bottom edge.
    for (let i = 0; i < Math.ceil(width / 22); i++) {
      spawn();
      const petal = petals.pop()!;
      const x = Math.round(petal.x);
      settle(petal, x, landingY(petal.sprite, x));
    }
    if (!motion.matches) for (let i = 0; i < 7; i++) spawn(true);
    syncMotion();
    const observer = new ResizeObserver(resize);
    observer.observe(layer);
    motion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return <div className="petal-weather" ref={layerRef} aria-hidden="true">
    <canvas className="petal-pile-canvas" ref={pileRef} />
    <canvas className="petal-fall-canvas" ref={fallRef} />
  </div>;
}
