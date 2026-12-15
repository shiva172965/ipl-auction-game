import { jsonResponse, listActiveRoomsFromBlob } from "../_blobStore.js";

export default {
  async fetch(request) {
    if (request.method !== "GET") return jsonResponse({ error: "Method not allowed" }, 405);
    try {
      const rooms = await listActiveRoomsFromBlob();
      return jsonResponse({ rooms });
    } catch (err) {
      return jsonResponse({ rooms: [], error: err?.message || "Failed to list rooms." }, 200);
    }
  }
};
