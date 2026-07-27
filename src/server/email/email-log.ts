/**
 * Email delivery logging.
 * Tracks email sends for audit and support purposes.
 */

import "server-only";

import { db } from "@/server/db";
import { EmailSendResult } from "./email-types";

export async function logEmailSend(
  template: string,
  recipient: string,
  result: EmailSendResult,
  options?: {
    interviewId?: string;
    candidateId?: string;
  },
): Promise<void> {
  try {
    const provider = result.ok ? "resend" : "resend";
    const status = result.ok ? "SENT" : "FAILED";
    const providerMessageId = result.ok ? result.messageId : undefined;
    const errorCode = !result.ok ? result.code : undefined;
    const errorMessage = !result.ok ? result.error : undefined;

    await db.emailLog.create({
      data: {
        provider,
        template,
        recipient,
        status: status as "SENT" | "FAILED" | "QUEUED",
        providerMessageId,
        interviewId: options?.interviewId,
        candidateId: options?.candidateId,
        errorCode,
        errorMessage,
        sentAt: result.ok ? new Date() : undefined,
      },
    });
  } catch (error) {
    // Don't throw if logging fails - just log it
    console.error("[Email Log] Failed to log email send:", error);
  }
}

export async function getEmailLogs(
  options?: {
    recipient?: string;
    interviewId?: string;
    candidateId?: string;
    template?: string;
    limit?: number;
  },
) {
  const limit = options?.limit || 100;

  return db.emailLog.findMany({
    where: {
      recipient: options?.recipient,
      interviewId: options?.interviewId,
      candidateId: options?.candidateId,
      template: options?.template,
    },
    orderBy: {
      createdAt: "desc",
    },
    take: limit,
  });
}
