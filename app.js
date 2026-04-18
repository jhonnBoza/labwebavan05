require("dotenv").config();
const express = require("express");
const app = express();
const cors = require("cors");
const morgan = require("morgan");

// Middleware
app.use(express.json()); // Para leer JSON en las solicitudes
app.use(cors()); // Permitir solicitudes de otros dominios
app.use(morgan("dev")); // detalles de cada petición

//importamos los módulos de rutas
const ticketRoutes = require("./routes/ticket.routes");
const notificationRoutes = require("./routes/notification.routes");
const EmailService = require("./services/email/EmailService");

//rutas bases
app.use("/tickets", ticketRoutes);
app.use("/notifications", notificationRoutes);

// Mensaje de prueba en la raíz
app.get("/", (req, res) => {
  res.send("¡Bienvenido a la API RESTful!");
});

// Diagnóstico SMTP (solo lab / local). Abrí: http://localhost:3000/_mail-check
app.get("/_mail-check", async (req, res) => {
  const pass = (process.env.MAILER_SECRET_KEY || "").replace(/\s/g, "");
  const hints = [];
  if (pass.length > 0 && pass.length !== 16) {
    hints.push(
      "Gmail: MAILER_SECRET_KEY debe ser la contraseña de aplicación de 16 letras que GOOGLE te muestra (Seguridad → Contraseñas de aplicaciones). No sirve una clave que vos inventes."
    );
  }
  const svc = new EmailService();
  try {
    await svc.verifyConnectionAsync();
    return res.json({
      smtpOk: true,
      remitente: process.env.MAILER_EMAIL,
      destinatario: process.env.MAILER_TO || "(usa MAILER_TO o el por defecto del código)",
      hints,
    });
  } catch (err) {
    return res.json({
      smtpOk: false,
      error: err.message,
      remitente: process.env.MAILER_EMAIL,
      destinatario: process.env.MAILER_TO,
      hints,
    });
  }
});

// Envía un correo de prueba real (mirá CMD y la bandeja de MAILER_TO)
app.get("/_mail-send-test", async (req, res) => {
  const to = process.env.MAILER_TO || process.env.MAILER_EMAIL;
  if (!to) {
    return res.status(400).json({ ok: false, error: "Falta MAILER_TO o MAILER_EMAIL en .env" });
  }
  const svc = new EmailService();
  try {
    await svc.verifyConnectionAsync();
    const info = await svc.sendEmail({
      to,
      subject: `Prueba API Tickets ${new Date().toISOString()}`,
      htmlBody: "<p>Si leés esto, el SMTP y la bandeja están bien.</p>",
    });
    return res.json({
      ok: true,
      messageId: info.messageId,
      para: to,
      nota: "Si no ves el mail en 1–2 min, revisá Spam y la consola del servidor.",
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message, para: to });
  }
});

const PORT = 3000;
const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  new EmailService().verifyConnection();
});
// Mantener referencia al servidor (evita casos raros donde el proceso termina enseguida).
server.on("error", (err) => {
  console.error("No se pudo iniciar el servidor:", err.message);
});
