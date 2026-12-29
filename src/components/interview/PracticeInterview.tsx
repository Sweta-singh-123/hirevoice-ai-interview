"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

const QUESTIONS = [
  "Tell me about yourself and the kind of work you enjoy.",
  "Describe a project you are proud of. What was your part in it?",
  "Tell me about a difficult bug or problem. How did you solve it?",
  "How do you handle feedback that you disagree with?",
];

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

/** Runs entirely in the browser: nothing is saved, so every visitor can try it. */
export function PracticeInterview() {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [answer, setAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const done = index >= QUESTIONS.length;

  const stopVoice = () => {
    if (recognition.current) {
      recognition.current.onresult = null;
      recognition.current.abort();
      recognition.current = null;
    }
    window.speechSynthesis?.cancel();
    setListening(false);
  };

  useEffect(
    () => () => {
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const readAloud = () => {
    if (!window.speechSynthesis) {
      setNotice("This browser cannot read aloud. Please read the question on screen.");
      return;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(QUESTIONS[index]));
  };

  const toggleMic = () => {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const w = window as SpeechWindow;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setNotice("Voice input is not supported in this browser. Try Chrome, or type your answer.");
      return;
    }
    window.speechSynthesis?.cancel();
    const r = new Ctor();
    const typed = answer ? `${answer.trim()} ` : "";
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) =>
      setAnswer(typed + Array.from(e.results, (result) => result[0].transcript).join(""));
    r.onerror = (e) => setNotice(`Microphone error: ${e.error}. You can type your answer instead.`);
    r.onend = () => setListening(false);
    recognition.current = r;
    setNotice("");
    r.start();
    setListening(true);
  };

  const next = () => {
    stopVoice();
    setAnswers((a) => [...a, answer.trim()]);
    setAnswer("");
    setIndex((i) => i + 1);
  };

  const restart = () => {
    stopVoice();
    setAnswers([]);
    setAnswer("");
    setIndex(0);
  };

  return (
    <section className="flex flex-1 justify-center bg-surface-muted py-12">
      <Container className="flex justify-center">
        <div className="w-full max-w-2xl space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Practice interview</h1>
            <p className="mt-1 text-sm text-muted">
              A demo using your browser&apos;s voice features. Nothing is saved or scored. Voice input
              may send audio to your browser&apos;s speech service.
            </p>
          </div>

          {done ? (
            <Card>
              <h2 className="text-lg font-semibold text-foreground">Your answers</h2>
              <ol className="mt-4 space-y-4">
                {QUESTIONS.map((question, i) => (
                  <li key={question}>
                    <p className="text-sm font-semibold text-foreground">{question}</p>
                    <p className="mt-1 text-sm text-muted">{answers[i]}</p>
                  </li>
                ))}
              </ol>
              <Button className="mt-6" onClick={restart}>
                Start again
              </Button>
            </Card>
          ) : (
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Question {index + 1} of {QUESTIONS.length}
              </p>
              <p className="mt-2 text-lg font-semibold text-foreground">{QUESTIONS[index]}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="secondary" size="sm" onClick={readAloud}>
                  Play question
                </Button>
                <Button variant="secondary" size="sm" onClick={toggleMic}>
                  {listening ? "Stop microphone" : "Answer by voice"}
                </Button>
              </div>
              <label htmlFor="answer" className="mt-4 block text-sm font-medium text-foreground">
                Your answer
              </label>
              <textarea
                id="answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                readOnly={listening}
                placeholder="Speak or type your answer"
                className="mt-2 min-h-32 w-full rounded border border-border bg-surface p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              {notice && (
                <p role="alert" className="mt-2 text-xs font-medium text-brand-600">
                  {notice}
                </p>
              )}
              <Button className="mt-4" onClick={next} disabled={!answer.trim()}>
                {index === QUESTIONS.length - 1 ? "Finish" : "Next question"}
              </Button>
            </Card>
          )}
        </div>
      </Container>
    </section>
  );
}
