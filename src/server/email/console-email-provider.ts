/**
 * Console email provider for development.
 * Logs emails to server console instead of sending them.
 */

import "server-only";

import { EmailProvider, EmailInput, EmailSendResult } from "./email-types";

export class ConsoleEmailProvider implements EmailProvider {
  name = "console";

  isConfigured(): boolean {
    return true; // Always available as development fallback
  }

  async send(input: EmailInput): Promise<EmailSendResult> {
    if (process.env.NODE_ENV === "production") {
      return {
        ok: false,
        error: "Console email provider cannot be used in production",
        code: "PRODUCTION_BLOCKED",
      };
    }

    const messageId = `dev-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    console.log(
      "\n╔════════════════════════════════════════════════════════════════╗",
    );
    console.log(
      "║         [DEV] EMAIL WOULD BE SENT VIA CONSOLE PROVIDER         ║",
    );
    console.log(
      "╠════════════════════════════════════════════════════════════════╣",
    );
    console.log(`║ To:       ${input.to.padEnd(56)} ║`);
    console.log(`║ Subject:  ${input.subject.substring(0, 56).padEnd(56)} ║`);
    if (input.replyTo) {
      console.log(`║ Reply-To: ${input.replyTo.substring(0, 54).padEnd(56)} ║`);
    }
    console.log(
      "╠════════════════════════════════════════════════════════════════╣",
    );
    console.log("║ HTML BODY:                                                     ║");
    console.log(
      "╠════════════════════════════════════════════════════════════════╣",
    );

    // Extract text content from HTML for readability
    const textContent = input.html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .substring(0, 500);

    console.log(textContent);
    if (textContent.length === 500) {
      console.log("... (truncated)");
    }

    console.log(
      "╠════════════════════════════════════════════════════════════════╣",
    );
    console.log(`║ Message ID: ${messageId.padEnd(51)} ║`);
    console.log(
      "╚════════════════════════════════════════════════════════════════╝\n",
    );

    return {
      ok: true,
      messageId,
      provider: this.name,
    };
  }
}

export const consoleEmailProvider = new ConsoleEmailProvider();
