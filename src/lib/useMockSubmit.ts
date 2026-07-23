"use client";

import { useState } from "react";

export type MockSubmitStatus = "idle" | "submitting" | "success";

export function useMockSubmit(delayMs = 700) {
  const [status, setStatus] = useState<MockSubmitStatus>("idle");

  const submit = async () => {
    setStatus("submitting");
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    setStatus("success");
  };

  const reset = () => setStatus("idle");

  return { status, submit, reset };
}
