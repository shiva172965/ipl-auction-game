import crypto from "node:crypto";
import { BlobPreconditionFailedError, get, head, list, put } from "@vercel/blob";
import { normalizeRoomCode, reconcileRoomTimers } from "../roomEngine.js";

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

async function readStreamJson(res) {
  if (!res?.stream) return null;
  const text = await new Response(res.stream).text();
  return text ? JSON.parse(text) : null;
}

export async function readRoomFromBlob(roomCode) {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode || !/^[A-Z0-9]+$/.test(cleanCode)) return { room: null, etag: null };
  const pathname = `rooms/${cleanCode}.json`;
  try {
    const [res, meta] = await Promise.all([
      get(pathname, { access: "private", useCache: false }),
      head(pathname).catch((e) => {
        if (e?.name === "BlobNotFoundError" || e?.status === 404) return null;
        return null;
      })
    ]);
    if (!res || res.statusCode === 404) return { room: null, etag: null };
    const room = await readStreamJson(res);
    return { room, etag: meta?.etag || null };
  } catch (err) {
    if (err?.name === "BlobNotFoundError" || err?.status === 404) return { room: null, etag: null };
    throw err;
  }
}

export async function writeRoomToBlob(roomCode, room, ifMatchEtag = null) {
  const cleanCode = normalizeRoomCode(roomCode);
  const opts = {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false
  };
  if (ifMatchEtag) opts.ifMatch = ifMatchEtag;
  else opts.allowOverwrite = true;
  return await put(`rooms/${cleanCode}.json`, JSON.stringify(room), opts);
}

export async function readAndReconcileRoom(roomCode) {
  const cleanCode = normalizeRoomCode(roomCode);
  const loaded = await readRoomFromBlob(cleanCode);
  if (!loaded.room) return { room: null, etag: null };
  const reconciled = reconcileRoomTimers(loaded.room, Date.now());
  if (!reconciled) return loaded;
  try {
    const saved = await writeRoomToBlob(cleanCode, reconciled, loaded.etag);
    return { room: reconciled, etag: saved.etag || null };
  } catch (err) {
    if (err instanceof BlobPreconditionFailedError) {
      return await readRoomFromBlob(cleanCode);
    }
    throw err;
  }
}

export async function runRoomTransaction(roomCode, handler) {
  const cleanCode = normalizeRoomCode(roomCode);
  for (let attempt = 0; attempt < 4; attempt++) {
    const { room: baseRoom, etag } = await readRoomFromBlob(cleanCode);
    const now = Date.now();
    const advanced = baseRoom ? reconcileRoomTimers(baseRoom, now) : null;
    const current = advanced || baseRoom;
    const outcome = await handler(current, now);

    if (outcome.saveRoom) {
      try {
        const saved = await writeRoomToBlob(cleanCode, outcome.saveRoom, etag);
        return { ...outcome, etag: saved.etag };
      } catch (err) {
        const isConflict =
          err instanceof BlobPreconditionFailedError ||
          err?.name === "BlobPreconditionFailedError" ||
          /ETag mismatch/i.test(err?.message || "");
        if (isConflict && attempt < 3) continue;
        throw err;
      }
    }
    return outcome;
  }
  return { status: 409, error: "Room updated simultaneously, please retry." };
}

export async function listActiveRoomsFromBlob() {
  const { blobs } = await list({ prefix: "rooms/", limit: 50 });
  const recent = [...blobs]
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
    .slice(0, 12);
  const items = await Promise.all(
    recent.map(async (b) => {
      try {
        const res = await get(b.pathname, { access: "private", useCache: false });
        return await readStreamJson(res);
      } catch {
        return null;
      }
    })
  );
  return items
    .filter((r) => r && r.status !== "finished" && r.visibility !== "private")
    .map((r) => ({
      code: r.code,
      hostName: r.hostName,
      status: r.status,
      memberCount: Object.keys(r.members || {}).length,
      settings: r.settings
    }));
}

function userBlobPath(email) {
  const hash = crypto.createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex");
  return `users/${hash}.json`;
}

export async function readUserFromBlob(email) {
  try {
    const res = await get(userBlobPath(email), { access: "private", useCache: false });
    if (!res) return null;
    return await readStreamJson(res);
  } catch (err) {
    if (err?.name === "BlobNotFoundError" || err?.status === 404) return null;
    throw err;
  }
}

export async function writeUserToBlob(user) {
  await put(userBlobPath(user.email), JSON.stringify(user), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true
  });
}

export function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 32).toString("hex");
}
