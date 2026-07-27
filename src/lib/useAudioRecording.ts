"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SUPPORTED_AUDIO_MIMES } from "@/server/voice/stt-types";

export type RecordingStatus = "idle" | "recording" | "recorded" | "error";

interface AudioRecordingError {
  message: string;
  code?: string;
}

interface AudioRecordingState {
  isSupported: boolean;
  status: RecordingStatus;
  durationSeconds: number;
  audioBlob: Blob | null;
  mimeType: string | null;
  error: AudioRecordingError | null;
}

interface AudioRecordingActions {
  startRecording(): Promise<void>;
  stopRecording(): Promise<void>;
  retryRecording(): void;
  clearRecording(): void;
}

const MAX_RECORDING_DURATION_MS = 60 * 1000; // 60 seconds

/**
 * Hook for managing browser microphone recording using MediaRecorder.
 *
 * Usage:
 * const recording = useAudioRecording();
 *
 * if (!recording.isSupported) {
 *   return <p>Recording not supported in this browser</p>;
 * }
 *
 * return (
 *   <>
 *     {recording.status === 'recording' && <p>{recording.durationSeconds}s</p>}
 *     {recording.status === 'idle' && <button onClick={() => recording.startRecording()}>Record</button>}
 *     {recording.status === 'recording' && <button onClick={() => recording.stopRecording()}>Stop</button>}
 *     {recording.status === 'recorded' && <button onClick={() => recording.retryRecording()}>Retry</button>}
 *   </>
 * );
 */
export function useAudioRecording(): AudioRecordingState & AudioRecordingActions {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const maxDurationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check browser support to initialize state
  const getSupportedMimeType = useCallback((): string | null => {
    for (const mime of SUPPORTED_AUDIO_MIMES) {
      if (MediaRecorder.isTypeSupported(mime.split(";")[0])) {
        return mime.split(";")[0];
      }
    }
    return null;
  }, []);

  const browserSupported =
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices !== "undefined" &&
    typeof navigator.mediaDevices.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined" &&
    getSupportedMimeType() !== null;

  const [isSupported] = useState(browserSupported);
  const [status, setStatus] = useState<RecordingStatus>("idle");
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [error, setError] = useState<AudioRecordingError | null>(null);


  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      if (maxDurationTimeoutRef.current) {
        clearTimeout(maxDurationTimeoutRef.current);
      }
      if (mediaRecorderRef.current) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Already stopped
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    if (!isSupported) {
      setError({ message: "Recording not supported in this browser", code: "UNSUPPORTED" });
      setStatus("error");
      return;
    }

    if (status === "recording") {
      return; // Already recording
    }

    setError(null);
    chunksRef.current = [];

    try {
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Determine MIME type
      const selectedMimeType = getSupportedMimeType();
      if (!selectedMimeType) {
        throw new Error("No supported audio MIME type");
      }
      setMimeType(selectedMimeType);

      // Create MediaRecorder
      const recorder = new MediaRecorder(stream, { mimeType: selectedMimeType });
      mediaRecorderRef.current = recorder;

      // Collect audio chunks
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      // Handle recording stop
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: selectedMimeType });

        if (blob.size === 0) {
          setError({ message: "Recording is empty", code: "EMPTY_RECORDING" });
          setStatus("error");
          return;
        }

        setAudioBlob(blob);
        setStatus("recorded");

        // Stop media tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      // Handle recorder errors
      recorder.onerror = (event: Event) => {
        const errorCode = (event as unknown as { error: string }).error || "UNKNOWN";
        const errorMessage = `Recording error: ${errorCode}`;

        if (errorCode === "NotAllowedError") {
          setError({ message: "Microphone permission denied", code: "PERMISSION_DENIED" });
        } else if (errorCode === "NotFoundError") {
          setError({ message: "No microphone found", code: "NO_MICROPHONE" });
        } else {
          setError({ message: errorMessage, code: errorCode });
        }

        setStatus("error");

        // Cleanup
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      // Start recording
      recorder.start();
      setStatus("recording");
      setDurationSeconds(0);

      // Start timer
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      timerIntervalRef.current = setInterval(() => {
        setDurationSeconds((prev) => prev + 1);
      }, 1000);

      // Stop recording after max duration
      if (maxDurationTimeoutRef.current) {
        clearTimeout(maxDurationTimeoutRef.current);
      }
      maxDurationTimeoutRef.current = setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          mediaRecorderRef.current.stop();
          if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
          }
        }
      }, MAX_RECORDING_DURATION_MS);
    } catch (err) {
      const errorCode = (err as unknown as { name: string } | null)?.name || "UNKNOWN";
      const errorMessage =
        err instanceof Error ? err.message : "Failed to start recording";

      if (errorCode === "NotAllowedError") {
        setError({ message: "Microphone permission denied", code: "PERMISSION_DENIED" });
      } else if (errorCode === "NotFoundError") {
        setError({ message: "No microphone found", code: "NO_MICROPHONE" });
      } else {
        setError({ message: errorMessage, code: errorCode });
      }

      setStatus("error");

      // Cleanup
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    }
  }, [isSupported, status, getSupportedMimeType]);

  const stopRecording = useCallback(async () => {
    if (status !== "recording") {
      return;
    }

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }

    if (maxDurationTimeoutRef.current) {
      clearTimeout(maxDurationTimeoutRef.current);
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }, [status]);

  const retryRecording = useCallback(() => {
    // Clear previous recording
    setAudioBlob(null);
    setMimeType(null);
    setError(null);
    setDurationSeconds(0);
    setStatus("idle");
    chunksRef.current = [];

    // Cleanup media
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    if (maxDurationTimeoutRef.current) {
      clearTimeout(maxDurationTimeoutRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const clearRecording = useCallback(() => {
    setAudioBlob(null);
    setMimeType(null);
    setError(null);
    setDurationSeconds(0);
    setStatus("idle");
    chunksRef.current = [];
  }, []);

  return {
    isSupported,
    status,
    durationSeconds,
    audioBlob,
    mimeType,
    error,
    startRecording,
    stopRecording,
    retryRecording,
    clearRecording,
  };
}
