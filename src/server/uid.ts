import "server-only";
import { randomInt } from "crypto";
import { db } from "./db";

// Charset excludes visually ambiguous characters (0/O, 1/I/L).
const UID_CHARSET = "ACDEFGHJKLMNPQRTUVWXY346789";
const UID_SUFFIX_LENGTH = 6;
const MAX_GENERATION_ATTEMPTS = 5;

function randomSuffix(): string {
  let suffix = "";
  for (let i = 0; i < UID_SUFFIX_LENGTH; i += 1) {
    // crypto.randomInt is cryptographically secure — never Math.random().
    suffix += UID_CHARSET[randomInt(0, UID_CHARSET.length)];
  }
  return suffix;
}

/**
 * Formats a candidate-facing interview UID, e.g. "ENF-INT-2026-A7K9P2".
 * Never derived from a sequential database id — always fresh random bytes.
 */
export function formatInterviewUid(year: number = new Date().getFullYear()): string {
  return `ENF-INT-${year}-${randomSuffix()}`;
}

/**
 * Generates a guaranteed-unique interview UID by checking the database and
 * retrying on the (extremely unlikely) collision. The `uid` column also has
 * a unique constraint as the hard backstop.
 */
export async function generateUniqueInterviewUid(): Promise<string> {
  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt += 1) {
    const candidate = formatInterviewUid();
    const existing = await db.interviewUID.findUnique({ where: { uid: candidate } });
    if (!existing) return candidate;
  }
  throw new Error("Could not generate a unique interview UID after several attempts.");
}
