import nodemailer from 'nodemailer';
import { getPlatformSetting } from '@/lib/platform-settings';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface EmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface EmailResult {
  success: boolean;
  devMode?: boolean;
}

// ---------------------------------------------------------------------------
// Core send function
// ---------------------------------------------------------------------------

export async function sendEmail({ to, subject, html, text }: EmailParams): Promise<EmailResult> {
  const host = await getPlatformSetting('email_smtp_host');

  // If SMTP is not configured, fall back to console logging
  if (!host) {
    console.log('\n[EMAIL - DEV MODE]');
    console.log(`  To: ${to}`);
    console.log(`  Subject: ${subject}`);
    console.log(`  Text: ${text || '(no plain text)'}`);
    console.log(`  HTML: ${html}`);
    console.log('[/EMAIL - DEV MODE]\n');
    return { success: true, devMode: true };
  }

  const port = await getPlatformSetting('email_smtp_port');
  const smtpUser = await getPlatformSetting('email_smtp_user');
  const smtpPass = await getPlatformSetting('email_smtp_pass');
  const fromAddress = await getPlatformSetting('email_from_address');
  const fromName = await getPlatformSetting('email_from_name');

  const transport = nodemailer.createTransport({
    host,
    port: parseInt(port, 10) || 587,
    secure: parseInt(port, 10) === 465,
    auth: smtpUser ? { user: smtpUser, pass: smtpPass } : undefined,
  });

  const from = fromName ? `${fromName} <${fromAddress || smtpUser}>` : (fromAddress || smtpUser);

  await transport.sendMail({
    from,
    to,
    subject,
    html,
    text: text || stripHtml(html),
  });

  return { success: true };
}

// ---------------------------------------------------------------------------
// HTML Helpers
// ---------------------------------------------------------------------------

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function baseTemplate(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
          <!-- Header -->
          <tr>
            <td style="background-color:#18181b;padding:24px 32px;">
              <h1 style="margin:0;font-size:20px;font-weight:700;color:#ffffff;">BusinessHub AI</h1>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:16px 32px;background-color:#f9fafb;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9ca3af;">&copy; ${new Date().getFullYear()} BusinessHub AI. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function ctaButton(url: string, label: string): string {
  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;">
      <tr>
        <td align="center">
          <a href="${url}" target="_blank" style="display:inline-block;background-color:#18181b;color:#ffffff;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;text-decoration:none;">
            ${label}
          </a>
        </td>
      </tr>
    </table>`;
}

// ---------------------------------------------------------------------------
// Helper email functions
// ---------------------------------------------------------------------------

export async function sendWelcomeEmail(to: string, name: string): Promise<EmailResult> {
  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Hi <strong>${name}</strong>,</p>
    <p style="margin:0 0 16px;font-size:14px;color:#4b5563;line-height:1.6;">Welcome to BusinessHub AI! We're excited to have you on board. Your account is all set up and ready to go.</p>
    <p style="margin:0 0 16px;font-size:14px;color:#4b5563;line-height:1.6;">Start by exploring the dashboard, creating your first project, or setting up an AI assistant for your business.</p>
    ${ctaButton(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}`, 'Get Started')}
    <p style="margin:24px 0 0;font-size:13px;color:#9ca3af;line-height:1.5;">If you have any questions, don't hesitate to reach out to our support team.</p>
    <p style="margin:8px 0 0;font-size:14px;color:#111827;">Best regards,<br/>The BusinessHub AI Team</p>
  `;

  return sendEmail({
    to,
    subject: 'Welcome to BusinessHub AI! 🎉',
    html: baseTemplate('Welcome', body),
    text: `Hi ${name}, welcome to BusinessHub AI! Your account is ready. Visit ${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'} to get started.`,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<EmailResult> {
  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Hi there,</p>
    <p style="margin:0 0 16px;font-size:14px;color:#4b5563;line-height:1.6;">We received a request to reset your password. Click the button below to set a new password:</p>
    ${ctaButton(resetUrl, 'Reset Password')}
    <p style="margin:16px 0 0;font-size:13px;color:#4b5563;line-height:1.6;">Or copy and paste this link into your browser:</p>
    <p style="margin:8px 0 0;font-size:13px;color:#18181b;word-break:break-all;">${resetUrl}</p>
    <p style="margin:24px 0 0;font-size:13px;color:#9ca3af;line-height:1.5;">This link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
    <p style="margin:8px 0 0;font-size:14px;color:#111827;">Best regards,<br/>The BusinessHub AI Team</p>
  `;

  return sendEmail({
    to,
    subject: 'Reset your BusinessHub AI password',
    html: baseTemplate('Reset Password', body),
    text: `We received a request to reset your password. Visit this link to reset it: ${resetUrl}. This link expires in 1 hour.`,
  });
}

export async function sendInvitationEmail(
  to: string,
  inviterName: string,
  workspaceName: string,
  inviteUrl: string
): Promise<EmailResult> {
  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Hi there,</p>
    <p style="margin:0 0 16px;font-size:14px;color:#4b5563;line-height:1.6;"><strong>${inviterName}</strong> has invited you to join the workspace <strong>${workspaceName}</strong> on BusinessHub AI.</p>
    <p style="margin:0 0 16px;font-size:14px;color:#4b5563;line-height:1.6;">Click the button below to accept the invitation and get started:</p>
    ${ctaButton(inviteUrl, 'Accept Invitation')}
    <p style="margin:16px 0 0;font-size:13px;color:#4b5563;line-height:1.6;">Or copy and paste this link into your browser:</p>
    <p style="margin:8px 0 0;font-size:13px;color:#18181b;word-break:break-all;">${inviteUrl}</p>
    <p style="margin:24px 0 0;font-size:13px;color:#9ca3af;line-height:1.5;">This invitation will expire in 7 days. If you weren't expecting this, you can safely ignore this email.</p>
    <p style="margin:8px 0 0;font-size:14px;color:#111827;">Best regards,<br/>The BusinessHub AI Team</p>
  `;

  return sendEmail({
    to,
    subject: `You're invited to join ${workspaceName} on BusinessHub AI`,
    html: baseTemplate('Workspace Invitation', body),
    text: `${inviterName} has invited you to join ${workspaceName} on BusinessHub AI. Accept here: ${inviteUrl}. This link expires in 7 days.`,
  });
}

