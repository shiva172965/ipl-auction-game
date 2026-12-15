import { applyRoomActionRecord, normalizeRoomCode } from "../../../roomEngine.js";
import { jsonResponse, runRoomTransaction } from "../../_blobStore.js";

function extractCode(request) {
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  return normalizeRoomCode(decodeURIComponent(parts[2] || ""));
}

export default {
  async fetch(request) {
    if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
    const code = extractCode(request);
    if (!code || !/^[A-Z0-9]+$/.test(code)) {
      return jsonResponse({ error: "Invalid room code." }, 400);
    }

    try {
      const action = await request.json().catch(() => ({}));
      const result = await runRoomTransaction(code, (current, now) => {
        const res = applyRoomActionRecord(current, action, now);
        return {
          status: res.status,
          error: res.error,
          room: res.room,
          saveRoom: res.room && !res.unchanged ? res.room : null
        };
      });

      if (result.error) {
        return jsonResponse({ error: result.error, serverTime: Date.now() }, result.status);
      }
      return jsonResponse({ status: result.status, room: result.room, serverTime: Date.now() }, 200);
    } catch (err) {
      return jsonResponse({ error: err?.message || "Action failed." }, 500);
    }
  }
};
