'use strict';

const nodemailer = require('nodemailer');
const { buildHtml, buildText } = require('./template');

function createTransport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error('Missing SMTP credentials. Check your .env file (SMTP_HOST, SMTP_USER, SMTP_PASS).');
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

async function sendReport(listings, config) {
  const { email } = config;
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
  const to = process.env.EMAIL_RECIPIENTS || process.env.EMAIL_TO || email.to;

  const transport = createTransport();

  const info = await transport.sendMail({
    from,
    to,
    subject: email.subject || 'Nowe oferty działek z ostatniego tygodnia',
    text: buildText(listings),
    html: buildHtml(listings, config),
  });

  console.log(`Email sent to ${to} (messageId: ${info.messageId})`);
}

module.exports = { sendReport };
