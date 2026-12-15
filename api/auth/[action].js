import crypto from "node:crypto";
import { hashPassword, jsonResponse, readUserFromBlob, writeUserToBlob } from "../_blobStore.js";

export default {
  async fetch(request) {
    if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
    const url = new URL(request.url);
    const action = url.pathname.split("/").pop()?.toLowerCase();

    try {
      const body = await request.json().catch(() => ({}));
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");

      if (action === "register") {
        const name = String(body.name || "").trim();
        if (!email.includes("@") || !name || password.length < 4) {
          return jsonResponse({ error: "Enter valid email, name, and password (4+ chars)." }, 400);
        }
        const existing = await readUserFromBlob(email);
        if (existing) {
          return jsonResponse({ error: "Account already registered. Please sign in." }, 400);
        }
        const salt = crypto.randomBytes(12).toString("hex");
        const uid = `u_${crypto.randomBytes(8).toString("hex")}`;
        const user = { uid, email, name, salt, hash: hashPassword(password, salt), createdAt: Date.now() };
        await writeUserToBlob(user);
        return jsonResponse({ user: { uid, email, name } });
      }

      if (action === "login") {
        const rec = await readUserFromBlob(email);
        if (!rec || rec.hash !== hashPassword(password, rec.salt)) {
          return jsonResponse({ error: "Invalid email or password." }, 401);
        }
        return jsonResponse({ user: { uid: rec.uid, email: rec.email, name: rec.name } });
      }

      return jsonResponse({ error: "Not found" }, 404);
    } catch (err) {
      return jsonResponse({ error: err?.message || "Auth request failed." }, 500);
    }
  }
};
