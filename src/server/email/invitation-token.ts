/**
 * Secure invitation token generation and validation.
 * Uses cryptographically secure random tokens with bcrypt hashing.
 */

import "server-only";

import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/server/db";

const TOKEN_LENGTH = 32; // 32 bytes = 256 bits
const TOKEN_EXPIRY_HOURS = 7 * 24; // 7 days

/**
 * Generate a secure invitation token.
 * Returns the raw token (to be sent in the invite link) and the hash (to be stored in DB).
 */
export function generateInvitationToken(): {
  token: string;
  hash: string;
} {
  const randomToken = randomBytes(TOKEN_LENGTH).toString("hex");
  return {
    token: randomToken,
    hash: randomToken, // Will be hashed before storage
  };
}

/**
 * Create an invitation token for a candidate and interview.
 * Stores the token hash in the database.
 */
export async function createInvitationToken(
  interviewId: string,
  candidateId: string,
): Promise<string> {
  const { token } = generateInvitationToken();
  const tokenHash = await bcrypt.hash(token, 10);

  const expiresAt = new Date(
    Date.now() + TOKEN_EXPIRY_HOURS * 60 * 60 * 1000,
  );

  await db.candidateInvitationToken.create({
    data: {
      tokenHash,
      interviewId,
      candidateId,
      expiresAt,
    },
  });

  return token;
}

/**
 * Validate and resolve an invitation token.
 * Returns the interview if valid, null if invalid/expired/revoked.
 */
export async function validateInvitationToken(
  token: string,
): Promise<{
  interviewId: string;
  candidateId: string;
  interview: {
    id: string;
    uid: { uid: string } | null;
    application: {
      candidate: {
        id: string;
        fullName: string;
        email: string;
      };
    };
  };
} | null> {
  try {
    // Find all tokens that haven't expired or been revoked
    const tokens = await db.candidateInvitationToken.findMany({
      where: {
        expiresAt: {
          gt: new Date(),
        },
        revokedAt: null,
        usedAt: null,
      },
      include: {
        interview: {
          include: {
            application: {
              include: {
                candidate: true,
              },
            },
            uid: true,
          },
        },
      },
    });

    // Check token against stored hashes
    for (const storedToken of tokens) {
      const isValid = await bcrypt.compare(token, storedToken.tokenHash);
      if (isValid) {
        // Mark as used
        await db.candidateInvitationToken.update({
          where: { id: storedToken.id },
          data: { usedAt: new Date() },
        });

        return {
          interviewId: storedToken.interviewId,
          candidateId: storedToken.candidateId,
          interview: storedToken.interview,
        };
      }
    }

    return null;
  } catch (error) {
    console.error("[Invitation Token] Validation error:", error);
    return null;
  }
}

/**
 * Revoke all invitation tokens for an interview.
 * Used when interview is rescheduled or cancelled.
 */
export async function revokeInterviewTokens(
  interviewId: string,
): Promise<void> {
  await db.candidateInvitationToken.updateMany({
    where: {
      interviewId,
      usedAt: null, // Only revoke unused tokens
    },
    data: {
      revokedAt: new Date(),
    },
  });
}
