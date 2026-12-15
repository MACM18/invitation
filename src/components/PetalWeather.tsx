"use client";

import { useEffect, useRef } from "react";
import type { LocaleKey } from "@/lib/types";

type Sprite = { image: HTMLCanvasElement; width: number; height: number };
type Target = { x: number; y: number };
type Petal = { sprite: Sprite; x: number; y: number; speed: number; phase: number; sway: number; targetIndex: number };
type SettledPetal = { sprite: Sprite; targetIndex: number };
type PetalWeatherProps = { groomName: string; brideName: string; locale: LocaleKey };

const colors = [["#d75764", "#9d2338"], ["#e9858a", "#bd3d50"], ["#f4c5b9", "#dc8588"], ["#b73549", "#771b32"]];
const nameShapeEvent = "wedding-petal-name-shape-change";

// Cache the same rotated silhouette for both flight and landing.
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
  return { image, width: image.width, height: image.height };
}

export function PetalWeather({ groomName, brideName, locale }: PetalWeatherProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const pileRef = useRef<HTMLCanvasElement>(null);
  const fallRef = useRef<HTMLCanvasElement>(null);
  const namesRef = useRef({ groomName, brideName, locale });
  namesRef.current = { groomName, brideName, locale };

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
    let petals: Petal[] = [];
    let settled: SettledPetal[] = [];
    let sprites: Sprite[] = [];
    let targets: Target[] = [];
    let nameGuide: HTMLCanvasElement | null = null;
    let activeNameKey = "";
    let nextTargetIndex = 0;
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

    function currentNameKey() {
      const names = namesRef.current;
      return `${names.locale}\u0000${names.groomName}\u0000${names.brideName}`;
    }

    function buildNameTargets() {
      nameGuide = null;
      const mask = document.createElement("canvas");
      mask.width = width;
      mask.height = height;
      const ctx = mask.getContext("2d");
      if (!ctx || width < 80 || height < 80) return [];

      const groom = namesRef.current.groomName.trim();
      const bride = namesRef.current.brideName.trim();
      const label = `${groom}  ♥  ${bride}`.trim();
      const reference = document.querySelector<HTMLElement>(".footer-names");
      const style = reference ? getComputedStyle(reference) : null;
      const family = style?.fontFamily || 'Georgia, "Times New Roman", serif';
      const weight = style?.fontWeight || "500";
      const minSize = width < 700 ? 13 : 16;
      let fontSize = width < 700 ? 34 : 50;
      const maxTextWidth = width - (width < 700 ? 26 : 48);
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.font = `${weight} ${fontSize}px ${family}`;
      while (ctx.measureText(label).width > maxTextWidth && fontSize > minSize) {
        fontSize -= 1;
        ctx.font = `${weight} ${fontSize}px ${family}`;
      }
      const lines = ctx.measureText(label).width > maxTextWidth
        ? [groom, `♥  ${bride}`]
        : [label];
      if (lines.length > 1) {
        fontSize = width < 700 ? 29 : 42;
        ctx.font = `${weight} ${fontSize}px ${family}`;
        while (Math.max(...lines.map((line) => ctx.measureText(line).width)) > maxTextWidth && fontSize > minSize) {
          fontSize -= 1;
          ctx.font = `${weight} ${fontSize}px ${family}`;
        }
      }
      const lineHeight = fontSize * 1.08;
      const baseline = height - Math.max(width < 700 ? 21 : 29, fontSize * .84);
      const lineBaselines = lines.map((_, index) => baseline - (lines.length - index - 1) * lineHeight);
      ctx.fillStyle = "#fff";
      lines.forEach((line, index) => ctx.fillText(line, width / 2, lineBaselines[index], maxTextWidth));

      const guide = document.createElement("canvas");
      guide.width = width;
      guide.height = height;
      const guideCtx = guide.getContext("2d");
      if (guideCtx) {
        guideCtx.textAlign = "center";
        guideCtx.textBaseline = "alphabetic";
        guideCtx.font = `${weight} ${fontSize}px ${family}`;
        guideCtx.fillStyle = "rgba(157, 35, 56, .16)";
        lines.forEach((line, index) => guideCtx.fillText(line, width / 2, lineBaselines[index], maxTextWidth));
        nameGuide = guide;
      }

      const step = width < 700 ? 8 : 9;
      const firstY = Math.max(0, Math.floor(lineBaselines[0] - fontSize * 1.25));
      const lastY = Math.min(height, Math.ceil(lineBaselines[lineBaselines.length - 1] + fontSize * .22));
      const pixels = ctx.getImageData(0, firstY, width, lastY - firstY).data;
      const points: Target[] = [];
      for (let y = firstY; y < lastY; y += step) {
        for (let x = 0; x < width; x += step) {
          let totalAlpha = 0;
          let weightedX = 0;
          let weightedY = 0;
          for (let cellY = y; cellY < Math.min(y + step, lastY); cellY++) {
            for (let cellX = x; cellX < Math.min(x + step, width); cellX++) {
              const alpha = pixels[((cellY - firstY) * width + cellX) * 4 + 3];
              if (alpha > 32) {
                totalAlpha += alpha;
                weightedX += cellX * alpha;
                weightedY += cellY * alpha;
              }
            }
          }
          if (totalAlpha) {
            points.push({ x: weightedX / totalAlpha, y: weightedY / totalAlpha });
          }
        }
      }
      const ordered = points.sort((a, b) => a.x - b.x || a.y - b.y);
      const laneCount = Math.min(10, Math.max(1, Math.ceil(ordered.length / 8)));
      const laneSize = Math.ceil(ordered.length / laneCount);
      const lanes = Array.from({ length: laneCount }, (_, lane) => ordered.slice(lane * laneSize, (lane + 1) * laneSize));
      const wholeNameOrder: Target[] = [];
      for (let row = 0; row < laneSize; row++) {
        for (let lane = 0; lane < laneCount; lane++) {
          const point = lanes[lane][row];
          if (point) wholeNameOrder.push(point);
        }
      }
      return wholeNameOrder;
    }

    function pointFor(index: number, sprite: Sprite): Target | null {
      if (!targets.length) return null;
      const point = targets[index % targets.length];
      return {
        x: Math.max(0, Math.min(width - sprite.width, point.x - sprite.width / 2)),
        y: Math.max(0, Math.min(height - sprite.height, point.y - sprite.height / 2)),
      };
    }

    function redrawSettled() {
      pileCtx!.clearRect(0, 0, width, height);
      if (nameGuide) pileCtx!.drawImage(nameGuide, 0, 0, width, height);
      settled.forEach((petal) => {
        const point = pointFor(petal.targetIndex, petal.sprite);
        if (point) pileCtx!.drawImage(petal.sprite.image, point.x, point.y);
      });
    }

    function rebuildNameShape() {
      targets = buildNameTargets();
      activeNameKey = currentNameKey();
      settled = settled.map((petal, index) => ({ ...petal, targetIndex: index }));
      if (targets.length) {
        settled = settled.slice(0, targets.length);
        petals = petals.map((petal, index) => ({ ...petal, targetIndex: (settled.length + index) % targets.length }));
        nextTargetIndex = (settled.length + petals.length) % targets.length;
      } else {
        settled = [];
        petals = [];
        nextTargetIndex = 0;
      }
      redrawSettled();
    }

    function fillStaticNameShape() {
      if (!targets.length || !sprites.length) return;
      settled = targets.map((_, index) => ({ sprite: sprites[index % sprites.length], targetIndex: index }));
      redrawSettled();
    }

    function availableTarget() {
      if (!targets.length) return -1;
      const inFlight = new Set(petals.map((petal) => petal.targetIndex));
      for (let offset = 0; offset < targets.length; offset++) {
        const index = (nextTargetIndex + offset) % targets.length;
        if (!inFlight.has(index)) {
          nextTargetIndex = (index + 1) % targets.length;
          return index;
        }
      }
      return -1;
    }

    function settle(petal: Petal) {
      const replacement = { sprite: petal.sprite, targetIndex: petal.targetIndex };
      const existingIndex = settled.findIndex((item) => item.targetIndex === petal.targetIndex);
      if (existingIndex >= 0) settled[existingIndex] = replacement;
      else settled.push(replacement);
      redrawSettled();
    }

    function spawn() {
      const targetIndex = availableTarget();
      if (targetIndex < 0 || !sprites.length) return false;
      const sprite = sprites[Math.floor(Math.random() * sprites.length)];
      const x = Math.random() * Math.max(1, width - sprite.width);
      petals.push({
        sprite,
        x,
        y: -sprite.height,
        speed: height / (3.8 + Math.random() * 1.5),
        phase: Math.random() * Math.PI * 2,
        sway: 3 + Math.random() * 5,
        targetIndex,
      });
      return true;
    }

    function resize() {
      const bounds = layer!.getBoundingClientRect();
      const newWidth = Math.max(1, Math.round(bounds.width));
      const newHeight = Math.max(1, Math.round(bounds.height));
      if (newWidth === width && newHeight === height) return;
      const oldWidth = width;
      const oldHeight = height;
      width = newWidth;
      height = newHeight;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      for (const canvas of [pile!, fall!]) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.getContext("2d")!.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      petals = petals.map((petal) => ({
        ...petal,
        x: petal.x * width / oldWidth,
        y: petal.y * height / oldHeight,
        speed: petal.speed * height / oldHeight,
      }));
      sprites = Array.from({ length: 24 }, () => makeSprite((width < 700 ? 6 : 7) + Math.random() * 2));
      rebuildNameShape();
    }

    function tick(time: number) {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, .05) : 0;
      lastTime = time;
      elapsed += dt;

      if (currentNameKey() !== activeNameKey) rebuildNameShape();
      if (elapsed >= nextGust) {
        targetWind = Math.random() < .3 ? 0 : (Math.random() - .5) * 26;
        nextGust = elapsed + 3 + Math.random() * 5;
      }
      wind += (targetWind + pointerWind + scrollWind - wind) * Math.min(1, dt * .7);
      scrollWind *= Math.exp(-dt * 3);

      if (elapsed >= nextPetal && petals.length < 36) {
        spawn();
        nextPetal = elapsed + (width < 700 ? .2 : .16) + Math.random() * .08;
      }

      fallCtx!.clearRect(0, 0, width, height);
      petals = petals.filter((petal) => {
        const target = pointFor(petal.targetIndex, petal.sprite);
        if (!target) return false;
        const distanceToTarget = Math.max(0, target.y - petal.y);
        const windWeight = Math.min(1, distanceToTarget / 110);
        const progress = Math.min(1, Math.max(0, 1 - distanceToTarget / height));
        const alignment = Math.min(1, Math.max(0, (progress - .38) / .62));
        petal.x += (wind + Math.sin(elapsed * 1.3 + petal.phase) * petal.sway) * windWeight * dt;
        petal.x += (target.x - petal.x) * alignment * Math.min(1, dt * 1.25);
        petal.x = Math.max(0, Math.min(width - petal.sprite.width, petal.x));
        petal.y = Math.min(target.y, petal.y + petal.speed * dt);

        if (petal.y >= target.y - .25) {
          settle(petal);
          return false;
        }
        fallCtx!.drawImage(petal.sprite.image, Math.round(petal.x), Math.round(petal.y));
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
        fillStaticNameShape();
      } else if (!document.hidden) frame = requestAnimationFrame(tick);
    }
    const onNameShapeChange = () => {
      if (currentNameKey() !== activeNameKey) rebuildNameShape();
      if (motion.matches) fillStaticNameShape();
    };
    const onPointer = (event: PointerEvent) => { pointerWind = (event.clientX / width - .5) * 8; };
    const onScroll = () => {
      scrollWind = Math.max(-12, Math.min(12, (window.scrollY - previousScroll) * .2));
      previousScroll = window.scrollY;
    };

    resize();
    syncMotion();
    const observer = new ResizeObserver(resize);
    observer.observe(layer);
    motion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    window.addEventListener(nameShapeEvent, onNameShapeChange);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
      window.removeEventListener(nameShapeEvent, onNameShapeChange);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new Event(nameShapeEvent));
  }, [groomName, brideName, locale]);

  return <div className="petal-weather" ref={layerRef} aria-hidden="true">
    <canvas className="petal-pile-canvas" ref={pileRef} />
    <canvas className="petal-fall-canvas" ref={fallRef} />
  </div>;
}
