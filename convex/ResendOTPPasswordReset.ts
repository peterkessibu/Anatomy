import { Email } from "@convex-dev/auth/providers/Email";

const CODE_LENGTH = 8;
const CODE_MINUTES = 15;

function randomCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => String(byte % 10)).join("");
}

// Sends a one-time code for the Password provider's "reset" flow.
// Needs AUTH_RESEND_KEY on the Convex deployment. AUTH_EMAIL_FROM is optional;
// without a verified domain, Resend only delivers from onboarding@resend.dev
// to the account owner's own address.
export const ResendOTPPasswordReset = Email({
  id: "resend-otp-password-reset",
  apiKey: process.env.AUTH_RESEND_KEY,
  maxAge: 60 * CODE_MINUTES,
  async generateVerificationToken() {
    return randomCode();
  },
  async sendVerificationRequest({ identifier: email, provider, token }) {
    if (!provider.apiKey) {
      throw new Error("Password reset email is not configured (AUTH_RESEND_KEY).");
    }
    const from = process.env.AUTH_EMAIL_FROM ?? "Anatomy Lab <onboarding@resend.dev>";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your Anatomy Lab reset code",
        text: `Your password reset code is ${token}\n\nIt expires in ${CODE_MINUTES} minutes. If you did not ask to reset your password, you can ignore this email.`,
      }),
    });
    if (!response.ok) {
      throw new Error(`Could not send the reset email (${response.status}).`);
    }
  },
});
