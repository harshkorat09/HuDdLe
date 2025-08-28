const functions = require("firebase-functions");
const admin = require("firebase-admin");
const PDFDocument = require("pdfkit");

admin.initializeApp();
const db = admin.firestore();
const bucket = admin.storage().bucket();

// Simple SSR passthrough for SPA hosting rewrites
exports.ssr = functions.https.onRequest((req, res) => {
  // Serve index.html (hosting will handle in production; emulator ok)
  res.status(200).send(`<!doctype html><html><head><meta charset="utf-8"/><title>Huddle</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>`);
});

// Generate certificate when a registration is marked "completed"
exports.onRegistrationCompleted = functions.firestore
  .document("registrations/{regId}")
  .onWrite(async (change, context) => {
    const after = change.after.exists ? change.after.data() : null;
    if (!after) return;
    if (after.status !== "completed" || after.certificateUrl) return;

    try {
      // Fetch event
      const evSnap = await db.collection("events").doc(after.eventId).get();
      if (!evSnap.exists) return;
      const ev = evSnap.data();

      // Create PDF
      const doc = new PDFDocument({ size: "A4" });
      const filePath = `certificates/${context.params.regId}.pdf`;
      const file = bucket.file(filePath);
      const stream = doc.pipe(file.createWriteStream({ contentType: "application/pdf" }));

      doc.fontSize(24).text("Certificate of Participation", { align: "center" });
      doc.moveDown();
      doc.fontSize(16).text(`This certifies that UID ${after.uid} participated in:`, { align: "center" });
      doc.moveDown(0.5);
      doc.fontSize(20).text(ev.title || "Event", { align: "center" });
      doc.moveDown();
      doc.fontSize(12).text(`Date: ${ev.start || "TBA"} • Mode: ${ev.mode || "-"}`, { align: "center" });
      doc.moveDown(2);
      doc.fontSize(10).text("Huddle — Verified Event Portfolio", { align: "center" });
      doc.end();

      await new Promise((resolve, reject) => {
        stream.on("finish", resolve);
        stream.on("error", reject);
      });

      const [signedUrl] = await file.getSignedUrl({ action: "read", expires: "2100-01-01" });
      await db.collection("registrations").doc(context.params.regId).update({ certificateUrl: signedUrl });
      console.log("Certificate generated:", filePath);
    } catch (e) {
      console.error("Certificate generation failed", e);
    }
  });
