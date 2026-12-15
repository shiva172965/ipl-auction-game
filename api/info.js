import { jsonResponse } from "./_blobStore.js";

export default {
  async fetch(request) {
    if (request.method !== "GET") return jsonResponse({ error: "Method not allowed" }, 405);
    return jsonResponse({
      lanUrls: [],
      serverTime: Date.now(),
      realtime: "poll",
      cloud: true,
      storage: "vercel-blob"
    });
  }
};
