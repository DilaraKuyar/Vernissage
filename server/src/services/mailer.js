// Email delivery service for Vernissage account verification.
// Supports two production providers:
//   1) Resend HTTPS API (set RESEND_API_KEY + optional EMAIL_FROM) — recommended on Render free tier
//   2) SMTP via nodemailer (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS + optional EMAIL_FROM)
//      e.g. Gmail App Password (smtp.gmail.com, port 587)
// In local development without mail credentials configured, logs the code clearly in the server
// console so the full verification flow can still be tested end-to-end.
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

let smtpTransport = null;

function getSmtpTransport() {
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return smtpTransport;
}

export function isMailerConfigured() {
  if (env.resendApiKey) return true;
  if (env.smtpHost && env.smtpUser && env.smtpPass) return true;
  return false;
}

function buildVerificationEmail({ username, email, code, verifyUrl, expiresMinutes }) {
  const spacedCode = code.split('').join(' ');
  const subject = `Verify your Vernissage account — ${code}`;

  const text = [
    `Hello ${username},`,
    '',
    'Welcome to Vernissage. Please verify your email address to activate your curator account.',
    '',
    `Your 6-digit verification code: ${code}`,
    '',
    `Or click this link to verify directly: ${verifyUrl}`,
    '',
    `This code expires in ${expiresMinutes} minutes.`,
    'If you did not create a Vernissage account, you can safely ignore this message.',
  ].join('\n');

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:32px 16px;background-color:#f7f3eb;font-family:Georgia,'Times New Roman',serif;color:#1f1a16;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#fbf9f5;border:1px solid #e2d8c8;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:32px 32px 24px;border-bottom:1px solid #ece3d5;">
          <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#b08d57;">Vernissage</p>
          <h1 style="margin:12px 0 0;font-size:26px;font-weight:400;line-height:1.25;color:#1f1a16;">Verify your email address</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:14px;line-height:1.65;color:#4a423a;">
            Hello <strong>${username}</strong>, enter the 6-digit code below to complete your sign-up for <strong>${email}</strong>:
          </p>
          <div style="margin:24px 0;padding:20px;text-align:center;background-color:#f2ece0;border:1px solid #e2d8c8;border-radius:12px;">
            <span style="font-family:'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#1f1a16;">${spacedCode}</span>
          </div>
          <p style="margin:0 0 24px;text-align:center;">
            <a href="${verifyUrl}" style="display:inline-block;padding:12px 28px;background-color:#1f1a16;color:#fbf9f5;font-family:Arial,sans-serif;font-size:14px;font-weight:500;text-decoration:none;border-radius:999px;">Verify Email Address</a>
          </p>
          <p style="margin:0;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#73685d;">
            This code expires in ${expiresMinutes} minutes. If you didn’t request this, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

async function deliverEmail({ to, subject, text, html, devHeading, code, link, expiresMinutes }) {
  // 1) Resend HTTPS API (recommended for Render)
  if (env.resendApiKey) {
    const from = env.emailFrom || 'Vernissage <onboarding@resend.dev>';
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.error('[mailer] Resend API error:', response.status, body);
      throw new ApiError(
        502,
        'EMAIL_SEND_FAILED',
        'Could not send the email right now. Please try again.'
      );
    }
    return { delivered: true, mode: 'resend' };
  }

  // 2) SMTP via Nodemailer (Gmail App Password, Brevo, Mailtrap, etc.)
  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    const from = env.emailFrom || `Vernissage <${env.smtpUser}>`;
    try {
      await getSmtpTransport().sendMail({ from, to, subject, text, html });
      return { delivered: true, mode: 'smtp' };
    } catch (err) {
      console.error('[mailer] SMTP send failed:', err.message);
      throw new ApiError(
        502,
        'EMAIL_SEND_FAILED',
        'Could not send the email right now. Check SMTP credentials and try again.'
      );
    }
  }

  // 3) Test environment: silent mock
  if (env.nodeEnv === 'test') {
    return { delivered: false, mode: 'test' };
  }

  // 4) Production without any mail provider configured: fail explicitly
  if (env.nodeEnv === 'production') {
    throw new ApiError(
      503,
      'EMAIL_NOT_CONFIGURED',
      'Email delivery is not configured on the server. Set RESEND_API_KEY or SMTP_* variables.'
    );
  }

  // 5) Local development convenience: log clearly to server terminal so full flow works immediately
  console.log(
    `\n================ ${devHeading} (DEV) ================\n` +
      `To:   ${to}\n` +
      `Code: ${code} (expires in ${expiresMinutes} min)\n` +
      `Link: ${link}\n` +
      `Tip:  Set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY in server/.env to send real emails.\n` +
      `=====================================================================\n`
  );
  return { delivered: false, mode: 'dev-console' };
}

export async function sendVerificationEmail({ username, email, code, expiresMinutes = 15 }) {
  const origin = env.clientOrigins[0] || 'http://localhost:5173';
  const verifyUrl = `${origin}/verify-email?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
  const { subject, text, html } = buildVerificationEmail({
    username,
    email,
    code,
    verifyUrl,
    expiresMinutes,
  });
  return deliverEmail({
    to: email,
    subject,
    text,
    html,
    devHeading: 'VERNISSAGE EMAIL VERIFICATION',
    code,
    link: verifyUrl,
    expiresMinutes,
  });
}

export async function sendPasswordResetEmail({ username, email, code, expiresMinutes = 15 }) {
  const origin = env.clientOrigins[0] || 'http://localhost:5173';
  const resetUrl = `${origin}/reset-password?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
  const spacedCode = code.split('').join(' ');
  const subject = `Reset your Vernissage password — ${code}`;

  const text = [
    `Hello ${username},`,
    '',
    'We received a request to reset your Vernissage password.',
    '',
    `Your 6-digit password reset code: ${code}`,
    '',
    `Or open this link directly: ${resetUrl}`,
    '',
    `This code expires in ${expiresMinutes} minutes.`,
    'If you did not request a password reset, you can safely ignore this message.',
  ].join('\n');

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:32px 16px;background-color:#f7f3eb;font-family:Georgia,'Times New Roman',serif;color:#1f1a16;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#fbf9f5;border:1px solid #e2d8c8;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:32px 32px 24px;border-bottom:1px solid #ece3d5;">
          <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#b08d57;">Vernissage</p>
          <h1 style="margin:12px 0 0;font-size:26px;font-weight:400;line-height:1.25;color:#1f1a16;">Reset your password</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:14px;line-height:1.65;color:#4a423a;">
            Hello <strong>${username}</strong>, enter the 6-digit code below to choose a new password for <strong>${email}</strong>:
          </p>
          <div style="margin:24px 0;padding:20px;text-align:center;background-color:#f2ece0;border:1px solid #e2d8c8;border-radius:12px;">
            <span style="font-family:'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#1f1a16;">${spacedCode}</span>
          </div>
          <p style="margin:0 0 24px;text-align:center;">
            <a href="${resetUrl}" style="display:inline-block;padding:12px 28px;background-color:#1f1a16;color:#fbf9f5;font-family:Arial,sans-serif;font-size:14px;font-weight:500;text-decoration:none;border-radius:999px;">Choose New Password</a>
          </p>
          <p style="margin:0;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:#73685d;">
            This code expires in ${expiresMinutes} minutes. If you didn’t ask to reset your password, no action is needed.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return deliverEmail({
    to: email,
    subject,
    text,
    html,
    devHeading: 'VERNISSAGE PASSWORD RESET',
    code,
    link: resetUrl,
    expiresMinutes,
  });
}
