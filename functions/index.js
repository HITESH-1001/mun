const functions = require("firebase-functions");
const admin = require("firebase-admin");
const express = require("express");
const cors = require("cors");
const nodemailer = require("nodemailer");
const XLSX = require("xlsx");

admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(cors());
app.use(express.json());

const ADMIN_PASSWORD = "munadmin";

/* ---------- EMAIL SETUP ---------- */
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "karthiktatineni34@gmail.com",
    pass: "APP_PASSWORD"
  }
});

/* ---------- 1️⃣ REGISTER ---------- */
app.post("/register", async (req, res) => {
  const referenceId = "MUNIARE_" + Math.floor(100000 + Math.random() * 900000);

  await db.collection("registrations").add({
    ...req.body,
    referenceId,
    payment: {
      utr: "",
      status: "PENDING",
      verified: false
    },
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  res.json({ success: true, referenceId });
});

/* ---------- 2️⃣ PAYMENT ---------- */
app.post("/payment", async (req, res) => {
  const { referenceId, utr } = req.body;

  const snap = await db.collection("registrations")
    .where("referenceId", "==", referenceId)
    .get();

  if (snap.empty) return res.status(404).json({ error: "Not found" });

  const doc = snap.docs[0];
  await doc.ref.update({
    "payment.utr": utr,
    "payment.status": "PAID",
    "payment.paidAt": admin.firestore.FieldValue.serverTimestamp()
  });

  res.json({ success: true });
});

/* ---------- 3️⃣ ADMIN DATA ---------- */
app.post("/admin/data", async (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD)
    return res.status(401).json({ error: "Unauthorized" });

  const snap = await db.collection("registrations").get();
  const data = snap.docs.map(d => d.data());
  res.json(data);
});

/* ---------- 4️⃣ VERIFY PAYMENT ---------- */
app.post("/payments/verify", async (req, res) => {
  const { referenceId } = req.body;

  const snap = await db.collection("registrations")
    .where("referenceId", "==", referenceId)
    .get();

  if (snap.empty) return res.status(404).json({ error: "Not found" });

  await snap.docs[0].ref.update({
    "payment.verified": true,
    "payment.verifiedAt": admin.firestore.FieldValue.serverTimestamp()
  });

  res.json({ success: true });
});

/* ---------- 5️⃣ CONFIRMATION EMAIL ---------- */
app.post("/send-confirmation-email", async (req, res) => {
  const { name, email, referenceId, committee, country } = req.body;

  await transporter.sendMail({
    from: '"MUN IARE" <karthiktatineni34@gmail.com>',
    to: email,
    subject: "MUN IARE - Registration Confirmed",
    html: `
      <p>Dear ${name},</p>
      <p>Your registration is verified.</p>
      <p><b>Reference:</b> ${referenceId}</p>
      <p><b>Committee:</b> ${committee}</p>
      <p><b>Country:</b> ${country}</p>
    `
  });

  res.json({ success: true });
});

/* ---------- EXPORT FUNCTION ---------- */
exports.api = functions.https.onRequest(app);
