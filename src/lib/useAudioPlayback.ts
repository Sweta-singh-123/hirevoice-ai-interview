"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AudioState = "idle" | "loading" | "playing" | "paused" | "error" | "completed";

interface AudioOptions {
  onStateChange?: (state: AudioState) => void;
  onError?: (error: string) => void;
}

/**
 * Hook for managing audio playback in the browser.
 * Handles fetching audio from a TTS endpoint, playing it, and cleanup.
 *
 * Usage:
 * const audio = useAudioPlayback();
 *
 * // In UI:
 * <button onClick={() => audio.play(url)}>Play</button>
 * <button onClick={() => audio.pause()}>Pause</button>
 *
 * // Track state:
 * {audio.state === 'loading' && <p>Loading audio...</p>}
 * {audio.state === 'error' && <p>{audio.error}</p>}
 */
export function useAudioPlayback(options?: AudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const [state, setState] = useState<AudioState>("idle");
  const [error, setError] = useState<string | null>(null);

  const setStateAndNotify = useCallback((newState: AudioState) => {
    setState(newState);
    options?.onStateChange?.(newState);
  }, [options]);

  // Initialize audio element
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener("play", () => setStateAndNotify("playing"));
      audioRef.current.addEventListener("pause", () => setStateAndNotify("paused"));
      audioRef.current.addEventListener("ended", () => setStateAndNotify("completed"));
      audioRef.current.addEventListener("error", () => {
        setError("Failed to play audio");
        setStateAndNotify("error");
      });
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    };
  }, [setStateAndNotify]);

  const play = useCallback(async (url: string) => {
    // Stop previous playback
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;

      // Clean up old object URL
      if (currentUrlRef.current && currentUrlRef.current.startsWith("blob:")) {
        URL.revokeObjectURL(currentUrlRef.current);
      }
    }

    try {
      setError(null);
      setStateAndNotify("loading");

      // Fetch audio
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch audio: ${response.status}`);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error("Received empty audio");
      }

      // Create object URL
      const blobUrl = URL.createObjectURL(blob);
      currentUrlRef.current = blobUrl;

      // Load and play
      if (audioRef.current) {
        audioRef.current.src = blobUrl;
        await audioRef.current.play();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
      setStateAndNotify("error");
      options?.onError?.(message);
    }
  }, [options, setStateAndNotify]);

  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.play();
    }
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setStateAndNotify("idle");
    }
  }, [setStateAndNotify]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (currentUrlRef.current && currentUrlRef.current.startsWith("blob:")) {
        URL.revokeObjectURL(currentUrlRef.current);
      }
    };
  }, []);

  return {
    state,
    error,
    play,
    pause,
    resume,
    stop,
  };
}
