import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export async function sendPasswordOtpEmail(email: string, otp: string, purpose: 'change' | 'reset') {
  if (env.NODE_ENV === 'test') return false;

  const from = env.SMTP_FROM || env.SMTP_USER;
  if (!env.SMTP_HOST || !from || !env.SMTP_USER || !env.SMTP_PASSWORD) {
    if (env.NODE_ENV === 'production') {
      throw new Error(
        'Configure SMTP_HOST, SMTP_USER, and SMTP_PASSWORD to send password verification emails'
      );
    }
    return false;
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    ...(env.SMTP_USER && env.SMTP_PASSWORD
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }
      : {}),
  });
  const action = purpose === 'change' ? 'change your password' : 'reset your password';

  await transporter.sendMail({
    from,
    to: email,
    subject: 'Your STOCKFLOW verification code',
    text: `Use this code to ${action}: ${otp}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    html: `<p>Use this code to ${action}:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p><p>This code expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
  });
  return true;
}
