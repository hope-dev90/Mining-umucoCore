/**
 * email.js — sends via Gmail SMTP using Nodemailer.
 *
 * Setup:
 *  1. Enable 2-Step Verification on your Google account
 *  2. Create an App Password: Google Account > Security > App passwords
 *  3. Set EMAIL_USER and EMAIL_PASS in .env
 */

import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Logo sent inside the email (cid:umuco-logo) so it shows without loading outside images.
const LOGO_PATH = path.join(__dirname, '..', 'assets', 'umuco-logo-email.png');
// Where the "Copy code" button sends people (the site's /copy-code page).
const SITE_URL = (process.env.FRONTEND_URL || 'https://umucocore.rw').replace(/\/$/, '');

export const escapeHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Recipient of admin alerts (new contributions, reports, admin sign-ins). Set ADMIN_ALERT_EMAIL.
export const ADMIN_ALERT_EMAIL = (process.env.ADMIN_ALERT_EMAIL || process.env.EMAIL_USER || '').trim();
const OWNER_EMAIL = ADMIN_ALERT_EMAIL;

// Logs show "j***@example.com" instead of full addresses.
const maskEmail = (value = '') => String(value).replace(/^(.)[^@]*(@.*)$/, '$1***$2');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.EMAIL_PORT, 10) || 587;
  const user = (process.env.EMAIL_USER || '').trim();
  const pass = (process.env.EMAIL_PASS || '').trim();

  if (!user || !pass) {
    throw new Error("EMAIL_USER and EMAIL_PASS environment variables are not set.");
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return transporter;
};

export const sendEmail = async ({ to, subject, text, html, attachments }) => {
  console.log(`[EMAIL] Sending to: ${maskEmail(to)}`);

  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER || 'Umuco Core <noreply@umucocore.com>';
  const transport = getTransporter();

  const info = await transport.sendMail({
    from,
    to,
    subject,
    text,
    html,
    attachments,
  });

  console.log(`[EMAIL] Sent successfully! messageId: ${info.messageId}`);
  return info;
};

/** Builds the code email (subject, html, text). Exported so it can be previewed without sending. */
export const renderOtpEmail = ({ otp, purpose, name }) => {
  const isReset = /reset/i.test(purpose || "");
  const heading = isReset ? "Reset your password" : "Confirm your email";
  const intro = isReset
    ? "Use this code to choose a new password for your Umuco Core account."
    : "Use this code to confirm your email and finish signing in to Umuco Core.";
  const subject = isReset ? `${otp} is your Umuco Core password reset code` : `${otp} is your Umuco Core verification code`;
  const safeName = escapeHtml(name || "there");
  const code = String(otp).replace(/\D/g, "");
  // The code goes after "#": browsers never send that part to the server, so it stays out of logs.
  const copyUrl = `${SITE_URL}/copy-code#${code}`;
  const digits = code.split("").map((d) =>
    `<td style="width:42px;height:52px;border:1px solid #EADBC8;border-radius:10px;background:#FFFFFF;text-align:center;vertical-align:middle;font-family:'Courier New',Consolas,monospace;font-size:26px;font-weight:700;color:#2C1A14;">${d}</td>`
  ).join('<td style="width:6px;"></td>');

  const html = `
<div style="margin:0;padding:32px 12px;background:#F4F0EA;font-family:Outfit,'Segoe UI',Arial,sans-serif;color:#2C1A14;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">Your code is ${code}. It expires in 10 minutes.</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;margin:0 auto;background:#FDFBF7;border:1px solid #EADBC8;border-radius:18px;overflow:hidden;">
    <tr><td style="height:6px;background:#8D493A;font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr>
      <td style="padding:28px 28px 8px;text-align:center;">
        <img src="cid:umuco-logo" width="64" height="64" alt="Umuco Core" style="display:inline-block;width:64px;height:64px;border-radius:50%;border:0;" />
        <div style="margin-top:10px;font-size:15px;font-weight:700;color:#8D493A;letter-spacing:0.02em;">Umuco Core</div>
        <div style="font-size:12px;color:#8C847E;">Rwanda Cultural Archive</div>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 28px 0;">
        <h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#2C1A14;">${heading}</h1>
        <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#5F5650;">Hi ${safeName},</p>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#5F5650;">${intro}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 28px 6px;" align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;-webkit-user-select:all;user-select:all;">
          <tr>${digits}</tr>
        </table>
        <div style="margin-top:8px;font-size:11px;color:#8C847E;">Your code: <span style="font-family:'Courier New',Consolas,monospace;font-weight:700;color:#2C1A14;-webkit-user-select:all;user-select:all;">${code}</span></div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px 4px;" align="center">
        <a href="${copyUrl}" target="_blank" style="display:inline-block;background:#8D493A;color:#FDFBF7;text-decoration:none;font-size:14px;font-weight:700;padding:12px 28px;border-radius:999px;">Copy code</a>
      </td>
    </tr>
    <tr>
      <td style="padding:10px 28px 22px;text-align:center;">
        <p style="margin:0;font-size:12px;line-height:1.5;color:#8C847E;">The code expires in 10 minutes. If you didn&#39;t ask for it, you can ignore this email; your account stays safe.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#F4F0EA;border-top:1px solid #EADBC8;text-align:center;">
        <p style="margin:0;font-size:11px;color:#8C847E;">Umuco Core &middot; Rwanda&#39;s stories, traditions and living heritage</p>
      </td>
    </tr>
  </table>
</div>`;

  const text = [
    `Hi ${name || "there"},`,
    "",
    `${intro}`,
    "",
    `Your code: ${code}`,
    `Copy it here: ${copyUrl}`,
    "",
    "The code expires in 10 minutes. If you didn't ask for it, you can ignore this email.",
    "",
    "Umuco Core",
  ].join("\n");

  return { subject, html, text, attachments: [{ filename: "umuco-logo.png", path: LOGO_PATH, cid: "umuco-logo" }] };
};

