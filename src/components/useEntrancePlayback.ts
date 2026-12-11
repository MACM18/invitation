"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const LETTER_TRACE_AND_FLAP_MS = 4_950;
const MAX_OPENING_SEQUENCE_MS = 9_600;

// Start the entrance film once, after the envelope animation has finished.
export function useEntrancePlayback({ videoRef, enabled, canPlay, reducedMotion, src, onPrepare, onReveal, onComplete }: {
  videoRef: RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  canPlay: boolean;
  reducedMotion: boolean;
  src: string;
  onPrepare?: () => void;
  onReveal?: () => void;
  onComplete?: () => void;
}) {
  const [started, setStarted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const startedRef = useRef(false);
  const startTime = useRef(0);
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
    if (finishing.current) return;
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
    setBlocked(false);
    setVisible(true);
    prepare();
    // Keep the envelope's opening legible even if loading fails immediately.
    watchdog.current = setTimeout(done, Math.max(0, LETTER_TRACE_AND_FLAP_MS - (performance.now() - startTime.current)) + 900);
  }, [clearPlaybackTimers, done, prepare, videoRef]);

  const watchProgress = useCallback(() => {
    if (watchdog.current) clearTimeout(watchdog.current);
    watchdog.current = setTimeout(fallback, 8000);
  }, [fallback]);

  const play = useCallback(() => {
    if (finishing.current || fallingBack.current) return;
    const video = videoRef.current;
    if (!video) { fallback(); return; }
    if (requestedVideo.current === video) return;
    requestedVideo.current = video;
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
  }, [fallback, videoRef]);

  const open = () => {
    if (startedRef.current || finishing.current) return;
    if (reducedMotion) { done(); return; }
    startedRef.current = true;
    startTime.current = performance.now();
    setStarted(true);
    if (!canPlay) { fallback(); return; }
    watchProgress();
    deadline.current = setTimeout(done, MAX_OPENING_SEQUENCE_MS);
    introTimer.current = setTimeout(() => {
      introReady.current = true;
      lastTime.current = 0;
      play();
    }, LETTER_TRACE_AND_FLAP_MS);
  };

  const onPlaying = () => {
    const video = videoRef.current;
    if (!video || !startedRef.current || finishing.current || fallingBack.current) return;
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
    if (previousSrc.current !== src) {
      previousSrc.current = src;
      requestedVideo.current = null;
      playAttempt.current += 1;
    }
    if (!enabled || !startedRef.current || finishing.current || fallingBack.current) return;
    if (!canPlay) fallback();
    // Source changes may need a new element, but must never start the clip
    // before the envelope has finished opening.
    else if (introReady.current) play();
  }, [canPlay, enabled, fallback, play, src]);

  useEffect(() => () => {
    clearPlaybackTimers();
    if (exitTimer.current) clearTimeout(exitTimer.current);
  }, [clearPlaybackTimers]);

  return { started, visible, blocked, leaving, open, play, done, fallback, onPlaying, onTimeUpdate, startedRef };
}
