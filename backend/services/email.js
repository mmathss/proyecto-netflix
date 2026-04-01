const nodemailer = require('nodemailer');
const { Resend } = require('resend');
require('dotenv').config();

let transporter;
let resendClient;

function isEmailEnabled() {
  return String(process.env.EMAIL_ENABLED || 'true').toLowerCase() === 'true';
}

function hasSmtpConfig() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
}

function hasResendConfig() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM);
}

function getEmailProvider() {
  const configured = String(process.env.EMAIL_PROVIDER || 'auto').toLowerCase();

  if (configured === 'resend' || configured === 'smtp') return configured;

  if (hasResendConfig()) return 'resend';
  if (hasSmtpConfig()) return 'smtp';
  return 'none';
}

async function getTransporter() {
  if (transporter) return transporter;

  if (hasSmtpConfig()) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Modo Demo con Ethereal
    console.log('[EMAIL] Generando cuenta de prueba temporal (Ethereal)...');
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    transporter._ethereal = true;
  }

  return transporter;
}

function getResendClient() {
  if (resendClient) return resendClient;
  resendClient = new Resend(process.env.RESEND_API_KEY || 'no-key');
  return resendClient;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function getWelcomePayload({ username }) {
  const safeUsername = (username || 'usuario').toString().trim() || 'usuario';
  return {
    subject: '¡Bienvenido/a a Proyecto Netflix! 🎬',
    text: `Hola ${safeUsername},\n\nTu cuenta fue creada correctamente. ¡Disfruta el catálogo!\n\nEquipo Proyecto Netflix`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #222;">
        <h2 style="margin-bottom: 8px;">¡Bienvenido/a, ${safeUsername}! 🎬</h2>
        <p>Tu cuenta fue creada correctamente.</p>
        <p>Ya puedes iniciar sesión y disfrutar del catálogo.</p>
        <p style="margin-top: 24px; font-size: 12px; color: #666;">Equipo Proyecto Netflix</p>
      </div>
    `,
  };
}

async function sendWelcomeEmail({ to, username }) {
  if (!isEmailEnabled()) {
    console.log('[EMAIL] Envío deshabilitado por EMAIL_ENABLED=false');
    return { skipped: true, reason: 'disabled' };
  }

  if (!isValidEmail(to)) {
    console.log('[EMAIL] Destinatario inválido. Saltando envío.');
    return { skipped: true, reason: 'invalid_recipient' };
  }

  // Si el usuario solo quiere enviar a Gmail
  const ONLY_GMAIL = String(process.env.ONLY_GMAIL || 'false').toLowerCase() === 'true';
  if (ONLY_GMAIL && !to.toLowerCase().endsWith('@gmail.com')) {
    console.log('[EMAIL] El destinatario no es de Gmail y ONLY_GMAIL=true. Saltando.');
    return { skipped: true, reason: 'not_gmail' };
  }

  const provider = getEmailProvider();

  const payload = getWelcomePayload({ username });
  try {
    const info = await client.sendMail({
      from,
      to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });

    if (client._ethereal) {
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log('--------------------------------------------------');
      console.log(`[EMAIL][DEMO] ¡Correo enviado a ${to}!`);
      console.log(`[EMAIL][DEMO] Ver aquí: ${previewUrl}`);
      console.log('--------------------------------------------------');
      return { success: true, provider: 'ethereal', previewUrl };
    }

    console.log(`[EMAIL][SMTP] Bienvenida enviada a ${to}. MessageId: ${info.messageId}`);
    return { success: true, provider: 'smtp', messageId: info.messageId };
  } catch (err) {
    console.error(`[EMAIL][SMTP] Error enviando a ${to}:`, err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  sendWelcomeEmail,
};
