import nodemailer from 'nodemailer';
import { env } from '../config/env';

function createTransporter() {
  if (!env.smtpUser || !env.smtpPass) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<{ delivered: boolean }> {
  const transporter = createTransporter();
  if (!transporter) {
    console.warn(
      `[EmailService] SMTP_USER / SMTP_PASS not configured in .env. Email to ${params.to} ("${params.subject}") logged only.`
    );
    return { delivered: false };
  }

  await transporter.sendMail({
    from: env.smtpFrom,
    to: params.to,
    replyTo: params.replyTo,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  return { delivered: true };
}

export async function sendContactNotificationEmail(data: {
  fullName: string;
  phone: string;
  email?: string;
  companyName?: string;
  subject: string;
  message: string;
}): Promise<{ delivered: boolean }> {
  const target = env.notificationEmail || 'drmohamedashra@gmail.com';
  const text = [
    `رسالة جديدة من نموذج تواصل معنا — MGD Chemicals & Solvents`,
    `الاسم: ${data.fullName}`,
    `الهاتف: ${data.phone}`,
    data.companyName ? `الشركة: ${data.companyName}` : '',
    data.email ? `البريد الإلكتروني: ${data.email}` : '',
    `الموضوع: ${data.subject}`,
    `الرسالة:\n${data.message}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div dir="rtl" style="font-family: Arial, sans-serif; line-height: 1.7; color: #202B25;">
      <h2 style="color: #145333;">رسالة جديدة من نموذج تواصل معنا</h2>
      <p><strong>الاسم:</strong> ${data.fullName}</p>
      <p><strong>رقم الهاتف:</strong> ${data.phone}</p>
      ${data.companyName ? `<p><strong>الشركة:</strong> ${data.companyName}</p>` : ''}
      ${data.email ? `<p><strong>البريد الإلكتروني:</strong> ${data.email}</p>` : ''}
      <p><strong>الموضوع:</strong> ${data.subject}</p>
      <div style="background: #F5F7F5; padding: 12px; border-radius: 6px; border: 1px solid #E3E9E4;">
        <strong>الرسالة:</strong><br/>
        ${data.message.replace(/\n/g, '<br/>')}
      </div>
    </div>
  `;

  return sendEmail({
    to: target,
    replyTo: data.email || undefined,
    subject: `[MGD تواصل] ${data.subject}`,
    text,
    html,
  });
}

export async function sendAdminOtpEmail(params: {
  email: string;
  name: string;
  otp: string;
}): Promise<{ delivered: boolean }> {
  const text = `مرحباً ${params.name}،\n\nرمز التحقق (OTP) لإعادة تعيين كلمة المرور لحساب الإدارة في MGD Chemicals & Solvents هو: ${params.otp}\n\nصلاحية الرمز 10 دقائق.`;
  const html = `
    <div dir="rtl" style="font-family: Arial, sans-serif; line-height: 1.7; color: #202B25;">
      <h2 style="color: #145333;">إعادة تعيين كلمة المرور — لوحة تحكم MGD</h2>
      <p>مرحباً <strong>${params.name}</strong>،</p>
      <p>رمز التحقق (OTP) الخاص بك هو:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #145333; background: #EAF2ED; padding: 14px 20px; border-radius: 8px; display: inline-block; direction: ltr;">
        ${params.otp}
      </div>
      <p style="color: #758078; font-size: 13px;">تنتهي صلاحية هذا الرمز خلال 10 دقائق.</p>
    </div>
  `;

  return sendEmail({
    to: params.email,
    subject: 'رمز التحقق (OTP) لإعادة تعيين كلمة المرور — MGD',
    text,
    html,
  });
}
