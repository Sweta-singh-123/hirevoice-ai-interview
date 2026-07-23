import "server-only";

/**
 * DEV/MOCK-ONLY OTP DELIVERY ADAPTER.
 *
 * This does NOT send a real email or SMS. In development, it logs the code
 * to the server console (never returned in any API response — the browser
 * never sees it) so the verification flow can be exercised locally without
 * a real email/SMS provider, per this phase's explicit restriction against
 * wiring real email/SMS sending yet.
 *
 * Hard production guard: if NODE_ENV is "production", this throws instead of
 * logging. There is no code path that lets a real OTP reach a console log
 * outside development.
 *
 * Replace this with a real provider adapter (e.g. an email service) behind
 * the same `OtpDeliveryAdapter` shape before going to production.
 */

export type OtpDeliveryAdapter = {
  sendOtp: (email: string, code: string) => Promise<void>;
};

export const devOtpAdapter: OtpDeliveryAdapter = {
  async sendOtp(email, code) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "devOtpAdapter must never be used in production — no OTP delivery provider is configured yet.",
      );
    }

    console.log(
      "\n[dev-otp-adapter] ⚠ DEVELOPMENT-ONLY — this is NOT a real email/SMS send. ⚠",
    );
    console.log(`[dev-otp-adapter] OTP for ${email}: ${code}\n`);
  },
};
