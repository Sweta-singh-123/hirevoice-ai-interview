import { afterEach, describe, expect, it, vi } from "vitest";
import { createInterviewSessionToken, verifyInterviewSessionToken } from "@/server/candidate-session";

const INTERVIEW_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_INTERVIEW_ID = "22222222-2222-4222-8222-222222222222";

afterEach(() => {
  vi.useRealTimers();
});

describe("candidate interview session tokens", () => {
  it("verifies successfully for the exact interview it was issued for", () => {
    const { token } = createInterviewSessionToken(INTERVIEW_ID);
    expect(verifyInterviewSessionToken(token, INTERVIEW_ID)).toBe(true);
  });

  it("is scoped to a single interview — rejected for any other interviewId", () => {
    const { token } = createInterviewSessionToken(INTERVIEW_ID);
    expect(verifyInterviewSessionToken(token, OTHER_INTERVIEW_ID)).toBe(false);
  });

  it("rejects a missing token", () => {
    expect(verifyInterviewSessionToken(undefined, INTERVIEW_ID)).toBe(false);
    expect(verifyInterviewSessionToken(null, INTERVIEW_ID)).toBe(false);
  });

  it("rejects a tampered signature", () => {
    const { token } = createInterviewSessionToken(INTERVIEW_ID);
    const [payload] = token.split(".");
    const tampered = `${payload}.not-the-real-signature`;
    expect(verifyInterviewSessionToken(tampered, INTERVIEW_ID)).toBe(false);
  });

  it("rejects a malformed token", () => {
    expect(verifyInterviewSessionToken("not-a-real-token", INTERVIEW_ID)).toBe(false);
  });

  it("expires after its TTL — valid immediately, invalid once time advances past 2 hours", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const { token } = createInterviewSessionToken(INTERVIEW_ID);
    expect(verifyInterviewSessionToken(token, INTERVIEW_ID)).toBe(true);

    // Just under 2 hours: still valid.
    vi.setSystemTime(new Date("2026-01-01T01:59:00Z"));
    expect(verifyInterviewSessionToken(token, INTERVIEW_ID)).toBe(true);

    // Just past 2 hours: expired.
    vi.setSystemTime(new Date("2026-01-01T02:00:01Z"));
    expect(verifyInterviewSessionToken(token, INTERVIEW_ID)).toBe(false);
  });
});
