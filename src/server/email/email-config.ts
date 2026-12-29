/**
 * Email configuration from environment variables.
 * Server-side only.
 */

import "server-only";

export type EmailProviderName = "resend" | "console";

export interface EmailConfig {
  provider: EmailProviderName;
  from: string;
  replyTo?: string;
  appBaseUrl: string;
  resendApiKey?: string;
}

export function getEmailConfig(): EmailConfig {
  const provider = (process.env.EMAIL_PROVIDER || "console") as EmailProviderName;
  const from = process.env.EMAIL_FROM || "onboarding@resend.dev";
  const replyTo = process.env.EMAIL_REPLY_TO;
  const appBaseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const resendApiKey = process.env.RESEND_API_KEY;

  // Validate production requirements
  if (process.env.NODE_ENV === "production") {
    if (provider !== "resend") {
      throw new Error(
        'EMAIL_PROVIDER must be "resend" in production (not console).',
      );
    }

    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY is required in production.");
    }

    if (!from || from === "noreply@hirevoice.example") {
      console.warn("[Email Config] Using default FROM address in production.");
    }
  }

  return {
    provider,
    from,
    replyTo,
    appBaseUrl,
    resendApiKey,
  };
}

export function validateEmailConfig(config: EmailConfig): boolean {
  if (!config.from || config.from.trim() === "") {
    throw new Error("EMAIL_FROM is required.");
  }

  if (!config.appBaseUrl || !config.appBaseUrl.startsWith("http")) {
    throw new Error("APP_BASE_URL must be a valid HTTP(S) URL.");
  }

  if (config.provider === "resend" && !config.resendApiKey) {
    throw new Error(
      'Resend provider selected but RESEND_API_KEY not configured.',
    );
  }

  return true;
}
