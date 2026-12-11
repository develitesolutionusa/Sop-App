import "server-only";
import nodemailer from "nodemailer";
import { z } from "zod";

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
};

const envSchema = z.object({
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
});

// Sends through any SMTP server (for example Gmail with an app password).
// Without SMTP_HOST, development prints the message to the server console so the
// flows can still be tested. Production never falls back silently: it throws.
export async function sendEmail(message: OutgoingEmail): Promise<void> {
  const env = envSchema.parse(process.env);

  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.EMAIL_FROM) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM.",
      );
    }
    console.info(`[dev email] to=${message.to} subject="${message.subject}"\n${message.text}`);
    return;
  }

  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  try {
    await transport.sendMail({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  } catch (error) {
    // Log the error class only: SMTP error text can echo the recipient or credentials.
    const kind = error instanceof Error ? error.name : "UnknownError";
    throw new Error(`Email could not be sent (${kind}).`);
  } finally {
    transport.close();
  }
}
