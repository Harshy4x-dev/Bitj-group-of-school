import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { createHmac, timingSafeEqual } from "node:crypto";

function services() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured.");
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return { auth: getAuth(), db: getFirestore() };
}
const cleanClass = value => String(value || "").trim().replace(/\s+/g, " ").slice(0, 60);
const classId = value => cleanClass(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const digest = value => createHmac("sha256", process.env.STUDENT_PASSCODE_SECRET).update(value).digest("hex");
const safeEqual = (a, b) => {
  const aa = Buffer.from(String(a)), bb = Buffer.from(String(b));
  return aa.length === bb.length && timingSafeEqual(aa, bb);
};
function cookieToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return body + "." + createHmac("sha256", process.env.STUDENT_ACCESS_SECRET).update(body).digest("base64url");
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, private");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Method not allowed." }); }
  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  if (body.action === "logout") { res.setHeader("Set-Cookie", "bitj_student_access=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"); return res.status(200).json({ ok: true }); }
  if (!process.env.STUDENT_PASSCODE_SECRET || !process.env.STUDENT_ACCESS_SECRET) return res.status(503).json({ error: "Student access is not configured by the school yet." });
  const action = body.action;
  const schoolClass = cleanClass(body.className);
  if (action !== "session" && (!schoolClass || !classId(schoolClass))) return res.status(400).json({ error: "A valid class is required." });
  try {
    const { auth, db } = services();
    if (action === "session") {
      const rawCookie = String(req.headers.cookie || "");
      const match = rawCookie.match(/(?:^|;\s*)bitj_student_access=([^;]+)/);
      if (!match) return res.status(401).json({ ok: false });
      const parts = match[1].split(".");
      if (parts.length !== 2) return res.status(401).json({ ok: false });
      const expected = createHmac("sha256", process.env.STUDENT_ACCESS_SECRET).update(parts[0]).digest("base64url");
      if (!safeEqual(parts[1], expected)) return res.status(401).json({ ok: false });
      let session;
      try { session = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")); } catch { return res.status(401).json({ ok: false }); }
      if (!session.classId || !session.className || !session.exp || session.exp < Date.now()) return res.status(401).json({ ok: false });
      const activeClass = await db.collection("classAccess").doc(session.classId).get();
      if (!activeClass.exists || activeClass.data().enabled !== true) { res.setHeader("Set-Cookie", "bitj_student_access=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"); return res.status(401).json({ ok: false }); }
      return res.status(200).json({ ok: true, className: session.className, expiresAt: session.exp });
    }
    const ref = db.collection("classAccess").doc(classId(schoolClass));
    if (["status", "set", "disable"].includes(action)) {
      const header = req.headers.authorization || "";
      if (!header.startsWith("Bearer ")) return res.status(401).json({ error: "Please sign in to your teacher account again." });
      let decoded;
      try { decoded = await auth.verifyIdToken(header.slice(7)); } catch { return res.status(401).json({ error: "Teacher session expired. Sign in again." }); }
      if (decoded.email_verified !== true) return res.status(403).json({ error: "Verify your teacher email before managing student access." });
      const staffSnap = await db.collection("staff").doc(decoded.uid).get();
      const staff = staffSnap.data();
      const assigned = cleanClass(staff?.classAssigned || staff?.className);
      if (!staffSnap.exists || staff?.role !== "teacher" || staff?.status !== "active" || !assigned || assigned.toLowerCase() !== schoolClass.toLowerCase()) {
        return res.status(403).json({ error: "You can only manage access for your assigned class." });
      }
      if (action === "status") {
        const snap = await ref.get();
        return res.status(200).json({ enabled: !!(snap.exists && snap.data().enabled), className: schoolClass, updatedAt: snap.exists ? snap.data().updatedAt?.toDate?.().toISOString() || null : null });
      }
      if (action === "disable") {
        await ref.set({ className: schoolClass, enabled: false, passcodeHash: FieldValue.delete(), teacherUid: decoded.uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        return res.status(200).json({ message: "Student access passcode disabled for " + schoolClass + "." });
      }
      const code = String(body.passcode || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{6,12}$/.test(code)) return res.status(400).json({ error: "Use 6–12 letters or numbers for the class passcode." });
      await ref.set({ className: schoolClass, enabled: true, passcodeHash: digest(classId(schoolClass) + ":" + code), teacherUid: decoded.uid, updatedAt: FieldValue.serverTimestamp() });
      return res.status(200).json({ message: "Student passcode saved for " + schoolClass + "." });
    }
    if (action === "check") {
      const code = String(body.passcode || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{6,12}$/.test(code)) return res.status(400).json({ error: "Enter the class passcode." });
      const forwarded = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
      const rateId = createHmac("sha256", process.env.STUDENT_PASSCODE_SECRET).update(classId(schoolClass) + ":" + forwarded).digest("hex").slice(0, 40);
      const rateRef = db.collection("studentAccessAttempts").doc(rateId);
      const now = Date.now();
      const rateSnap = await rateRef.get();
      const rate = rateSnap.data() || {};
      if (rate.windowStart && now - rate.windowStart < 15 * 60 * 1000 && (rate.count || 0) >= 10) return res.status(429).json({ error: "Too many attempts. Please wait 15 minutes and try again." });
      const snap = await ref.get();
      const valid = snap.exists && snap.data().enabled === true && safeEqual(snap.data().passcodeHash || "", digest(classId(schoolClass) + ":" + code));
      if (!valid) {
        const fresh = rate.windowStart && now - rate.windowStart < 15 * 60 * 1000;
        await rateRef.set({ count: fresh ? (rate.count || 0) + 1 : 1, windowStart: fresh ? rate.windowStart : now, expiresAt: new Date(now + 24 * 60 * 60 * 1000) });
        return res.status(403).json({ error: "That passcode is incorrect or has been disabled. Check with your class teacher." });
      }
      await rateRef.delete().catch(() => {});
      const expiresAt = now + 8 * 60 * 60 * 1000;
      const token = cookieToken({ className: schoolClass, classId: classId(schoolClass), exp: expiresAt });
      res.setHeader("Set-Cookie", "bitj_student_access=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800");
      return res.status(200).json({ ok: true, className: schoolClass, expiresAt });
    }
    return res.status(400).json({ error: "Unknown action." });
  } catch (error) {
    console.error("BITJ student access error:", error);
    return res.status(500).json({ error: "Student access could not be processed. Please try again." });
  }
}
