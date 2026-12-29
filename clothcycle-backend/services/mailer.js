import crypto from "crypto";
import nodemailer from "nodemailer";

const BREVO_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const BREVO_TIMEOUT_MS = 10_000;

let customSender = null;
let cachedTransporter = null;
let cachedConfigKey = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function parseMailFrom(rawFrom) {
  const value = typeof rawFrom === "string" ? rawFrom.trim() : "";
  if (!value) return null;

  const angleMatch = value.match(/^(.*)<([^<>]+)>$/);
  if (angleMatch) {
    const name = angleMatch[1].trim().replace(/^["']|["']$/g, "");
    const email = angleMatch[2].trim();
    if (!email || !email.includes("@")) return null;
    return name ? { name, email } : { email };
  }

  if (!value.includes("@")) return null;
  return { email: value };
}

function getBrevoConfig() {
  const apiKey = (process.env.BREVO_API_KEY || "").trim();
  const from = (process.env.MAIL_FROM || "").trim();
  return { apiKey, from, sender: parseMailFrom(from) };
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secureRaw = (process.env.SMTP_SECURE || "").trim().toLowerCase();
  const secure = secureRaw === "true" || secureRaw === "1" || port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = process.env.SMTP_PASS || "";
  const from = (process.env.MAIL_FROM || user || "").trim();

  return { host, port, secure, user, pass, from };
}

export function getMailTransportMode() {
  const brevo = getBrevoConfig();
  if (brevo.apiKey && brevo.sender) {
    return "brevo";
  }
  const smtp = getSmtpConfig();
  if (smtp.host && Number.isFinite(smtp.port) && smtp.user && smtp.pass && smtp.from) {
    return "smtp";
  }
  return "none";
}

export function isMailConfigured() {
  return getMailTransportMode() !== "none";
}

function getTransporter() {
  const cfg = getSmtpConfig();
  if (!cfg.host || !Number.isFinite(cfg.port) || !cfg.user || !cfg.pass || !cfg.from) {
    throw new Error(
      "Email is not configured. Set BREVO_API_KEY and MAIL_FROM (recommended for production), or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and MAIL_FROM in .env."
    );
  }

  const secretHash = crypto.createHash("sha256").update(cfg.pass).digest("hex").slice(0, 12);
  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.from}:${secretHash}`;
  if (!cachedTransporter || cachedConfigKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
    cachedConfigKey = key;
  }

  return { transporter: cachedTransporter, from: cfg.from };
}

async function sendViaBrevo({ to, subject, text, html }) {
  const cfg = getBrevoConfig();
  if (!cfg.apiKey || !cfg.sender) {
    throw new Error("Brevo email is not configured. Set BREVO_API_KEY and a valid MAIL_FROM.");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BREVO_TIMEOUT_MS);

  try {
    const res = await fetch(BREVO_EMAIL_ENDPOINT, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": cfg.apiKey,
      },
      body: JSON.stringify({
        sender: cfg.sender,
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Brevo API error (${res.status}): ${bodyText.slice(0, 200)}`);
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

export function setMailSenderForTests(sender) {
  customSender = typeof sender === "function" ? sender : null;
}

export async function sendPasswordResetEmail({ to, name, code, expiresMinutes }) {
  const safeName = typeof name === "string" && name.trim() ? name.trim().split(/\s+/)[0] : "there";
  const subject = "Your Vastra password reset code";
  const text = [
    `Hi ${safeName},`,
    "",
    `Your password reset code is: ${code}`,
    "",
    `This code expires in ${expiresMinutes} minutes.`,
    "If you did not request a password reset, you can safely ignore this email.",
  ].join("\n");

  const html = [
    `<div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5; max-width: 480px;">`,
    `<h2 style="color: #14532d; margin-bottom: 8px;">Reset your Vastra password</h2>`,
    `<p>Hi ${escapeHtml(safeName)},</p>`,
    `<p>Use this 6-digit code to reset your password:</p>`,
    `<div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #14532d; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 14px 18px; text-align: center; margin: 18px 0;">${escapeHtml(code)}</div>`,
    `<p style="color: #4b5563; font-size: 14px;">This code expires in <strong>${escapeHtml(expiresMinutes)} minutes</strong>.</p>`,
    `<p style="color: #6b7280; font-size: 13px;">If you did not request a password reset, you can safely ignore this email.</p>`,
    `</div>`,
  ].join("");

  if (customSender) {
    await customSender({ to, subject, text, html, code, expiresMinutes });
    return;
  }

  const mode = getMailTransportMode();
  if (mode === "brevo") {
    await sendViaBrevo({ to, subject, text, html });
    return;
  }

  const { transporter, from } = getTransporter();
  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}
