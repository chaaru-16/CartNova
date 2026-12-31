import nodemailer from 'nodemailer';

let customTransport = null;

/**
 * Allows tests to inject an in-memory/json Nodemailer transport.
 */
export const setEmailTransport = (transport) => {
  customTransport = transport;
};

export const isBrevoConfigured = () => Boolean(process.env.BREVO_API_KEY?.trim());

export const isSmtpConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_HOST !== 'smtp.example.com' &&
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

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true';

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    family: 4,
    requireTLS: !secure && port === 587,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const parseSender = () => {
  const rawFrom = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@example.com';
  const match = rawFrom.match(/^"?([^"<]+)"?\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: 'CartNova', email: rawFrom.trim() };
};

const sendViaBrevo = async ({ to, subject, text, html }) => {
  const sender = parseSender();
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'content-type': 'application/json',
      'api-key': process.env.BREVO_API_KEY.trim(),
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body?.message || `HTTP ${response.status}`;
    const error = new Error(
      response.status === 401
        ? 'Email API authentication failed. Check BREVO_API_KEY in server environment.'
        : `Email provider error: ${detail}`
    );
    error.statusCode = response.status === 401 ? 502 : 503;
    throw error;
  }
};

const mapSmtpError = (error) => {
  if (error.statusCode) return error;

  const isAuthError =
    error.code === 'EAUTH' ||
    error.responseCode === 535 ||
    error.responseCode === 534;
  if (isAuthError) {
    const mapped = new Error(
      'Email authentication failed. Check SMTP_USER and your Google App Password in server/.env.'
    );
    mapped.statusCode = 502;
    return mapped;
  }

  const isConnectionError = [
    'ECONNECTION',
    'ECONNREFUSED',
    'ECONNRESET',
    'EHOSTUNREACH',
    'ENETUNREACH',
    'ENOTFOUND',
    'ETIMEDOUT',
    'ESOCKET',
  ].includes(error.code);
  if (isConnectionError) {
    const mapped = new Error(
      'Unable to connect to the email server. Check SMTP_HOST, SMTP_PORT, and network connectivity.'
    );
    mapped.statusCode = 503;
    return mapped;
  }

  const mapped = new Error('Failed to send OTP email. Please try again.');
  mapped.statusCode = 502;
  return mapped;
};

/**
 * Verifies SMTP connectivity on startup without logging sensitive credentials.
 */
export const verifySmtpConnection = async () => {
  if (isBrevoConfigured()) {
    console.log('Email provider ready: Brevo HTTPS API');
    return true;
  }

  if (!isSmtpConfigured()) {
    console.warn('SMTP not configured: set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.');
    return false;
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log(
      `SMTP connected: ${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}`
    );
    return true;
  } catch (error) {
    console.error(`SMTP verification failed: ${mapSmtpError(error).message}`);
    return false;
  }
};

/**
 * Sends a one-time passcode email via SMTP.
 */
export const sendOtpEmail = async ({ to, otp, expiryMinutes, purposeLabel }) => {
  const subject = `Your CartNova ${purposeLabel} OTP`;
  const text = `Your one-time verification code is: ${otp}\n\nThis code will expire in ${expiryMinutes} minutes. Do not share it with anyone.`;
  const html = `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
          <h2>CartNova Verification</h2>
          <p>Use the following one-time passcode for <strong>${purposeLabel}</strong>:</p>
          <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px; margin: 16px 0;">${otp}</p>
          <p>This code expires in <strong>${expiryMinutes} minutes</strong>.</p>
          <p style="color: #64748b; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      `;

  if (!customTransport && isBrevoConfigured()) {
    try {
      await sendViaBrevo({ to, subject, text, html });
      return;
    } catch (error) {
      console.error(`OTP Brevo send failed: ${error.message}`);
      throw mapSmtpError(error);
    }
  }

  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });

    if (
      Array.isArray(info?.rejected) &&
      info.rejected.includes(to)
    ) {
      const error = new Error('Email provider rejected the recipient address.');
      error.statusCode = 502;
      throw error;
    }
  } catch (error) {
    console.error(`OTP email send failed (${error.code || error.responseCode || 'SMTP_ERROR'})`);
    throw mapSmtpError(error);
  }
};

/**
 * Best-effort email sender for order & payment notifications.
 * Logs errors instead of crashing order placement if SMTP is unavailable.
 */
export const sendOrderEmailSafe = async ({ to, subject, text, html }) => {
  if (!to) return;
  try {
    if (!customTransport && isBrevoConfigured()) {
      await sendViaBrevo({ to, subject, text, html });
      return;
    }
    const transporter = getTransporter();
    const from =
      process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@example.com';
    await transporter.sendMail({ from, to, subject, text, html });
  } catch (error) {
    console.warn(`Order notification email skipped: ${error.message}`);
  }
};
