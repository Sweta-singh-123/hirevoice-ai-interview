"use client";

import { useRef, useCallback, useState, useEffect } from "react";

export type AudioPlaybackState = "idle" | "loading" | "playing" | "paused" | "completed" | "error";

interface AudioPlaybackHook {
  state: AudioPlaybackState;
  error: string | null;
  play: (urlOrBlob: string | Blob | ArrayBuffer) => Promise<void>;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
}

/**
 * Audio playback hook for TTS audio.
 *
 * Handles:
 * - Audio element lifecycle
 * - Object URL cleanup
 * - Autoplay restrictions
 * - Loading and error states
 * - Graceful stop/pause/resume
 *
 * States: idle, loading, playing, paused, completed, error
 */
export function useAudioPlayback(): AudioPlaybackHook {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<AudioPlaybackState>("idle");
  const [error, setError] = useState<string | null>(null);

  // Initialize audio element once
  useEffect(() => {
    if (audioRef.current) return;

    const audio = new Audio();
    audio.addEventListener("play", () => setState("playing"));
    audio.addEventListener("pause", () => setState("paused"));
    audio.addEventListener("ended", () => setState("completed"));
    audio.addEventListener("canplay", () => {
      setState((prev) => (prev === "loading" ? "playing" : prev));
    });
    audio.addEventListener("error", () => {
      const err = audio.error;
      if (err) {
        const errorMsg = `Audio error: ${err.message || "Unknown error"}`;
        setError(errorMsg);
        setState("error");
      }
    });

    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = "";
    };
  }, []);

  const play = useCallback(
    async (urlOrBlob: string | Blob | ArrayBuffer) => {
      const audio = audioRef.current;
      if (!audio) {
        setError("Audio element not initialized");
        setState("error");
        return;
      }

      try {
        // Stop any currently playing audio
        audio.pause();
        audio.currentTime = 0;

        // Clean up previous object URL
        if (audio.src && audio.src.startsWith("blob:")) {
          URL.revokeObjectURL(audio.src);
        }

        // Handle different input types
        let url: string;
        if (typeof urlOrBlob === "string") {
          // URL string
          url = urlOrBlob;
        } else if (urlOrBlob instanceof Blob) {
          // Blob object
          url = URL.createObjectURL(urlOrBlob);
        } else {
          // ArrayBuffer - convert to Blob first
          const blob = new Blob([urlOrBlob], { type: "audio/wav" });
          url = URL.createObjectURL(blob);
        }

        audio.src = url;
        setState("loading");
        setError(null);

        // Try to play, handling autoplay restrictions
        try {
          await audio.play();
        } catch (playError) {
          // Autoplay failed - this is expected in some browsers/contexts
          if (playError instanceof Error && playError.name === "NotAllowedError") {
            setError("Autoplay blocked. Click the audio element to play.");
          } else {
            throw playError;
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to play audio";
        setError(message);
        setState("error");
      }
    },
    [],
  );

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.pause();
    audio.currentTime = 0;

    // Clean up object URL
    if (audio.src && audio.src.startsWith("blob:")) {
      URL.revokeObjectURL(audio.src);
      audio.src = "";
    }

    setState("idle");
    setError(null);
  }, []);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
  }, []);

  const resume = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;

    audio.play().catch((err) => {
      if (err instanceof Error && err.name !== "NotAllowedError") {
        setError(err.message);
        setState("error");
      }
    });
  }, []);

  const reset = useCallback(() => {
    stop();
  }, [stop]);

  return {
    state,
    error,
    play,
    stop,
    pause,
    resume,
    reset,
  };
}