export const sendOtpEmail = async ({ to, otp, purpose, name }) => {
  const maxRetries = 2;
  const { subject, html, text, attachments } = renderOtpEmail({ otp, purpose, name });
  let lastError = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await sendEmail({
        to,
        subject,
        text,
        html,
        attachments,
      });
      if (attempt > 1) console.log(`[EMAIL] Sent on attempt ${attempt}`);
      return { sent: true };
    } catch (error) {
      lastError = error;
      console.error(`[EMAIL] Attempt ${attempt} failed: ${error.message}`);
      if (attempt < maxRetries) await new Promise(r => setTimeout(r, 2000));
    }
  }

  throw lastError || new Error("Failed to send email after retries");
};

export const sendAdminAlertEmail = async ({ type, meta = {} }) => {
  const now = new Date().toUTCString();
  const subjects = {
    admin_login:     "🔐 Admin Login Detected — Umuco Core",
    dashboard_visit: "👀 Admin Dashboard Visit — Umuco Core",
  };
  const titles = {
    admin_login:     "Admin account logged in",
    dashboard_visit: "Admin dashboard was accessed",
  };

  const subject = subjects[type] || "Security Alert — Umuco Core";
  const title   = titles[type]   || "Security event";

  await sendEmail({
    to: OWNER_EMAIL,
    subject,
    text: `${title} at ${now}. Event: ${type}. IP: ${meta.ip || "unknown"}. User ID: ${meta.userId || "unknown"}.`,
    html: `
<div style="background:#f4f4f4;padding:40px 0;font-family:Arial,sans-serif;">
  <div style="max-width:460px;margin:0 auto;background:#fff;border-radius:12px;
              padding:28px 26px;border:1px solid #eaeaea;border-left:4px solid #c46a4b;">
    <h2 style="font-size:17px;color:#111;margin:0 0 14px;">⚠️ ${title}</h2>
    <table style="width:100%;font-size:13px;color:#444;border-collapse:collapse;">
      <tr><td style="padding:6px 0;width:110px;color:#888;font-weight:600;">Time</td><td>${now}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Event</td><td>${escapeHtml(type)}</td></tr>
      ${meta.userId    ? `<tr><td style="padding:6px 0;color:#888;font-weight:600;">User ID</td><td>${escapeHtml(meta.userId)}</td></tr>` : ''}
      ${meta.ip        ? `<tr><td style="padding:6px 0;color:#888;font-weight:600;">IP</td><td>${escapeHtml(meta.ip)}</td></tr>` : ''}
      ${meta.userAgent ? `<tr><td style="padding:6px 0;color:#888;font-weight:600;">User-Agent</td><td style="word-break:break-all;">${escapeHtml(String(meta.userAgent).slice(0, 120))}</td></tr>` : ''}
    </table>
    <p style="font-size:12px;color:#aaa;margin-top:20px;border-top:1px solid #eee;padding-top:10px;">
      Umuco Core · Security Notification
    </p>
  </div>
</div>`,
  });
};
