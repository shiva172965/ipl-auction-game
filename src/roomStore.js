import { collection, doc, getDocs, onSnapshot, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import { auth, db, firebaseReady } from "./firebase.js";
import { getPoolForMode, PLAYERS, TEAMS } from "./players.js";
import { advanceTournament, createTournament, handleMatchAction } from "./tournament.js";

const STORAGE_PREFIX = "ipl_auction_room_";
const CHANNEL_NAME = "ipl_auction_rooms";
export const DEFAULT_BID_SEC = 5;
export const DEFAULT_PURSE = 150;
export const MAX_PLAYER_BID = 30;
export const MAX_SQUAD_SIZE = 25;
export const SETTLE_BANNER_MS = 2500;
export const TOURNAMENT_STEP_MS = 3000;

export const isLocalMode = !firebaseReady;

const localListeners = new Map();
const pollTriggers = new Map();
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL_NAME) : null;
let serverInfoCache = null;

function triggerRoomPoll(roomCode) {
  const clean = normalizeRoomCode(roomCode);
  const fns = pollTriggers.get(clean);
  fns?.forEach((fn) => {
    try { fn(); } catch {}
  });
}

export function normalizeRoomCode(roomCode) {
  return String(roomCode || "").trim().toUpperCase();
}

function stripUndefined(value) {
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : stripUndefined(item)));
  }
  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const out = {};
      for (const [k, v] of Object.entries(value)) {
        if (v !== undefined) out[k] = stripUndefined(v);
      }
      return out;
    }
  }
  return value;
}

function formatFirestoreError(err) {
  const code = err?.code || "";
  if (code === "permission-denied") {
    return new Error("Firestore permission denied. Publish firestore.rules in Firebase Console.");
  }
  if (code === "failed-precondition") {
    return new Error("Cloud Firestore is not enabled in this Firebase project.");
  }
  if (code === "unavailable") {
    return new Error("Unable to reach Firebase servers. Check your internet connection and retry.");
  }
  return err instanceof Error ? err : new Error(String(err || "Database request failed."));
}

function money(n) {
  return `₹${Number(n || 0).toFixed(2)} Cr`;
}

function roomKey(roomCode) {
  return `${STORAGE_PREFIX}${normalizeRoomCode(roomCode)}`;
}

function readLocalRoom(roomCode) {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return null;
  const raw = localStorage.getItem(roomKey(cleanCode));
  return raw ? JSON.parse(raw) : null;
}

function notifyLocal(roomCode) {
  const cleanCode = normalizeRoomCode(roomCode);
  const listeners = localListeners.get(cleanCode);
  if (!listeners) return;
  const data = readLocalRoom(cleanCode);
  const now = Date.now();
  listeners.forEach((cb) => cb(data, now));
}

if (channel) {
  channel.onmessage = (event) => {
    if (event.data?.roomCode) notifyLocal(event.data.roomCode);
  };
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key?.startsWith(STORAGE_PREFIX)) {
      notifyLocal(event.key.slice(STORAGE_PREFIX.length));
    }
  });
}

function writeLocalRoom(roomCode, data) {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return;
  localStorage.setItem(roomKey(cleanCode), JSON.stringify(data));
  notifyLocal(cleanCode);
  channel?.postMessage({ roomCode: cleanCode });
}

export async function registerAccount({ name, email, password }) {
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanName || !cleanEmail.includes("@") || String(password || "").length < 4) {
    throw new Error("Enter valid name, email, and password (4+ chars).");
  }
  if (!isLocalMode && auth) {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await updateProfile(cred.user, { displayName: cleanName });
    const u = { uid: cred.user.uid, email: cleanEmail, name: cleanName };
    try { localStorage.setItem("ipl_auth_user", JSON.stringify(u)); } catch {}
    return u;
  }
  if (await hasServerApi()) {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: cleanName, email: cleanEmail, password })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "Registration failed.");
    try { localStorage.setItem("ipl_auth_user", JSON.stringify(body.user)); } catch {}
    return body.user;
  }
  const uid = `u_${Date.now().toString(36)}`;
  const u = { uid, email: cleanEmail, name: cleanName };
  try { localStorage.setItem("ipl_auth_user", JSON.stringify(u)); } catch {}
  return u;
}

