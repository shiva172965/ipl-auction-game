import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  advanceToNextPlayerState,
  applyRoomActionRecord,
  applyTournamentStepState,
  createRoomRecord,
  finalizePlayerState,
  normalizeRoomCode,
  SETTLE_BANNER_MS,
  TOURNAMENT_STEP_MS
} from "./roomEngine.js";

function getLanIps() {
  const ips = [];
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const addr of ifaces || []) {
      if (addr.family === "IPv4" && !addr.internal) ips.push(addr.address);
    }
  }
  return ips.sort((a, b) => (b.startsWith("192.168.") ? 1 : 0) - (a.startsWith("192.168.") ? 1 : 0));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export function createRoomApiMiddleware({ port = 5173 } = {}) {
  const rooms = new Map();
  const users = new Map();
  const subscribers = new Map();
  const timers = new Map();
  const snapshotPath = path.join(os.tmpdir(), `ipl-auction-rooms-${port}.json`);
  const usersPath = path.join(os.tmpdir(), `ipl-auction-users-${port}.json`);

  function saveRoomsSnapshot() {
    try {
      fs.writeFileSync(snapshotPath, JSON.stringify(Array.from(rooms.entries())));
    } catch {}
  }

  function saveUsersSnapshot() {
    try {
      fs.writeFileSync(usersPath, JSON.stringify(Array.from(users.entries())));
    } catch {}
  }

  function hashPwd(password, salt) {
    return crypto.scryptSync(String(password), salt, 32).toString("hex");
  }

  function clearRoomTimer(code) {
    const existing = timers.get(code);
    if (existing) {
      clearTimeout(existing);
      timers.delete(code);
    }
  }

  function broadcast(code) {
    saveRoomsSnapshot();
    const subs = subscribers.get(code);
    if (!subs) return;
    const payload = `data: ${JSON.stringify({ room: rooms.get(code) ?? null, serverTime: Date.now() })}\n\n`;
    for (const res of subs) {
      res.write(payload);
    }
  }

  function scheduleRoundTimer(code, roundId, bidEndsAt) {
    clearRoomTimer(code);
    if (!bidEndsAt) return;
    const delay = Math.max(0, bidEndsAt - Date.now());
    const handle = setTimeout(() => {
      timers.delete(code);
      const room = rooms.get(code);
      const fin = finalizePlayerState(room, { expectedRoundId: roundId }, Date.now());
      if (fin.room && !fin.unchanged) {
        rooms.set(code, fin.room);
        if (fin.finalizedRoundId) scheduleBannerTimer(code, fin.finalizedRoundId);
        broadcast(code);
      }
    }, delay);
    timers.set(code, handle);
  }

  function scheduleBannerTimer(code, roundId) {
    clearRoomTimer(code);
    const handle = setTimeout(() => {
      timers.delete(code);
      const room = rooms.get(code);
      if (!room || !room.currentAuction || room.currentAuction.roundId !== roundId) return;
      const { updated, nextRound } = advanceToNextPlayerState(room, {}, Date.now());
      rooms.set(code, updated);
      if (nextRound) scheduleRoundTimer(code, nextRound.roundId, nextRound.bidEndsAt);
      else if (updated.status === "finished" && updated.tournament?.autoRun) scheduleTournamentTimer(code);
      broadcast(code);
    }, SETTLE_BANNER_MS);
    timers.set(code, handle);
  }

  function scheduleTournamentTimer(code) {
    clearRoomTimer(code);
    const room = rooms.get(code);
    if (!room || room.status !== "finished" || !room.tournament?.autoRun || room.tournament.stage === "completed" || room.tournament.liveMatch) {
      return;
    }
    const handle = setTimeout(() => {
      timers.delete(code);
      const cur = rooms.get(code);
      const updated = applyTournamentStepState(cur, "next", Date.now());
      if (!updated) return;
      rooms.set(code, updated);
      if (updated.tournament?.autoRun && updated.tournament.stage !== "completed") {
        scheduleTournamentTimer(code);
      }
      broadcast(code);
    }, TOURNAMENT_STEP_MS);
    timers.set(code, handle);
  }

  function schedulePendingBallTimer(code, pendingBall) {
    clearRoomTimer(code);
    if (!pendingBall) return;
    const handle = setTimeout(() => {
      timers.delete(code);
      const cur = rooms.get(code);
      if (!cur?.tournament?.liveMatch) return;
      const res = applyRoomActionRecord(
        cur,
        { type: "matchAction", subType: "completeBall", uid: cur.hostId, seq: pendingBall.seq },
        Date.now()
      );
      if (res.status === 200 && res.room) {
        rooms.set(code, res.room);
        broadcast(code);
      }
    }, pendingBall.delayMs);
    timers.set(code, handle);
  }

  function handleAction(code, action) {
    const room = rooms.get(code);
    const result = applyRoomActionRecord(room, action, Date.now());

    if (result.room && !result.unchanged) {
      rooms.set(code, result.room);
      if (result.clearTimer) clearRoomTimer(code);
      if (result.nextRound) {
        scheduleRoundTimer(code, result.nextRound.roundId, result.nextRound.bidEndsAt);
      } else if (result.rescheduledRound) {
        scheduleRoundTimer(code, result.rescheduledRound.roundId, result.rescheduledRound.bidEndsAt);
      } else if (result.finalizedRoundId) {
        scheduleBannerTimer(code, result.finalizedRoundId);
      } else if (result.pendingBall) {
        schedulePendingBallTimer(code, result.pendingBall);
      } else if (result.room.status === "finished" && result.room.tournament?.autoRun && result.room.tournament.stage !== "completed" && !result.room.tournament.liveMatch) {
        scheduleTournamentTimer(code);
      }
      broadcast(code);
    }

    return result.error
      ? { status: result.status, error: result.error }
      : { status: result.status, room: result.room };
  }

  try {
    if (fs.existsSync(usersPath)) {
      const savedU = JSON.parse(fs.readFileSync(usersPath, "utf8"));
      for (const [k, u] of savedU) users.set(k, u);
    }
  } catch {}
  try {
    if (fs.existsSync(snapshotPath)) {
      const saved = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
      for (const [c, r] of saved) {
        rooms.set(c, r);
        if (r?.status === "live" && r.currentAuction) {
          const a = r.currentAuction;
          if (a.status === "live" && !a.paused && a.bidEndsAt) {
            scheduleRoundTimer(c, a.roundId, a.bidEndsAt);
          } else if (a.status === "sold" || a.status === "unsold") {
            scheduleBannerTimer(c, a.roundId);
          }
        } else if (r?.status === "finished" && r.tournament?.autoRun && r.tournament.stage !== "completed") {
          scheduleTournamentTimer(c);
        }
      }
    }
  } catch {}

  return async (req, res, next) => {
    const url = new URL(req.url || "/", "http://localhost");
    if (!url.pathname.startsWith("/api/")) return next();

    res.setHeader("Cache-Control", "no-store");

    if (url.pathname === "/api/info" && req.method === "GET") {
      const lanUrls = getLanIps().map((ip) => `http://${ip}:${port}`);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ lanUrls, serverTime: Date.now(), realtime: "sse" }));
      return;
    }

    if (url.pathname === "/api/auth/register" && req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const email = String(body.email || "").trim().toLowerCase();
        const name = String(body.name || "").trim();
        const password = String(body.password || "");
        if (!email.includes("@") || !name || password.length < 4) {
          res.statusCode = 400;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Enter valid email, name, and password (4+ chars)." }));
          return;
        }
        if (users.has(email)) {
          res.statusCode = 400;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Account already registered. Please sign in." }));
          return;
        }
        const salt = crypto.randomBytes(12).toString("hex");
        const uid = `u_${crypto.randomBytes(8).toString("hex")}`;
        const user = { uid, email, name, salt, hash: hashPwd(password, salt), createdAt: Date.now() };
        users.set(email, user);
        saveUsersSnapshot();
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ user: { uid, email, name } }));
      } catch (err) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: err.message || "Registration failed." }));
      }
      return;
    }

    if (url.pathname === "/api/auth/login" && req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        const rec = users.get(email);
        if (!rec || rec.hash !== hashPwd(password, rec.salt)) {
          res.statusCode = 401;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Invalid email or password." }));
          return;
        }
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ user: { uid: rec.uid, email: rec.email, name: rec.name } }));
      } catch (err) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: err.message || "Login failed." }));
      }
      return;
    }

    if (url.pathname === "/api/rooms" && req.method === "GET") {
      const list = Array.from(rooms.values())
        .filter((r) => r.status !== "finished" && r.visibility !== "private")
        .map((r) => ({
          code: r.code,
          hostName: r.hostName,
          status: r.status,
          memberCount: Object.keys(r.members || {}).length,
          settings: r.settings
        }))
        .reverse();
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ rooms: list }));
      return;
    }

    const match = url.pathname.match(/^\/api\/rooms\/([^/]+?)(?:\/(events|action))?$/i);
    if (!match) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }

    const code = normalizeRoomCode(decodeURIComponent(match[1]));
    const subRoute = match[2]?.toLowerCase() || "";
    if (!/^[A-Z0-9]+$/.test(code)) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }

    if (subRoute === "events" && req.method === "GET") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        Connection: "keep-alive",
        "Cache-Control": "no-cache"
      });
      let subs = subscribers.get(code);
      if (!subs) {
        subs = new Set();
        subscribers.set(code, subs);
      }
      subs.add(res);
      res.write(`data: ${JSON.stringify({ room: rooms.get(code) ?? null, serverTime: Date.now() })}\n\n`);
      const ping = setInterval(() => res.write(": ping\n\n"), 25000);
      req.on("close", () => {
        clearInterval(ping);
        subs.delete(res);
        if (subs.size === 0) subscribers.delete(code);
      });
      return;
    }

    if (!subRoute && req.method === "GET") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ room: rooms.get(code) ?? null, serverTime: Date.now() }));
      return;
    }

    try {
      const body = await readJsonBody(req);

      if (!subRoute && req.method === "POST") {
        const room = createRoomRecord(code, body, Date.now());
        rooms.set(code, room);
        broadcast(code);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ room, serverTime: Date.now() }));
        return;
      }

      if (subRoute === "action" && req.method === "POST") {
        const result = handleAction(code, body);
        res.statusCode = result.status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ...result, serverTime: Date.now() }));
        return;
      }

      if (!subRoute && req.method === "PATCH") {
        const current = rooms.get(code);
        if (!current) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Room code not found." }));
          return;
        }
        const { _expectedVersion, ...patch } = body;
        if (_expectedVersion !== undefined && current._v !== _expectedVersion) {
          res.statusCode = 409;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Room changed, retrying..." }));
          return;
        }
        const updated = { ...current, ...patch, _v: (current._v || 0) + 1 };
        rooms.set(code, updated);
        broadcast(code);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ room: updated, serverTime: Date.now() }));
        return;
      }
    } catch (err) {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err.message || "Bad request" }));
      return;
    }

    res.statusCode = 405;
    res.end("Method not allowed");
  };
}
