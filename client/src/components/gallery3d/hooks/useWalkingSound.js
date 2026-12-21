// Smooth, collision-aware footstep audio controller for the 3D gallery walkthrough.
// Plays /walking_sound.mp3 while walking (WASD / Arrow keys) or gliding across the room during a tour,
// adjusts playback speed when running (Shift), smoothly fades in/out without clicks, and cleanly stops on blur/unmount.
import { useEffect, useMemo, useRef } from 'react';

const AUDIO_SRC = '/walking_sound.mp3';
const TARGET_VOLUME = 0.42;
const FADE_IN_SPEED = 10;
const FADE_OUT_SPEED = 12;

export function useWalkingSound({ enabled = true } = {}) {
  const audioRef = useRef(null);
  const enabledRef = useRef(enabled);
  const volumeRef = useRef(0);
  const sourcesRef = useRef({
    player: { moving: false, running: false },
    tour: { moving: false, running: false },
  });

  useEffect(() => {
    enabledRef.current = enabled;
    const audio = audioRef.current;
    if (!enabled && audio && !audio.paused) {
      audio.pause();
      volumeRef.current = 0;
      audio.volume = 0;
    }
  }, [enabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.Audio !== 'function') return undefined;
    const audio = new window.Audio(AUDIO_SRC);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audioRef.current = audio;

    const pauseOnHide = () => {
      sourcesRef.current.player.moving = false;
      sourcesRef.current.tour.moving = false;
      volumeRef.current = 0;
      audio.volume = 0;
      if (!audio.paused) audio.pause();
    };

    window.addEventListener('blur', pauseOnHide);
    document.addEventListener('visibilitychange', pauseOnHide);
    return () => {
      window.removeEventListener('blur', pauseOnHide);
      document.removeEventListener('visibilitychange', pauseOnHide);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  return useMemo(
    () => ({
      tick(source, moving, running = false, rawDelta = 0.016) {
        const sources = sourcesRef.current;
        if (sources[source]) {
          sources[source].moving = Boolean(moving);
          sources[source].running = Boolean(running);
        }

        const audio = audioRef.current;
        if (!audio) return;

        const isMoving =
          enabledRef.current && (sources.player.moving || sources.tour.moving);
        const isRunning = sources.player.moving && sources.player.running;
        const delta = Math.min(Math.max(rawDelta, 0.001), 0.1);

        const targetRate = isRunning ? 1.32 : 1.0;
        if (Math.abs(audio.playbackRate - targetRate) > 0.02) {
          audio.playbackRate = targetRate;
        }

        if (isMoving) {
          if (audio.paused) {
            audio.play().catch(() => {});
          }
          volumeRef.current = Math.min(
            TARGET_VOLUME,
            volumeRef.current + TARGET_VOLUME * FADE_IN_SPEED * delta
          );
          audio.volume = volumeRef.current;
        } else if (!audio.paused || volumeRef.current > 0) {
          volumeRef.current = Math.max(
            0,
            volumeRef.current - TARGET_VOLUME * FADE_OUT_SPEED * delta
          );
          audio.volume = volumeRef.current;
          if (volumeRef.current <= 0.005) {
            volumeRef.current = 0;
            audio.volume = 0;
            if (!audio.paused) audio.pause();
          }
        }
      },
      stop() {
        sourcesRef.current.player.moving = false;
        sourcesRef.current.tour.moving = false;
        const audio = audioRef.current;
        if (!audio) return;
        volumeRef.current = 0;
        audio.volume = 0;
        if (!audio.paused) audio.pause();
      },
    }),
    []
  );
}