export async function loginAccount({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail.includes("@") || !password) throw new Error("Enter email and password.");
  if (!isLocalMode && auth) {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const u = { uid: cred.user.uid, email: cred.user.email, name: cred.user.displayName || cleanEmail.split("@")[0] };
    try { localStorage.setItem("ipl_auth_user", JSON.stringify(u)); } catch {}
    return u;
  }
  if (await hasServerApi()) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: cleanEmail, password })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "Login failed.");
    try { localStorage.setItem("ipl_auth_user", JSON.stringify(body.user)); } catch {}
    return body.user;
  }
  throw new Error("Offline login requires registering on this server.");
}

export async function logoutAccount() {
  if (!isLocalMode && auth) {
    try { await signOut(auth); } catch {}
  }
  try { localStorage.removeItem("ipl_auth_user"); } catch {}
}

export function getStoredAccount() {
  try {
    const raw = localStorage.getItem("ipl_auth_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function getServerInfo() {
  if (!isLocalMode) return { available: false, realtime: "firestore", cloud: true };
  if (serverInfoCache !== null) return serverInfoCache;
  try {
    const res = await fetch("/api/info", { cache: "no-store" });
    const ct = res.headers.get("content-type") || "";
    if (res.ok && ct.includes("application/json")) {
      const data = await res.json().catch(() => ({}));
      serverInfoCache = {
        available: true,
        realtime: data.realtime || "sse",
        cloud: Boolean(data.cloud)
      };
      return serverInfoCache;
    }
    if (res.status === 404 || (res.ok && ct.includes("text/html"))) {
      serverInfoCache = { available: false, realtime: "local", cloud: false };
      return serverInfoCache;
    }
    return { available: false, realtime: "local", cloud: false };
  } catch {
    return { available: false, realtime: "local", cloud: false };
  }
}

export async function hasServerApi() {
  const info = await getServerInfo();
  return info.available;
}

export async function getShareOrigin() {
  const publicUrl = import.meta.env.VITE_PUBLIC_URL?.replace(/\/+$/, "");
  if (publicUrl) return publicUrl;
  if (location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
    return location.origin;
  }
  try {
    const res = await fetch("/api/info", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.lanUrls) && data.lanUrls.length > 0) {
        return data.lanUrls[0];
      }
    }
  } catch {
    // Fall back to current origin when not running via Vite dev server.
  }
  return location.origin;
}

export async function listActiveRooms() {
  if (!isLocalMode) {
    try {
      const snap = await getDocs(collection(db, "rooms"));
      return snap.docs
        .map((d) => d.data())
        .filter((r) => r && r.status !== "finished" && r.visibility !== "private")
        .map((r) => ({
          code: r.code,
          hostName: r.hostName,
          status: r.status,
          memberCount: Object.keys(r.members || {}).length,
          settings: r.settings
        }));
    } catch {
      return [];
    }
  }
  if (await hasServerApi()) {
    try {
      const res = await fetch("/api/rooms", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        return Array.isArray(data.rooms) ? data.rooms : [];
      }
    } catch {
      return [];
    }
  }
  if (typeof localStorage === "undefined") return [];
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(STORAGE_PREFIX)) {
      try {
        const r = JSON.parse(localStorage.getItem(k));
        if (r && r.status !== "finished" && r.visibility !== "private") {
          out.push({
            code: r.code,
            hostName: r.hostName,
            status: r.status,
            memberCount: Object.keys(r.members || {}).length,
            settings: r.settings
          });
        }
      } catch {}
    }
  }
  return out;
}

