/**
 * Resend email provider.
 * Real email delivery via Resend HTTP API.
 */

import "server-only";

import { Resend } from "resend";
import { EmailProvider, EmailInput, EmailSendResult } from "./email-types";

export class ResendEmailProvider implements EmailProvider {
  name = "resend";
  private client: Resend | null = null;

  constructor(apiKey?: string) {
    if (apiKey) {
      this.client = new Resend(apiKey);
    }
  }

  isConfigured(): boolean {
    return !!this.client;
  }

  async send(input: EmailInput): Promise<EmailSendResult> {
    if (!this.client) {
      return {
        ok: false,
        error: "Resend provider not configured",
        code: "NOT_CONFIGURED",
      };
    }

    try {
      const response = await this.client.emails.send({
        from: input.to.includes("@") ? input.to : `noreply@enfec.com`,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: input.replyTo,
        headers: input.headers,
      });

      if (response.error) {
        const errorMsg = response.error.message || "Unknown Resend error";
        return {
          ok: false,
          error: errorMsg,
          code: "RESEND_ERROR",
        };
      }

      if (!response.data?.id) {
        return {
          ok: false,
          error: "No message ID in Resend response",
          code: "INVALID_RESPONSE",
        };
      }

      return {
        ok: true,
        messageId: response.data.id,
        provider: this.name,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error sending email";
      return {
        ok: false,
        error: message,
        code: "NETWORK_ERROR",
      };
    }
  }
}

let cachedProvider: ResendEmailProvider | null = null;

export function getResendProvider(apiKey?: string): ResendEmailProvider {
  if (!cachedProvider) {
    cachedProvider = new ResendEmailProvider(apiKey);
  }
  return cachedProvider;
}
