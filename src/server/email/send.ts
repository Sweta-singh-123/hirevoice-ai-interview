/**
 * High-level email sending functions for workflow events.
 */

import "server-only";

import { getEmailService } from "@/server/email/email-service";
import { appendAuditLog } from "@/server/audit";
import { db } from "@/server/db";

export interface SendOfferEmailInput {
  organizationId: string;
  candidateEmail: string;
  candidateName: string;
  jobTitle: string;
  offerExpiryDate: Date;
  publicMessage?: string;
  offerId: string;
}

/**
 * Send offer email to candidate.
 * Records delivery status in EmailLog.
 */
export async function sendOfferEmail(input: SendOfferEmailInput): Promise<void> {
  const {
    organizationId,
    candidateEmail,
    candidateName,
    jobTitle,
    offerExpiryDate,
    publicMessage,
    offerId,
  } = input;

  const expiryDate = new Date(offerExpiryDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #333; line-height: 1.6; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f9f9f9; padding: 20px; text-align: center; border-radius: 8px; margin-bottom: 30px; }
          .header h1 { margin: 0; color: #000; }
          .offer-box { background: #e8f5e9; border-left: 4px solid #4caf50; padding: 20px; margin: 20px 0; border-radius: 4px; }
          .offer-title { font-size: 18px; font-weight: 600; color: #1b5e20; margin-bottom: 10px; }
          .offer-details { margin: 15px 0; }
          .detail-label { font-weight: 600; color: #333; }
          .detail-value { color: #666; margin: 5px 0; }
          .deadline { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px; }
          .cta-button { display: inline-block; background: #4caf50; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; margin: 20px 0; font-weight: 600; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Offer Extended</h1>
            <p>Congratulations on your next steps!</p>
          </div>

          <p>Hi ${candidateName},</p>
          <p>We're pleased to extend an offer for the <strong>${jobTitle}</strong> position at Enfec Solutions.</p>

          <div class="offer-box">
            <div class="offer-title">Offer Details</div>
            <div class="offer-details">
              <div class="detail-label">Position:</div>
              <div class="detail-value">${jobTitle}</div>
            </div>
          </div>

          ${publicMessage ? `
          <div class="offer-details">
            <div class="detail-label">Message from Our Team:</div>
            <div class="detail-value">${publicMessage}</div>
          </div>
          ` : ""}

          <div class="deadline">
            <strong>⏰ Response Deadline:</strong> ${expiryDate}
          </div>

          <p>Please review the offer details and let us know if you'd like to accept. You can respond through your candidate portal.</p>

          <div style="text-align: center;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://app.enfec.com"}/candidate/offers" class="cta-button">View Offer</a>
          </div>

          <p>If you have any questions about the offer, please don't hesitate to reach out to our team.</p>

          <div class="footer">
            <p>© 2026 Enfec Solutions. All rights reserved.</p>
            <p>This is an automated email. Please do not reply directly.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  const text = `
Offer for ${jobTitle}

Hi ${candidateName},

We're pleased to extend an offer for the ${jobTitle} position at Enfec Solutions.

Response Deadline: ${expiryDate}

${publicMessage ? `Message: ${publicMessage}\n` : ""}

Please review the offer and let us know if you accept by visiting your candidate portal.

© 2026 Enfec Solutions.
  `;

  try {
    const emailService = getEmailService();
    const result = await emailService.send({
      to: candidateEmail,
      subject: `Offer: ${jobTitle}`,
      html,
      text,
    });

    // Log delivery status
    await db.emailLog.create({
      data: {
        provider: "resend",
        template: "offer",
        recipient: candidateEmail,
        status: result.ok ? "SENT" : "FAILED",
        providerMessageId: result.ok ? result.messageId : undefined,
        errorMessage: !result.ok ? result.error : undefined,
        errorCode: !result.ok ? result.code : undefined,
      },
    });
  } catch (error) {
    // Log error but don't throw - workflow should not fail if email fails
    console.error("[email] Failed to send offer email:", error);
    await db.emailLog.create({
      data: {
        provider: "resend",
        template: "offer",
        recipient: candidateEmail,
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Unknown error",
      },
    });
  }
}