export function subscribeRoom(roomCode, onData, onError, onConnectionChange) {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) {
    onData(null, Date.now());
    return () => {};
  }
  if (!isLocalMode) {
    onConnectionChange?.("connected");
    return onSnapshot(
      doc(db, "rooms", cleanCode),
      (snap) => {
        onConnectionChange?.("connected");
        onData(snap.exists() ? snap.data() : null, Date.now());
      },
      (err) => {
        onConnectionChange?.("reconnecting");
        onError?.(formatFirestoreError(err));
      }
    );
  }

  let closed = false;
  let es = null;
  let retryTimer = null;
  let pollTimer = null;
  let pollUnsub = null;
  let localUnsub = null;

  const connectSSE = () => {
    if (closed) return;
    es?.close();
    es = new EventSource(`/api/rooms/${encodeURIComponent(cleanCode)}/events`);
    es.onopen = () => {
      onConnectionChange?.("connected");
    };
    es.onmessage = (event) => {
      onConnectionChange?.("connected");
      try {
        const payload = JSON.parse(event.data);
        const room = payload && "room" in payload ? payload.room : payload;
        const serverTime = payload?.serverTime ?? Date.now();
        onData(room, serverTime);
      } catch (err) {
        onError?.(err);
      }
    };
    es.onerror = () => {
      onConnectionChange?.("reconnecting");
      if (closed) return;
      if (es.readyState === EventSource.CLOSED && !retryTimer) {
        retryTimer = setTimeout(() => {
          retryTimer = null;
          connectSSE();
        }, 1200);
      }
    };
  };

  const startHttpPoll = () => {
    let inFlight = false;
    let lastVersion = undefined;
    const pollNow = async () => {
      if (closed || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}`, { cache: "no-store" });
        if (closed) return;
        if (!res.ok) throw new Error(`Sync error (${res.status})`);
        const payload = await res.json();
        const nextRoom = payload?.room ?? null;
        const nextVer = nextRoom ? (nextRoom._v ?? JSON.stringify(nextRoom).length) : null;
        onConnectionChange?.("connected");
        if (nextVer !== lastVersion) {
          lastVersion = nextVer;
          onData(nextRoom, payload?.serverTime ?? Date.now());
        }
      } catch (err) {
        onConnectionChange?.("reconnecting");
        onError?.(err);
      } finally {
        inFlight = false;
      }
    };

    let triggers = pollTriggers.get(cleanCode);
    if (!triggers) {
      triggers = new Set();
      pollTriggers.set(cleanCode, triggers);
    }
    triggers.add(pollNow);
    pollUnsub = () => {
      triggers.delete(pollNow);
      if (triggers.size === 0) pollTriggers.delete(cleanCode);
    };

    pollNow();
    pollTimer = setInterval(pollNow, 900);
  };

  getServerInfo().then((info) => {
    if (closed) return;
    if (info.available) {
      if (info.realtime === "poll") startHttpPoll();
      else connectSSE();
      return;
    }

    onConnectionChange?.("connected");
    let listeners = localListeners.get(cleanCode);
    if (!listeners) {
      listeners = new Set();
      localListeners.set(cleanCode, listeners);
    }
    listeners.add(onData);
    try {
      onData(readLocalRoom(cleanCode), Date.now());
    } catch (err) {
      onError?.(err);
    }
    localUnsub = () => {
      listeners.delete(onData);
      if (listeners.size === 0) localListeners.delete(cleanCode);
    };
  });

  return () => {
    closed = true;
    clearTimeout(retryTimer);
    clearInterval(pollTimer);
    es?.close();
    pollUnsub?.();
    localUnsub?.();
  };
}

export async function createRoomDoc(roomCode, data) {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) throw new Error("Invalid room code.");
  const safeSettings = {
    bidTimerSec: data.settings?.bidTimerSec || DEFAULT_BID_SEC,
    auctionMode: data.settings?.auctionMode || "Mega Auction",
    startingPurse: DEFAULT_PURSE,
    entryMode: data.settings?.entryMode === "cricket" ? "cricket" : "auction",
    directOvers: Math.max(1, Math.min(50, Math.round(Number(data.settings?.directOvers) || 5))),
    practiceMode: Boolean(data.settings?.practiceMode)
  };
  const safeTeams = Object.fromEntries(TEAMS.map((t) => [t, { budget: DEFAULT_PURSE, squad: [] }]));
  const safeData = stripUndefined({ ...data, code: cleanCode, settings: safeSettings, teams: safeTeams });

  if (!isLocalMode) {
    try {
      await setDoc(doc(db, "rooms", cleanCode), { ...safeData, createdAt: serverTimestamp() });
      return;
    } catch (err) {
      throw formatFirestoreError(err);
    }
  }
  if (await hasServerApi()) {
    const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...safeData, createdAt: Date.now() })
    });
    if (!res.ok) throw new Error("Failed to create room on local server.");
    return;
  }
  writeLocalRoom(cleanCode, { ...safeData, createdAt: Date.now() });
}

function getBidMs(room) {
  return (room.settings?.bidTimerSec || DEFAULT_BID_SEC) * 1000;
}

function advanceFallback(room, patch, now) {
  const soldIds = patch.soldPlayerIds ?? room.soldPlayerIds ?? [];
  let idx = (room.auctionIndex ?? -1) + 1;
  while (idx < room.playerOrder.length && soldIds.includes(room.playerOrder[idx])) idx++;
  const activity = [...(patch.activity ?? room.activity ?? [])];

  if (idx >= room.playerOrder.length) {
    const finishedRoom = { ...room, ...patch };
    const tourn = finishedRoom.tournament || createTournament(finishedRoom);
    return {
      ...patch,
      status: "finished",
      currentAuction: null,
      tournament: tourn,
      activity: [...activity, { kind: "info", text: `Auction completed! ${tourn.participatingTeams.length}-team knockout tournament started.`, at: now }].slice(-40)
    };
  }
  const p = PLAYERS.find((x) => x.id === room.playerOrder[idx]);
  const roundId = `${idx}-${now}-${Math.random().toString(36).slice(2, 6)}`;
  const bidMs = getBidMs(room);
  return {
    ...patch,
    status: "live",
    auctionIndex: idx,
    currentAuction: {
      playerId: p.id,
      basePrice: p.basePrice,
      currentBid: 0,
      highestTeam: null,
      highestBidder: null,
      status: "live",
      paused: false,
      pausedRemainingMs: null,
      roundId,
      bidEndsAt: now + bidMs,
      countdownMs: bidMs,
      mode: "opening"
    },
    activity:
      idx === 0
        ? [...activity, { kind: "start", text: "Auction has started!", at: now }].slice(-40)
        : activity
  };
}

function applyFallbackAction(room, action) {
  if (!room) throw new Error("Room code not found.");
  const now = Date.now();

  if (action.type === "join") {
    if (room.status === "finished") throw new Error("This match or auction has already finished.");
    const existing = room.members?.[action.uid];
    const chosen = action.team && TEAMS.includes(action.team) ? action.team : existing?.team;
    if (!chosen || !TEAMS.includes(chosen)) {
      throw new Error("Please select an IPL team before joining.");
    }
    const conflict = Object.entries(room.members || {}).find(
      ([id, m]) => id !== action.uid && m.team === chosen
    );
    if (conflict) {
      throw new Error(`${chosen} is already taken by ${conflict[1].name}. Choose a different team.`);
    }
    const members = {
      ...room.members,
      [action.uid]: { ...(existing || {}), name: action.name.trim(), team: chosen, joinedAt: existing?.joinedAt || now }
    };
    return {
      members,
      activity: [...(room.activity || []).slice(-39), { kind: "join", team: chosen, text: `${action.name.trim()} joined with ${chosen}`, at: now }]
    };
  }

  if (action.type === "chooseTeam") {
    if (!action.team || !TEAMS.includes(action.team)) throw new Error("Select a valid IPL team.");
    if (room.currentAuction?.currentBid > 0) throw new Error("Team cannot be changed after bidding starts.");
    const takenBy = Object.entries(room.members || {}).find(
      ([id, m]) => id !== action.uid && m.team === action.team
    );
    if (takenBy) throw new Error(`Already selected by ${takenBy[1].name}.`);
    const memberName = room.members?.[action.uid]?.name || "Manager";
    return {
      members: { ...room.members, [action.uid]: { ...room.members[action.uid], team: action.team } },
      activity: [...(room.activity || []).slice(-39), { kind: "team", team: action.team, text: `${memberName} selected ${action.team}`, at: now }]
    };
  }

  if (action.type === "toggleReady") {
    const m = room.members?.[action.uid];
    if (!m) throw new Error("Member not found.");
    const nextReady = !m.ready;
    return {
      members: { ...room.members, [action.uid]: { ...m, ready: nextReady } },
      activity: [...(room.activity || []).slice(-39), { kind: "info", team: m.team, text: `${m.name} is ${nextReady ? "Ready ✓" : "Not Ready"}`, at: now }]
    };
  }

  if (action.type === "leave") {
    const m = room.members?.[action.uid];
    if (!m) return {};
    const members = { ...room.members };
    delete members[action.uid];
    return {
      members,
      activity: [...(room.activity || []).slice(-39), { kind: "info", team: m.team, text: `${m.name} left the room`, at: now }]
    };
  }

  if (action.type === "updateSettings") {
    if (room.hostId !== action.uid) throw new Error("Only host can change settings.");
    const next = { ...room.settings, ...action.settings, startingPurse: DEFAULT_PURSE };
    if (room.status === "lobby") {
      const isCricketMode = next.entryMode === "cricket" || room.settings?.entryMode === "cricket";
      const nextTeams = isCricketMode
        ? room.teams || Object.fromEntries(TEAMS.map((t) => [t, { budget: DEFAULT_PURSE, squad: [] }]))
        : Object.fromEntries(TEAMS.map((t) => [t, { budget: DEFAULT_PURSE, squad: [] }]));
      const playerOrder = getPoolForMode(next.auctionMode);
      return { settings: next, teams: nextTeams, playerOrder };
    }
    const timerChanged = next.bidTimerSec !== room.settings?.bidTimerSec;
    const mergedSettings = { ...room.settings, bidTimerSec: next.bidTimerSec };
    let nextAuction = room.currentAuction;
    if (timerChanged && nextAuction && nextAuction.status === "live") {
      const newMs = next.bidTimerSec * 1000;
      nextAuction = nextAuction.paused
        ? { ...nextAuction, countdownMs: newMs, pausedRemainingMs: Math.min(nextAuction.pausedRemainingMs || newMs, newMs) }
        : { ...nextAuction, countdownMs: newMs, bidEndsAt: now + newMs };
    }
    return {
      settings: mergedSettings,
      currentAuction: nextAuction,
      activity: timerChanged
        ? [...(room.activity || []).slice(-39), { kind: "settings", text: `${room.hostName} changed bid timer to ${next.bidTimerSec}s`, at: now }]
        : room.activity
    };
  }

  if (action.type === "chat") {
    const member = room.members?.[action.uid];
    if (!member) throw new Error("Join the room to chat.");
    const text = String(action.text || "").trim().slice(0, 200);
    if (!text) throw new Error("Message cannot be empty.");
    return {
      chat: [
        ...(room.chat || []).slice(-49),
        { id: `${now}-${Math.random().toString(36).slice(2, 6)}`, uid: action.uid, name: member.name, team: member.team, text, at: now }
      ]
    };
  }

  if (action.type === "nextPlayer") {
    if (room.hostId !== action.uid) throw new Error("Only host can start the auction.");
    if (room.currentAuction && room.currentAuction.status === "live") throw new Error("Current player auction is still live.");
    return advanceFallback(room, {}, now);
  }

  if (action.type === "advanceBanner") {
    const a = room.currentAuction;
    if (!a || (a.status !== "sold" && a.status !== "unsold")) return undefined;
    if (action.roundId && a.roundId !== action.roundId) return undefined;
    return advanceFallback(room, {}, now);
  }

  if (action.type === "togglePause") {
    if (room.hostId !== action.uid) throw new Error("Only host can pause the auction.");
    const a = room.currentAuction;
    if (!a || a.status !== "live") throw new Error("No live player auction.");
    if (!a.paused) {
      const remaining = Math.max(1000, (a.bidEndsAt || now) - now);
      return {
        currentAuction: { ...a, paused: true, pausedRemainingMs: remaining, bidEndsAt: null },
        activity: [...(room.activity || []).slice(-39), { kind: "info", text: "Auction paused by host", at: now }]
      };
    }
    const resumeMs = Math.max(1000, a.pausedRemainingMs || getBidMs(room));
    return {
      currentAuction: { ...a, paused: false, pausedRemainingMs: null, bidEndsAt: now + resumeMs },
      activity: [...(room.activity || []).slice(-39), { kind: "start", text: "Auction resumed", at: now }]
    };
  }

  if (action.type === "bid") {
    const a = room.currentAuction;
    if (!a || a.status !== "live") throw new Error("Bidding is closed.");
    if (a.paused) throw new Error("Auction is paused.");
    if (a.bidEndsAt && now >= a.bidEndsAt) throw new Error("Bidding time expired for this player.");
    const teamNow = room.members?.[action.uid]?.team;
    const t = room.teams?.[teamNow];
    if (!teamNow || !t) throw new Error("Select a valid franchise first.");
    if ((t.squad?.length || 0) >= MAX_SQUAD_SIZE) {
      throw new Error(`Squad full: maximum ${MAX_SQUAD_SIZE} players reached.`);
    }
    if (t.budget <= 0) throw new Error("Cannot bid: remaining purse is ₹0.");
    if (a.highestTeam === teamNow) throw new Error("Your team already has the highest bid.");
    const amount = +Number(action.amount).toFixed(2);
    const min = a.highestTeam ? +(a.currentBid + 0.25).toFixed(2) : a.basePrice;
    if (!Number.isFinite(amount) || amount < min) throw new Error(`Minimum bid is ${money(min)}.`);
    if (amount > MAX_PLAYER_BID) throw new Error(`Maximum bid per player is ${money(MAX_PLAYER_BID)}.`);
    if (amount > t.budget) throw new Error(`Bid exceeds remaining purse (${money(t.budget)}).`);
    const p = PLAYERS.find((x) => x.id === a.playerId);
    const bidMs = getBidMs(room);
    return {
      currentAuction: {
        ...a,
        currentBid: amount,
        highestTeam: teamNow,
        highestBidder: action.uid,
        bidEndsAt: now + bidMs,
        countdownMs: bidMs,
        mode: "bid"
      },
      activity: [...(room.activity || []).slice(-39), { kind: "bid", team: teamNow, text: `${teamNow} bid ${money(amount)} for ${p?.name || "player"}`, at: now }]
    };
  }

  if (action.type === "closePlayer" || action.type === "expireRound") {
    const a = room.currentAuction;
    if (!a || a.status !== "live") return undefined;
    if (action.type === "expireRound") {
      if (action.roundId && a.roundId !== action.roundId) return undefined;
      if (a.bidEndsAt && now < a.bidEndsAt) return undefined;
    } else if (room.hostId !== action.uid) {
      throw new Error("Only host can close manually.");
    }
    const rawSold = action.type === "closePlayer" ? Boolean(action.sold) : Boolean(a.highestTeam);
    if (action.type === "closePlayer" && action.sold && !a.highestTeam) {
      throw new Error("No bids yet. Mark the player unsold instead.");
    }
    const buyerTeam = rawSold ? room.teams?.[a.highestTeam] : null;
    if (action.type === "closePlayer" && action.sold && buyerTeam) {
      if ((buyerTeam.squad?.length || 0) >= MAX_SQUAD_SIZE) {
        throw new Error(`${a.highestTeam} already reached the ${MAX_SQUAD_SIZE}-player squad limit.`);
      }
      if (buyerTeam.budget < a.currentBid) {
        throw new Error(`${a.highestTeam} does not have enough remaining purse.`);
      }
    }
    const sold =
      rawSold &&
      Boolean(buyerTeam) &&
      (buyerTeam.squad?.length || 0) < MAX_SQUAD_SIZE &&
      buyerTeam.budget >= a.currentBid &&
      a.currentBid <= MAX_PLAYER_BID;
    const p = PLAYERS.find((x) => x.id === a.playerId);
    const nextTeams = { ...room.teams };
    const soldIds = [...(room.soldPlayerIds || [])];
    const unsoldIds = [...(room.unsoldPlayerIds || [])];
    if (sold) {
      const t = { ...nextTeams[a.highestTeam] };
      t.budget = +(t.budget - a.currentBid).toFixed(2);
      t.squad = [...(t.squad || []), { ...p, soldPrice: a.currentBid }];
      nextTeams[a.highestTeam] = t;
      soldIds.push(p.id);
    } else {
      unsoldIds.push(p.id);
    }
    const lastResult = {
      playerId: p.id,
      playerName: p.name,
      sold,
      team: sold ? a.highestTeam : null,
      amount: sold ? a.currentBid : 0,
      at: now
    };
    const buyerName = sold ? (room.members?.[a.highestBidder]?.name || room.hostName) : null;
    const resultEntry = sold
      ? { kind: "soldCard", team: a.highestTeam, buyerName, playerName: p.name, amount: a.currentBid, text: `${p.name} SOLD to ${a.highestTeam} for ${money(a.currentBid)}`, at: now }
      : { kind: "unsold", playerName: p.name, text: `${p.name} went UNSOLD`, at: now };
    return {
      teams: nextTeams,
      soldPlayerIds: soldIds,
      unsoldPlayerIds: unsoldIds,
      lastResult,
      currentAuction: { ...a, status: sold ? "sold" : "unsold", bidEndsAt: null, paused: false },
      activity: [...(room.activity || []), resultEntry].slice(-40)
    };
  }

  if (action.type === "kick") {
    if (room.hostId !== action.uid) throw new Error("Only host can kick teams.");
    if (!action.targetUid || action.targetUid === room.hostId) {
      throw new Error("Host cannot be kicked.");
    }
    const target = room.members?.[action.targetUid];
    if (!target) throw new Error("Team member not found.");
    const members = { ...room.members };
    delete members[action.targetUid];
    const kickedUids = [...new Set([...(room.kickedUids || []), action.targetUid])];
    let nextAuction = room.currentAuction;
    if (nextAuction?.status === "live" && nextAuction.highestBidder === action.targetUid) {
      const bidMs = getBidMs(room);
      nextAuction = {
        ...nextAuction,
        currentBid: 0,
        highestTeam: null,
        highestBidder: null,
        mode: "opening",
        countdownMs: bidMs,
        bidEndsAt: nextAuction.paused ? null : now + bidMs,
        pausedRemainingMs: nextAuction.paused ? bidMs : null
      };
    }
    return {
      members,
      kickedUids,
      currentAuction: nextAuction,
      activity: [
        ...(room.activity || []).slice(-39),
        { kind: "info", team: target.team, text: `${target.name} (${target.team}) was kicked by host`, at: now }
      ]
    };
  }

  if (action.type === "toggleSquadPlayer") {
    if (room.status !== "lobby") throw new Error("Squad customization is only available in lobby.");
    const member = room.members?.[action.uid];
    const targetTeam = action.team && TEAMS.includes(action.team) ? action.team : member?.team;
    if (!targetTeam || (member?.team !== targetTeam && room.hostId !== action.uid)) {
      throw new Error("You can only customize your own team squad.");
    }
    const p = PLAYERS.find((x) => x.id === action.playerId);
    if (!p) throw new Error("Player not found.");
    const tObj = room.teams?.[targetTeam] || { budget: DEFAULT_PURSE, squad: [] };
    const curSquad = [...(tObj.squad || [])];
    const exists = curSquad.some((x) => x.id === p.id);
    let nextSquad;
    if (exists) {
      nextSquad = curSquad.filter((x) => x.id !== p.id);
    } else {
      if (curSquad.length >= MAX_SQUAD_SIZE) throw new Error(`Maximum ${MAX_SQUAD_SIZE} players per squad.`);
      nextSquad = [...curSquad, { ...p, soldPrice: p.basePrice }];
    }
    return {
      teams: { ...room.teams, [targetTeam]: { ...tObj, squad: nextSquad } }
    };
  }

  if (action.type === "autoFillSquad") {
    if (room.status !== "lobby") throw new Error("Auto-fill is only available in lobby.");
    const member = room.members?.[action.uid];
    const targetTeam = action.team && TEAMS.includes(action.team) ? action.team : member?.team;
    if (!targetTeam || (member?.team !== targetTeam && room.hostId !== action.uid)) {
      throw new Error("You can only fill your own team squad.");
    }
    const usedOtherIds = new Set(
      Object.entries(room.teams || {})
        .filter(([t]) => t !== targetTeam)
        .flatMap(([, obj]) => (obj?.squad || []).map((p) => p.id))
    );
    const tIdx = Math.max(0, TEAMS.indexOf(targetTeam));
    const pool = PLAYERS.filter((p) => !usedOtherIds.has(p.id));
    const rotated = [...pool.slice((tIdx * 11) % Math.max(1, pool.length)), ...pool.slice(0, (tIdx * 11) % Math.max(1, pool.length))];
    const pick = [
      ...rotated.filter((p) => p.role === "Batsman").slice(0, 5),
      ...rotated.filter((p) => p.role === "Wicketkeeper").slice(0, 2),
      ...rotated.filter((p) => p.role === "All-Rounder").slice(0, 3),
      ...rotated.filter((p) => p.role === "Bowler").slice(0, 5)
    ];
    for (const p of rotated) {
      if (pick.length >= 15) break;
      if (!pick.some((x) => x.id === p.id)) pick.push(p);
    }
    return {
      teams: {
        ...room.teams,
        [targetTeam]: { ...(room.teams?.[targetTeam] || { budget: DEFAULT_PURSE }), squad: pick.map((p) => ({ ...p, soldPrice: p.basePrice })) }
      },
      activity: [...(room.activity || []).slice(-39), { kind: "info", team: targetTeam, text: `${targetTeam} auto-filled 15-player match squad`, at: now }]
    };
  }

  if (action.type === "endAuction") {
    if (room.hostId !== action.uid) throw new Error("Only host can end the auction.");
    const tourn = room.tournament || createTournament(room);
    return {
      status: "finished",
      currentAuction: null,
      tournament: tourn,
      activity: [...(room.activity || []).slice(-39), { kind: "info", text: `Auction ended — ${tourn.participatingTeams.length}-team knockout tournament started!`, at: now }]
    };
  }

  if (action.type === "tournamentStep") {
    if (room.hostId !== action.uid) throw new Error("Only host can control the tournament.");
    if (room.status !== "finished") throw new Error("Finish the auction first.");
    const nextTourn = advanceTournament(room, action.mode || "next");
    const lastM = nextTourn.lastMatch;
    const logMsg =
      action.mode === "toggleAuto"
        ? null
        : nextTourn.champion
          ? { kind: "soldCard", team: nextTourn.champion, buyerName: "CHAMPION", playerName: "Grand Final Trophy", amount: 0, text: `🏆 ${nextTourn.champion} won the Tournament! (${lastM?.margin || ""})`, at: now }
          : lastM
            ? { kind: "info", team: lastM.winner, text: `${lastM.label}: ${lastM.margin}`, at: now }
            : null;
    return {
      tournament: nextTourn,
      activity: logMsg ? [...(room.activity || []).slice(-39), logMsg] : room.activity
    };
  }

  if (action.type === "matchAction") {
    if (room.status !== "finished") throw new Error("Finish the auction first.");
    const nextTourn = handleMatchAction(room, action);
    const lastM = nextTourn.lastMatch;
    const justFinished = nextTourn.liveMatch?.phase === "completed" && room.tournament?.liveMatch?.phase !== "completed";
    const logMsg = justFinished
      ? nextTourn.champion
        ? { kind: "soldCard", team: nextTourn.champion, buyerName: "CHAMPION", playerName: "Grand Final Trophy", amount: 0, text: `🏆 ${nextTourn.champion} won the Tournament! (${lastM?.margin || ""})`, at: now }
        : { kind: "info", team: lastM?.winner, text: `${lastM?.label}: ${lastM?.margin}`, at: now }
      : null;
    return {
      tournament: nextTourn,
      activity: logMsg ? [...(room.activity || []).slice(-39), logMsg] : room.activity
    };
  }

  throw new Error("Unknown action.");
}

export async function performRoomAction(roomCode, action) {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) throw new Error("Room code not found.");

  if (!isLocalMode) {
    const ref = doc(db, "rooms", cleanCode);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const patch = applyFallbackAction(snap.exists() ? snap.data() : null, action);
        if (patch !== undefined) tx.update(ref, stripUndefined(patch));
      });
      return;
    } catch (err) {
      throw formatFirestoreError(err);
    }
  }

  if (await hasServerApi()) {
    const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action)
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "Action failed.");
    triggerRoomPoll(cleanCode);
    return body;
  }

  const current = readLocalRoom(cleanCode);
  if (!current && typeof location !== "undefined" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
    throw new Error("Room code not found on this device. Cross-device multiplayer requires Firebase env vars (VITE_FIREBASE_*) configured in Vercel.");
  }
  const patch = applyFallbackAction(current, action);
  if (patch !== undefined) {
    writeLocalRoom(cleanCode, stripUndefined({ ...current, ...patch }));
  }
}
