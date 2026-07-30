/**
 * Email service.
 * Orchestrates email sending with provider abstraction.
 */

import "server-only";

import {
  EmailProvider,
  EmailInput,
  EmailSendResult,
  OtpEmailData,
  InterviewInvitationEmailData,
  InterviewRescheduleEmailData,
  InterviewCancellationEmailData,
} from "./email-types";
import { getEmailConfig, validateEmailConfig } from "./email-config";
import { consoleEmailProvider } from "./console-email-provider";
import { getResendProvider } from "./resend-email-provider";
import { InvalidEmailError } from "./email-errors";
import { normalizeTimezone } from "./timezone-map";

class EmailService {
  private provider: EmailProvider | null = null;
  private config = getEmailConfig();

  constructor() {
    validateEmailConfig(this.config);
    this.initializeProvider();
  }

  private initializeProvider() {
    switch (this.config.provider) {
      case "resend":
        this.provider = getResendProvider(this.config.resendApiKey);
        break;
      case "console":
        this.provider = consoleEmailProvider;
        break;
      default:
        this.provider = consoleEmailProvider;
    }
  }

  private validateEmail(email: string): void {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new InvalidEmailError(email);
    }
  }

  async send(input: EmailInput): Promise<EmailSendResult> {
    if (!this.provider) {
      return {
        ok: false,
        error: "Email provider not initialized",
        code: "PROVIDER_NOT_INITIALIZED",
      };
    }

    this.validateEmail(input.to);

    const emailInput: EmailInput = {
      ...input,
      from: input.from || this.config.from,
      replyTo: input.replyTo || this.config.replyTo,
    };

    return this.provider.send(emailInput);
  }

  async sendOtpEmail(data: OtpEmailData): Promise<EmailSendResult> {
    const html = this.renderOtpTemplate(data);
    const text = `Your verification code is: ${data.otpCode}. It expires in ${data.expiryMinutes} minutes.`;

    return this.send({
      to: data.email,
      subject: "Your verification code",
      html,
      text,
    });
  }

  async sendInterviewInvitation(
    data: InterviewInvitationEmailData,
  ): Promise<EmailSendResult> {
    const html = this.renderInterviewInvitationTemplate(data);

    return this.send({
      to: data.email,
      subject: `Interview invitation: ${data.jobRole}`,
      html,
    });
  }

  async sendInterviewReschedule(
    data: InterviewRescheduleEmailData,
  ): Promise<EmailSendResult> {
    const html = this.renderInterviewRescheduleTemplate(data);

    return this.send({
      to: data.email,
      subject: `Interview rescheduled: ${data.jobRole}`,
      html,
    });
  }

  async sendInterviewCancellation(
    data: InterviewCancellationEmailData,
  ): Promise<EmailSendResult> {
    const html = this.renderInterviewCancellationTemplate(data);

    return this.send({
      to: data.email,
      subject: `Interview cancelled: ${data.jobRole}`,
      html,
    });
  }

  private renderOtpTemplate(data: OtpEmailData): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .code-box { background: #f5f5f5; border: 1px solid #e0e0e0; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px; }
            .code { font-size: 32px; font-weight: bold; letter-spacing: 4px; font-family: monospace; color: #000; }
            .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 10px 15px; margin: 15px 0; font-size: 14px; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Verification Code</h1>
            </div>
            <p>Hi ${data.candidateName},</p>
            <p>Your verification code for ${data.interviewContext || "interview access"} is:</p>
            <div class="code-box">
              <div class="code">${data.otpCode}</div>
            </div>
            <p>This code expires in <strong>${data.expiryMinutes} minutes</strong>.</p>
            <div class="warning">
              ⚠️ <strong>Security:</strong> Never share this code. Enfec will never ask for it via email or phone.
            </div>
            <p>If you didn't request this code, you can ignore this email.</p>
            <div class="footer">
              <p>© 2026 Enfec Solutions. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private renderInterviewInvitationTemplate(
    data: InterviewInvitationEmailData,
  ): string {
    const accessUrl = `${this.config.appBaseUrl}/interview/access`;
    const normalizedTz = normalizeTimezone(data.timezone);
    const dateTime = new Date(data.scheduledAt).toLocaleString("en-US", {
      timeZone: normalizedTz,
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });

    // inviteToken now contains the UID
    const uid = data.inviteToken;

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #333; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #f9f9f9; padding: 20px; text-align: center; border-radius: 8px; margin-bottom: 30px; }
            .header h1 { margin: 0; color: #000; }
            .header p { margin: 5px 0; color: #666; }
            .details { background: #f5f5f5; border-left: 4px solid #d32f2f; padding: 15px; margin: 20px 0; border-radius: 4px; }
            .detail-item { margin: 10px 0; }
            .detail-label { font-weight: 600; color: #333; }
            .detail-value { color: #666; margin-left: 10px; }
            .uid-box { background: #fff3e0; border: 2px solid #ff9800; padding: 15px; margin: 20px 0; border-radius: 4px; text-align: center; }
            .uid-label { font-size: 12px; color: #666; margin-bottom: 8px; }
            .uid-code { font-size: 28px; font-weight: bold; letter-spacing: 2px; font-family: monospace; color: #d32f2f; }
            .cta-button { display: inline-block; background: #d32f2f; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; margin: 20px 0; font-weight: 600; }
            .requirements { background: #e3f2fd; border-left: 4px solid #1976d2; padding: 15px; margin: 20px 0; border-radius: 4px; }
            .requirements h3 { margin-top: 0; color: #1976d2; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Interview Invitation</h1>
              <p>You're invited to interview with ${data.recruiterName || "Enfec Solutions"}</p>
            </div>

            <p>Hi ${data.candidateName},</p>
            <p>We're excited to move forward with your application for the <strong>${data.jobRole}</strong> position.</p>

            <div class="details">
              <div class="detail-item">
                <span class="detail-label">📅 Date & Time:</span>
                <span class="detail-value">${dateTime}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">⏱️ Duration:</span>
                <span class="detail-value">${data.durationMinutes} minutes</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">🎯 Interview Type:</span>
                <span class="detail-value">${data.interviewType.replace(/_/g, " ")}</span>
              </div>
            </div>

            <div class="uid-box">
              <div class="uid-label">Your Interview UID</div>
              <div class="uid-code">${uid}</div>
            </div>

            <div style="text-align: center; margin: 20px 0;">
              <p style="margin-bottom: 10px;"><strong>To start your interview:</strong></p>
              <ol style="text-align: left; display: inline-block;">
                <li>Go to <a href="${accessUrl}">${accessUrl}</a></li>
                <li>Enter your UID: <code style="background: #f5f5f5; padding: 2px 6px; border-radius: 3px; font-weight: bold;">${uid}</code></li>
                <li>Enter your email address</li>
                <li>Verify with the code sent to your email</li>
              </ol>
            </div>

            <div style="text-align: center; margin: 20px 0;">
              <a href="${accessUrl}" class="cta-button">Go to Interview Access</a>
            </div>

            <div class="requirements">
              <h3>Requirements</h3>
              <ul style="margin: 10px 0; padding-left: 20px;">
                <li>Microphone access enabled</li>
                <li>Quiet environment recommended</li>
                <li>Stable internet connection</li>
                <li>Modern web browser</li>
              </ul>
            </div>

            <p>If you have questions or need to reschedule, please reach out to our team.</p>

            <div class="footer">
              <p>© 2026 Enfec Solutions. All rights reserved.</p>
              <p>This is an automated email. Please do not reply directly.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private renderInterviewRescheduleTemplate(
    data: InterviewRescheduleEmailData,
  ): string {
    const interviewLink = `${this.config.appBaseUrl}/candidate/invite/${data.inviteToken}`;
    const normalizedTz = normalizeTimezone(data.newTimezone);
    const newDateTime = new Date(data.newScheduledAt).toLocaleString("en-US", {
      timeZone: normalizedTz,
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #333; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #fff3e0; border-left: 4px solid #ff9800; padding: 20px; border-radius: 4px; margin-bottom: 20px; }
            .details { background: #f5f5f5; padding: 15px; margin: 20px 0; border-radius: 4px; }
            .cta-button { display: inline-block; background: #d32f2f; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; margin: 20px 0; font-weight: 600; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2 style="margin: 0;">Interview Rescheduled</h2>
              <p style="margin: 10px 0 0 0;">Your interview has been moved to a new date and time.</p>
            </div>

            <p>Hi ${data.candidateName},</p>
            <p>Your interview for the <strong>${data.jobRole}</strong> position has been rescheduled.</p>

            <div class="details">
              <p><strong>New Date & Time:</strong><br>${newDateTime}</p>
              <p><strong>Duration:</strong> ${data.durationMinutes} minutes</p>
            </div>

            <p>Please make sure you have microphone access and a stable internet connection for the new time.</p>

            <div style="text-align: center;">
              <a href="${interviewLink}" class="cta-button">View Interview Details</a>
            </div>

            <p>If you have any questions or cannot attend at the new time, please let us know as soon as possible.</p>

            <div class="footer">
              <p>© 2026 Enfec Solutions. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private renderInterviewCancellationTemplate(
    data: InterviewCancellationEmailData,
  ): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #333; line-height: 1.6; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #ffebee; border-left: 4px solid #c62828; padding: 20px; border-radius: 4px; margin-bottom: 20px; }
            .details { background: #f5f5f5; padding: 15px; margin: 20px 0; border-radius: 4px; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2 style="margin: 0;">Interview Cancelled</h2>
              <p style="margin: 10px 0 0 0;">Your interview for the ${data.jobRole} position has been cancelled.</p>
            </div>

            <p>Hi ${data.candidateName},</p>
            <p>We regret to inform you that your interview for the <strong>${data.jobRole}</strong> position has been cancelled.</p>

            ${data.reason ? `
            <div class="details">
              <p><strong>Reason:</strong><br>${data.reason}</p>
            </div>
            ` : ''}

            <p>If you have any questions about this decision or would like to discuss alternative opportunities, please don't hesitate to reach out to our team.</p>

            <p>We appreciate your interest in joining us and wish you the best in your career.</p>

            <div class="footer">
              <p>© 2026 Enfec Solutions. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }
}

let emailService: EmailService | null = null;

export function getEmailService(): EmailService {
  if (!emailService) {
    emailService = new EmailService();
  }
  return emailService;
}
