import { createRoomRecord, normalizeRoomCode } from "../../roomEngine.js";
import { jsonResponse, readAndReconcileRoom, runRoomTransaction, writeRoomToBlob } from "../_blobStore.js";

function extractCode(request) {
  const url = new URL(request.url);
  const seg = decodeURIComponent(url.pathname.split("/").filter(Boolean)[2] || "");
  return normalizeRoomCode(seg);
}

export default {
  async fetch(request) {
    const code = extractCode(request);
    if (!code || !/^[A-Z0-9]+$/.test(code)) {
      return jsonResponse({ error: "Invalid room code." }, 400);
    }

    try {
      if (request.method === "GET") {
        const { room } = await readAndReconcileRoom(code);
        return jsonResponse({ room: room ?? null, serverTime: Date.now() });
      }

      if (request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const room = createRoomRecord(code, body, Date.now());
        await writeRoomToBlob(code, room);
        return jsonResponse({ room, serverTime: Date.now() });
      }

      if (request.method === "PATCH") {
        const body = await request.json().catch(() => ({}));
        const result = await runRoomTransaction(code, (current) => {
          if (!current) return { status: 404, error: "Room code not found." };
          const { _expectedVersion, ...patch } = body;
          if (_expectedVersion !== undefined && current._v !== _expectedVersion) {
            return { status: 409, error: "Room changed, retrying..." };
          }
          const updated = { ...current, ...patch, _v: (current._v || 0) + 1 };
          return { status: 200, room: updated, saveRoom: updated };
        });
        if (result.error) return jsonResponse({ error: result.error }, result.status);
        return jsonResponse({ room: result.room, serverTime: Date.now() }, 200);
      }

      return jsonResponse({ error: "Method not allowed" }, 405);
    } catch (err) {
      return jsonResponse({ error: err?.message || "Room request failed." }, 500);
    }
  }
};
