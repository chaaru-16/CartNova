import nodemailer from 'nodemailer';

let customTransport = null;

/**
 * Allows tests to inject an in-memory/json Nodemailer transport.
 */
export const setEmailTransport = (transport) => {
  customTransport = transport;
};

export const isSmtpConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );

const getTransporter = () => {
  if (customTransport) return customTransport;

  if (!isSmtpConfigured()) {
    const error = new Error(
      'SMTP email service is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.'
    );
    error.statusCode = 503;
    throw error;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

/**
 * Sends a one-time passcode email via SMTP.
 */
export const sendOtpEmail = async ({ to, otp, expiryMinutes, purposeLabel }) => {
  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@example.com';

  await transporter.sendMail({
    from,
    to,
    subject: `Your ShopMERN ${purposeLabel} OTP`,
    text: `Your one-time verification code is: ${otp}\n\nThis code will expire in ${expiryMinutes} minutes. Do not share it with anyone.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>CartNova Verification</h2>
        <p>Use the following one-time passcode for <strong>${purposeLabel}</strong>:</p>
        <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px; margin: 16px 0;">${otp}</p>
        <p>This code expires in <strong>${expiryMinutes} minutes</strong>.</p>
        <p style="color: #64748b; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>
      </div>
    `,
  });
};

/**
 * Best-effort email sender for order & payment notifications.
 * Logs errors instead of crashing order placement if SMTP is unavailable.
 */
export const sendOrderEmailSafe = async ({ to, subject, text, html }) => {
  if (!to) return;
  try {
    const transporter = getTransporter();
    const from =
      process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@example.com';
    await transporter.sendMail({ from, to, subject, text, html });
  } catch (error) {
    console.warn(`Order notification email skipped: ${error.message}`);
  }
};
