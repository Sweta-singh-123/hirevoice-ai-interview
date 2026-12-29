"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Minimal typing for the browser speech recognition API, which TypeScript does not ship.
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

/** Reads text aloud and turns speech into text using the browser's own voice features. */
export function useBrowserSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);

  const stop = useCallback(() => {
    if (recognition.current) {
      recognition.current.onresult = null;
      recognition.current.abort();
      recognition.current = null;
    }
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setListening(false);
  }, []);

  useEffect(() => stop, [stop]);

  const speak = useCallback((text: string) => {
    if (!window.speechSynthesis) {
      setError("This browser cannot read aloud. Please read the question on screen.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  /** Starts the microphone, or stops it if it is already on. New words are added after `typed`. */
  const toggleMic = (typed: string, onText: (text: string) => void) => {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const w = window as SpeechWindow;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Voice input is not supported in this browser. Use Chrome, or type your answer.");
      return;
    }
    window.speechSynthesis?.cancel();
    const r = new Ctor();
    const prefix = typed ? `${typed.trim()} ` : "";
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) =>
      onText(prefix + Array.from(e.results, (result) => result[0].transcript).join(""));
    r.onerror = (e) => setError(`Microphone error: ${e.error}. You can type your answer instead.`);
    r.onend = () => setListening(false);
    recognition.current = r;
    setError(null);
    r.start();
    setListening(true);
  };

  return { speaking, listening, error, speak, stop, toggleMic };
}
