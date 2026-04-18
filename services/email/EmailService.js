const nodemailer = require("nodemailer");
const dotenv = require("dotenv");
dotenv.config();

function buildTransporter() {
  const user = process.env.MAILER_EMAIL;
  const pass = process.env.MAILER_SECRET_KEY;

  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user, pass },
    });
  }

  const domain = (user || "").split("@")[1] || "";
  if (domain === "gmail.com" || domain === "googlemail.com") {
    // 587 + STARTTLS suele pasar firewalls; 465 a veces está bloqueado (ej. red instituto)
    return nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user, pass },
    });
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST_OFFICE || "smtp.office365.com",
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    requireTLS: true,
    auth: { user, pass },
  });
}

class EmailService {
  constructor() {
    this.transporter = buildTransporter();
  }

  verifyConnection() {
    this.verifyConnectionAsync()
      .then(() => {
        console.log("[email] SMTP verificado: credenciales OK (se pueden enviar correos).");
      })
      .catch((err) => {
        console.error("[email] SMTP falló la verificación:", err.message);
        console.error("     Gmail: contraseña de aplicación de 16 letras en MAILER_SECRET_KEY.");
      });
  }

  verifyConnectionAsync() {
    return this.transporter.verify();
  }

  /**
   * Envía correo. Devuelve Promise (podés await en rutas de prueba).
   * En NotificationService se puede llamar sin await.
   */
  sendEmail(options) {
    const { to, subject, htmlBody } = options;
    const from = process.env.MAILER_EMAIL;
    const textFallback =
      typeof htmlBody === "string" ? htmlBody.replace(/<[^>]*>/g, " ").trim() : "";

    console.log("[email] Intentando enviar →", to, "| desde", from);

    return this.transporter
      .sendMail({
        from: `"API Tickets" <${from}>`,
        to,
        subject,
        text: textFallback || subject,
        html: htmlBody,
      })
      .then((info) => {
        console.log("[email] Enviado OK. messageId:", info.messageId, "|", info.response);
        return info;
      })
      .catch((err) => {
        console.error("[email] Falló el envío:", err.message);
        if (err.responseCode) console.error("[email] Código SMTP:", err.responseCode);
        if (err.response) console.error("[email] Respuesta:", err.response);
        throw err;
      });
  }
}

module.exports = EmailService;
