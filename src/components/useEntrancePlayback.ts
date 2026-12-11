"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const LETTER_TRACE_AND_FLAP_MS = 4_950;
const MAX_OPENING_SEQUENCE_MS = 16_000;
const FALLBACK_COMPLETION_MS = 6_250;

// Start the entrance film once, after the envelope animation has finished.
export function useEntrancePlayback({ videoRef, enabled, canPlay, reducedMotion, src, onPrepare, onReveal, onComplete, onFallback }: {
  videoRef: RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  canPlay: boolean;
  reducedMotion: boolean;
  src: string;
  onPrepare?: () => void;
  onReveal?: () => void;
  onComplete?: () => void;
  onFallback?: () => void;
}) {
  const [started, setStarted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const startedRef = useRef(false);
  const startTime = useRef(0);
  const hiddenAt = useRef<number | null>(null);
  const introReady = useRef(false);
  const prepared = useRef(false);
  const finishing = useRef(false);
  const fallingBack = useRef(false);
  const lastTime = useRef(0);
  const requestedVideo = useRef<HTMLVideoElement | null>(null);
  const playAttempt = useRef(0);
  const previousSrc = useRef(src);
  const introTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPlaybackTimers = useCallback(() => {
    for (const timer of [introTimer, watchdog, deadline]) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const prepare = useCallback(() => {
    if (prepared.current) return;
    prepared.current = true;
    onPrepare?.();
  }, [onPrepare]);

  const done = useCallback(() => {
    if (finishing.current || (startedRef.current && document.hidden)) return;
    finishing.current = true;
    clearPlaybackTimers();
    videoRef.current?.pause();
    prepare();
    onReveal?.();
    setLeaving(true);
    if (reducedMotion) onComplete?.();
    else exitTimer.current = setTimeout(() => onComplete?.(), 400);
  }, [clearPlaybackTimers, onComplete, onReveal, prepare, reducedMotion, videoRef]);

  const fallback = useCallback(() => {
    if (!startedRef.current || finishing.current || fallingBack.current) return;
    fallingBack.current = true;
    clearPlaybackTimers();
    videoRef.current?.pause();
    requestedVideo.current = null;
    setBlocked(false);
    setVisible(false);
    onFallback?.();
    prepare();
    watchdog.current = setTimeout(done, Math.max(0, FALLBACK_COMPLETION_MS - (performance.now() - startTime.current)));
  }, [clearPlaybackTimers, done, onFallback, prepare, videoRef]);

  const watchProgress = useCallback(() => {
    if (watchdog.current) clearTimeout(watchdog.current);
    watchdog.current = setTimeout(fallback, 8000);
  }, [fallback]);

  const play = useCallback(() => {
    if (finishing.current || fallingBack.current || document.hidden) return;
    const video = videoRef.current;
    if (!video) { fallback(); return; }
    if (requestedVideo.current === video) return;
    requestedVideo.current = video;
    // Count a stall from the playback attempt, not from the five-second
    // envelope animation. This gives mobile connections time to buffer.
    watchProgress();
    const attempt = ++playAttempt.current;
    video.muted = true;
    void video.play().catch((error: unknown) => {
      if (attempt !== playAttempt.current) return;
      if (finishing.current || fallingBack.current) return;
      const name = (error as { name?: string }).name;
      if (requestedVideo.current === video) requestedVideo.current = null;
      // Changing a failed source can abort playback on the old video element.
      if (name === "AbortError") return;
      if (name === "NotAllowedError") setBlocked(true);
      else fallback();
    });
  }, [fallback, videoRef, watchProgress]);

  const open = () => {
    if (startedRef.current || finishing.current) return;
    startedRef.current = true;
    startTime.current = performance.now();
    setStarted(true);
    if (!canPlay) { fallback(); return; }
    deadline.current = setTimeout(done, MAX_OPENING_SEQUENCE_MS);
    introTimer.current = setTimeout(() => {
      introReady.current = true;
      lastTime.current = 0;
      play();
    }, reducedMotion ? 0 : LETTER_TRACE_AND_FLAP_MS);
  };

  const onPlaying = () => {
    const video = videoRef.current;
    if (!video || !startedRef.current || finishing.current || fallingBack.current) return;
    if (document.hidden) { video.pause(); return; }
    if (!introReady.current) return;
    setVisible(true);
    setBlocked(false);
    watchProgress();
  };

  const onTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !introReady.current || finishing.current || fallingBack.current) return;
    if (video.currentTime > lastTime.current + .05) {
      lastTime.current = video.currentTime;
      watchProgress();
    }
    if (Number.isFinite(video.duration) && video.duration - video.currentTime <= 1.5) prepare();
  };

  useEffect(() => {
    const handleVisibility = () => {
      const now = performance.now();
      if (document.hidden) {
        if (!startedRef.current || finishing.current || hiddenAt.current !== null) return;
        hiddenAt.current = now;
        clearPlaybackTimers();
        requestedVideo.current = null;
        videoRef.current?.pause();
        setPaused(true);
        return;
      }

      if (hiddenAt.current === null) return;
      startTime.current += now - hiddenAt.current;
      hiddenAt.current = null;
      setPaused(false);
      if (!startedRef.current || finishing.current) return;

      const elapsed = now - startTime.current;
      if (fallingBack.current) {
        watchdog.current = setTimeout(done, Math.max(0, FALLBACK_COMPLETION_MS - elapsed));
        return;
      }

      deadline.current = setTimeout(done, Math.max(0, MAX_OPENING_SEQUENCE_MS - elapsed));
      if (introReady.current) {
        if (videoRef.current?.ended) { done(); return; }
        play();
      } else {
        introTimer.current = setTimeout(() => {
          introReady.current = true;
          lastTime.current = 0;
          play();
        }, Math.max(0, LETTER_TRACE_AND_FLAP_MS - elapsed));
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [clearPlaybackTimers, done, play, videoRef]);

  useEffect(() => {
    if (previousSrc.current !== src) {
      previousSrc.current = src;
      requestedVideo.current = null;
      playAttempt.current += 1;
    }
    if (!enabled || !startedRef.current || finishing.current || fallingBack.current || document.hidden) return;
    if (!canPlay) fallback();
    // Source changes may need a new element, but must never start the clip
    // before the envelope has finished opening.
    else if (introReady.current) play();
  }, [canPlay, enabled, fallback, play, src]);

  useEffect(() => () => {
    clearPlaybackTimers();
    if (exitTimer.current) clearTimeout(exitTimer.current);
  }, [clearPlaybackTimers]);

  return { started, visible, blocked, leaving, paused, open, play, done, fallback, onPlaying, onTimeUpdate, startedRef };
}
