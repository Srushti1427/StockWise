import nodemailer from 'nodemailer';
import env from '../config/env.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createTransporter() {
  if (!env.smtpUser || !env.smtpPass) {
    return null;
  }

  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
}

function isTestRuntime() {
  return (
    env.nodeEnv === 'test' ||
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.argv.includes('--test')
  );
}

/**
 * Sends submitted landing-page feedback to the configured receiver email.
 * Non-blocking: logs errors instead of failing feedback persistence.
 */
export async function sendFeedbackNotificationEmail(feedback) {
  if (isTestRuntime()) {
    return { skipped: true, reason: 'test_environment' };
  }

  if (!env.feedbackReceiverEmail) {
    return { skipped: true, reason: 'missing_receiver' };
  }

  const transporter = createTransporter();
  if (!transporter) {
    console.warn(
      '[EMAIL] SMTP_USER/SMTP_PASS not configured in backend/.env; skipped sending feedback email.'
    );
    return { skipped: true, reason: 'missing_smtp_credentials' };
  }

  const submitterName = feedback.name || 'Anonymous Visitor';
  const submitterEmail = feedback.email || 'Not provided';
  const rating = feedback.rating || 5;
  const submittedAt = new Date(feedback.createdAt || Date.now()).toLocaleString('en-IN');

  const text = [
    'New StockWise Feedback Submitted',
    '--------------------------------',
    `From: ${submitterName}`,
    `Email: ${submitterEmail}`,
    `Rating: ${rating} / 5`,
    `Submitted At: ${submittedAt}`,
    '',
    'Message:',
    feedback.message || '',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; color: #202820;">
      <h2 style="color: #166534; margin-bottom: 8px;">New StockWise Feedback</h2>
      <p style="margin: 4px 0;"><strong>From:</strong> ${escapeHtml(submitterName)}</p>
      <p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(submitterEmail)}</p>
      <p style="margin: 4px 0;"><strong>Rating:</strong> ${escapeHtml(rating)} / 5</p>
      <p style="margin: 4px 0;"><strong>Submitted At:</strong> ${escapeHtml(submittedAt)}</p>
      <div style="margin-top: 14px; padding: 12px 14px; background: #F8FAF8; border: 1px solid #E3EBE5; border-radius: 8px;">
        <p style="margin: 0 0 6px 0;"><strong>Message:</strong></p>
        <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(feedback.message || '')}</p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"StockWise Feedback" <${env.emailFrom || env.smtpUser}>`,
      to: env.feedbackReceiverEmail,
      replyTo: feedback.email || undefined,
      subject: `[StockWise Feedback] ${rating}/5 from ${submitterName}`,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error('[EMAIL] Failed to send feedback email:', err.message);
    return { sent: false, error: err.message };
  }
}