export async function sendBillingReceiptEmail(
  to: string,
  planName: string,
  amount: string
): Promise<EmailResult> {
  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Hi there,</p>
    <p style="margin:0 0 16px;font-size:14px;color:#4b5563;line-height:1.6;">This is your receipt for the recent payment on BusinessHub AI.</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="padding:12px 16px;background-color:#f9fafb;font-size:13px;color:#6b7280;font-weight:500;">Plan</td>
        <td style="padding:12px 16px;background-color:#f9fafb;font-size:14px;color:#111827;font-weight:600;text-align:right;">${planName}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;font-weight:500;">Amount</td>
        <td style="padding:12px 16px;border-top:1px solid #e5e7eb;font-size:14px;color:#111827;font-weight:600;text-align:right;">${amount}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;border-top:1px solid #e5e7eb;font-size:13px;color:#6b7280;font-weight:500;">Date</td>
        <td style="padding:12px 16px;border-top:1px solid #e5e7eb;font-size:14px;color:#111827;font-weight:600;text-align:right;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
      </tr>
    </table>
    <p style="margin:16px 0 0;font-size:13px;color:#9ca3af;line-height:1.5;">Thank you for your continued support! If you have any questions about your billing, feel free to contact us.</p>
    <p style="margin:8px 0 0;font-size:14px;color:#111827;">Best regards,<br/>The BusinessHub AI Team</p>
  `;

  return sendEmail({
    to,
    subject: `Payment Receipt — ${planName} Plan`,
    html: baseTemplate('Payment Receipt', body),
    text: `Your payment receipt for the ${planName} plan (${amount}) on ${new Date().toLocaleDateString()}. Thank you for your support!`,
  });
}
