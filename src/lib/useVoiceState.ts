"use client";

import { useState, useCallback } from "react";

export type VoiceState = "idle" | "preparing" | "listening" | "processing" | "speaking" | "retrying" | "error" | "completed";

interface VoiceStateHook {
  state: VoiceState;
  error: string | null;
  isProcessing: boolean;
  isRecording: boolean;
  isPlaying: boolean;
  canRecord: boolean;
  canPlay: boolean;
  retryCount: number;
  maxRetries: number;

  // State transitions
  prepare: () => void;
  startListening: () => void;
  startProcessing: () => void;
  startPlaying: () => void;
  stopPlaying: () => void;
  complete: () => void;
  resetToIdle: () => void;
  setError: (error: string) => void;
  retry: () => void;
  reset: () => void;
}

const MAX_RETRIES = 3;

/**
 * Voice state management hook for interview sessions.
 *
 * States:
 * - idle: Ready for input
 * - preparing: Loading TTS or initializing resources
 * - listening: Recording audio (microphone active)
 * - processing: Transcribing or synthesizing (request in flight)
 * - speaking: Playing TTS audio
 * - retrying: Attempting again after failure
 * - error: Failed state, user can retry or continue
 * - completed: Answer submitted successfully
 *
 * Constraints:
 * - Cannot record while playing
 * - Cannot play while recording
 * - Cannot submit while processing
 */
export function useVoiceState(): VoiceStateHook {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setErrorState] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const isProcessing = state === "processing" || state === "preparing";
  const isRecording = state === "listening";
  const isPlaying = state === "speaking";
  const canRecord = !isPlaying && state === "idle" && error === null;
  const canPlay = !isRecording && !isProcessing && (state === "idle" || state === "error");

  const prepare = useCallback(() => {
    if (state !== "idle") return;
    setState("preparing");
    setErrorState(null);
  }, [state]);

  const startListening = useCallback(() => {
    if (!canRecord) return;
    setState("listening");
    setErrorState(null);
  }, [canRecord]);

  const startProcessing = useCallback(() => {
    if (!isRecording && state !== "idle") return;
    setState("processing");
    setErrorState(null);
  }, [isRecording, state]);

  const startPlaying = useCallback(() => {
    if (!canPlay) return;
    setState("speaking");
    setErrorState(null);
  }, [canPlay]);

  const stopPlaying = useCallback(() => {
    if (state !== "speaking") return;
    setState("idle");
  }, [state]);

  const complete = useCallback(() => {
    setState("completed");
    setErrorState(null);
    setRetryCount(0);
  }, []);

  const resetToIdle = useCallback(() => {
    setState("idle");
    setErrorState(null);
  }, []);

  const setError = useCallback((msg: string) => {
    setState("error");
    setErrorState(msg);
  }, []);

  const retry = useCallback(() => {
    if (retryCount >= MAX_RETRIES) {
      setErrorState(`Maximum retry attempts (${MAX_RETRIES}) exceeded. Please try a different approach.`);
      return;
    }
    setRetryCount((prev) => prev + 1);
    setState("retrying");
    setErrorState(null);
  }, [retryCount]);

  const reset = useCallback(() => {
    setState("idle");
    setErrorState(null);
    setRetryCount(0);
  }, []);

  return {
    state,
    error,
    isProcessing,
    isRecording,
    isPlaying,
    canRecord,
    canPlay,
    retryCount,
    maxRetries: MAX_RETRIES,

    prepare,
    startListening,
    startProcessing,
    startPlaying,
    stopPlaying,
    complete,
    resetToIdle,
    setError,
    retry,
    reset,
  };
}
