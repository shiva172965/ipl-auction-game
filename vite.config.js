import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { getPoolForMode, PLAYERS, TEAMS } from "./src/players.js";
import { getActiveInnings } from "./src/cricketEngine.js";
import { advanceTournament, createTournament, handleMatchAction } from "./src/tournament.js";

const DEFAULT_BID_SEC = 5;
const DEFAULT_PURSE = 150;
const MAX_PLAYER_BID = 30;
const MAX_SQUAD_SIZE = 25;
const SETTLE_BANNER_MS = 2500;
const TOURNAMENT_STEP_MS = 3000;
const VALID_TIMERS = [5, 10, 15, 20, 25];
const VALID_PURSES = [150];
const VALID_MODES = ["IPL 2026 Mock Auction", "Legends Upgraded", "IPL Legends Auction", "Mega Auction"];

function money(n) {
  return `₹${Number(n || 0).toFixed(2)} Cr`;
}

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

function localRoomsPlugin() {
  const rooms = new Map();
  const users = new Map();
  const subscribers = new Map();
  const timers = new Map();
  let snapshotPath = path.join(os.tmpdir(), "ipl-auction-rooms-5173.json");
  let usersPath = path.join(os.tmpdir(), "ipl-auction-users-5173.json");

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

  function getBidMs(room) {
    return (room.settings?.bidTimerSec || DEFAULT_BID_SEC) * 1000;
  }

  function scheduleRoundTimer(code, roundId, bidEndsAt) {
    clearRoomTimer(code);
    if (!bidEndsAt) return;
    const delay = Math.max(0, bidEndsAt - Date.now());
    const handle = setTimeout(() => {
      timers.delete(code);
      finalizePlayer(code, { expectedRoundId: roundId });
    }, delay);
    timers.set(code, handle);
  }

  function scheduleBannerTimer(code, roundId) {
    clearRoomTimer(code);
    const handle = setTimeout(() => {
      timers.delete(code);
      const room = rooms.get(code);
      if (!room || !room.currentAuction || room.currentAuction.roundId !== roundId) return;
      const { updated, nextRound } = advanceToNextPlayer(room, {});
      rooms.set(code, updated);
      if (nextRound) scheduleRoundTimer(code, nextRound.roundId, nextRound.bidEndsAt);
      else if (updated.status === "finished" && updated.tournament?.autoRun) scheduleTournamentTimer(code);
      broadcast(code);
    }, SETTLE_BANNER_MS);
    timers.set(code, handle);
  }

  function applyTournamentStep(code, mode = "next") {
    const room = rooms.get(code);
    if (!room || room.status !== "finished") return null;
    const now = Date.now();
    const nextTourn = advanceTournament(room, mode);
    const lastM = nextTourn.lastMatch;
    const logMsg =
      mode === "toggleAuto"
        ? null
        : nextTourn.champion
          ? { kind: "soldCard", team: nextTourn.champion, buyerName: "CHAMPION", playerName: "Grand Final Trophy", amount: 0, text: `🏆 ${nextTourn.champion} won the Tournament! (${lastM?.margin || ""})`, at: now }
          : lastM
            ? { kind: "info", team: lastM.winner, text: `${lastM.label}: ${lastM.margin}`, at: now }
            : null;
    const updated = {
      ...room,
      tournament: nextTourn,
      activity: logMsg ? [...(room.activity || []).slice(-39), logMsg] : room.activity,
      _v: (room._v || 0) + 1
    };
    rooms.set(code, updated);
    if (nextTourn.autoRun && nextTourn.stage !== "completed") {
      scheduleTournamentTimer(code);
    } else {
      clearRoomTimer(code);
    }
    broadcast(code);
    return updated;
  }

  function scheduleTournamentTimer(code) {
    clearRoomTimer(code);
    const room = rooms.get(code);
    if (!room || room.status !== "finished" || !room.tournament?.autoRun || room.tournament.stage === "completed" || room.tournament.liveMatch) {
      return;
    }
    const handle = setTimeout(() => {
      timers.delete(code);
      applyTournamentStep(code, "next");
    }, TOURNAMENT_STEP_MS);
    timers.set(code, handle);
  }

  function advanceToNextPlayer(room, basePatch) {
    const soldIds = basePatch.soldPlayerIds ?? room.soldPlayerIds ?? [];
    let idx = (room.auctionIndex ?? -1) + 1;
    while (idx < room.playerOrder.length && soldIds.includes(room.playerOrder[idx])) {
      idx++;
    }

    const now = Date.now();
    const activity = [...(basePatch.activity ?? room.activity ?? [])];

    if (idx >= room.playerOrder.length) {
      const finishedRoom = { ...room, ...basePatch };
      const tourn = finishedRoom.tournament || createTournament(finishedRoom);
      return {
        updated: {
          ...finishedRoom,
          status: "finished",
          currentAuction: null,
          tournament: tourn,
          activity: [...activity, { kind: "info", text: `Auction completed! ${tourn.participatingTeams.length}-team knockout tournament started.`, at: now }].slice(-40),
          _v: (room._v || 0) + 1
        },
        nextRound: null
      };
    }

    const nextPlayer = PLAYERS.find((x) => x.id === room.playerOrder[idx]);
    const roundId = `${idx}-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const bidMs = getBidMs(room);
    const nextAuction = {
      playerId: nextPlayer.id,
      basePrice: nextPlayer.basePrice,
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
    };

    const nextActivity =
      idx === 0
        ? [...activity, { kind: "start", text: "Auction has started!", at: now }].slice(-40)
        : activity;

    return {
      updated: {
        ...room,
        ...basePatch,
        status: "live",
        auctionIndex: idx,
        currentAuction: nextAuction,
        activity: nextActivity,
        _v: (room._v || 0) + 1
      },
      nextRound: { roundId, bidEndsAt: nextAuction.bidEndsAt }
    };
  }

  function finalizePlayer(code, { expectedRoundId = null, forceSold = null, actorUid = null } = {}) {
    const room = rooms.get(code);
    if (!room) return { status: 404, error: "Room code not found." };
    const a = room.currentAuction;
    if (!a || a.status !== "live") return { status: 400, error: "No live player." };
    if (expectedRoundId && a.roundId !== expectedRoundId) return { status: 200, room };
    if (actorUid && room.hostId !== actorUid) return { status: 403, error: "Only host can close manually." };

    const rawSold = forceSold !== null ? forceSold : Boolean(a.highestTeam);
    if (forceSold === true && !a.highestTeam) {
      return { status: 400, error: "No bids yet. Mark the player unsold instead." };
    }

    const buyerTeam = rawSold ? room.teams?.[a.highestTeam] : null;
    if (forceSold === true && buyerTeam) {
      if ((buyerTeam.squad?.length || 0) >= MAX_SQUAD_SIZE) {
        return { status: 400, error: `${a.highestTeam} already reached the ${MAX_SQUAD_SIZE}-player squad limit.` };
      }
      if (buyerTeam.budget < a.currentBid) {
        return { status: 400, error: `${a.highestTeam} does not have enough remaining purse.` };
      }
    }

    const sold =
      rawSold &&
      buyerTeam &&
      (buyerTeam.squad?.length || 0) < MAX_SQUAD_SIZE &&
      buyerTeam.budget >= a.currentBid &&
      a.currentBid <= MAX_PLAYER_BID;

    clearRoomTimer(code);

    const p = PLAYERS.find((x) => x.id === a.playerId);
    const nextTeams = { ...room.teams };
    const soldIds = [...(room.soldPlayerIds || [])];
    const unsoldIds = [...(room.unsoldPlayerIds || [])];
    const now = Date.now();

    if (sold) {
      const t = { ...nextTeams[a.highestTeam] };
      t.budget = +(t.budget - a.currentBid).toFixed(2);
      t.squad = [...(t.squad || []), { ...p, soldPrice: a.currentBid }];
      nextTeams[a.highestTeam] = t;
      soldIds.push(p.id);
    } else {
      unsoldIds.push(p.id);
    }

    const buyerName = sold ? (room.members?.[a.highestBidder]?.name || room.hostName) : null;
    const resultEntry = sold
      ? {
          kind: "soldCard",
          team: a.highestTeam,
          buyerName,
          playerName: p.name,
          amount: a.currentBid,
          text: `${p.name} SOLD to ${a.highestTeam} for ${money(a.currentBid)}`,
          at: now
        }
      : { kind: "unsold", playerName: p.name, text: `${p.name} went UNSOLD`, at: now };

    const lastResult = {
      playerId: p.id,
      playerName: p.name,
      sold,
      team: sold ? a.highestTeam : null,
      amount: sold ? a.currentBid : 0,
      at: now
    };

    const updated = {
      ...room,
      teams: nextTeams,
      soldPlayerIds: soldIds,
      unsoldPlayerIds: unsoldIds,
      lastResult,
      currentAuction: {
        ...a,
        status: sold ? "sold" : "unsold",
        bidEndsAt: null,
        paused: false
      },
      activity: [...(room.activity || []), resultEntry].slice(-40),
      _v: (room._v || 0) + 1
    };

    rooms.set(code, updated);
    scheduleBannerTimer(code, a.roundId);
    broadcast(code);
    return { status: 200, room: updated };
  }

  function handleAction(code, action) {
    const room = rooms.get(code);
    if (!room) return { status: 404, error: "Room code not found." };
    const now = Date.now();

    if (action.type === "join") {
      if (room.status === "finished") return { status: 400, error: "This match or auction has already finished." };
      const memberName = String(action.name || "").trim();
      if (!memberName || !action.uid) return { status: 400, error: "Invalid join details." };
      const existing = room.members?.[action.uid];
      const requested = action.team && TEAMS.includes(action.team) ? action.team : existing?.team;
      if (!requested || !TEAMS.includes(requested)) {
        return { status: 400, error: "Please select an IPL team before joining." };
      }
      const conflict = Object.entries(room.members || {}).find(
        ([id, m]) => id !== action.uid && m.team === requested
      );
      if (conflict) {
        return { status: 400, error: `${requested} is already taken by ${conflict[1].name}. Choose a different team.` };
      }
      const members = {
        ...room.members,
        [action.uid]: { ...(existing || {}), name: memberName, team: requested, joinedAt: existing?.joinedAt || now }
      };
      const updated = {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "join", team: requested, text: `${memberName} joined with ${requested}`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "chooseTeam") {
      if (!room.members?.[action.uid]) return { status: 400, error: "Member not found." };
      if (!action.team || !TEAMS.includes(action.team)) return { status: 400, error: "Select a valid IPL team." };
      if (room.currentAuction?.currentBid > 0) {
        return { status: 400, error: "Team cannot be changed after bidding starts." };
      }
      const takenBy = Object.entries(room.members || {}).find(
        ([id, m]) => id !== action.uid && m.team === action.team
      );
      if (takenBy) {
        return { status: 400, error: `Already selected by ${takenBy[1].name}.` };
      }
      const memberName = room.members[action.uid].name;
      const members = { ...room.members, [action.uid]: { ...room.members[action.uid], team: action.team } };
      const updated = {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "team", team: action.team, text: `${memberName} selected ${action.team}`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "toggleReady") {
      const m = room.members?.[action.uid];
      if (!m) return { status: 400, error: "Member not found." };
      const nextReady = !m.ready;
      const members = { ...room.members, [action.uid]: { ...m, ready: nextReady } };
      const updated = {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "info", team: m.team, text: `${m.name} is ${nextReady ? "Ready ✓" : "Not Ready"}`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "leave") {
      const m = room.members?.[action.uid];
      if (!m) return { status: 200, room };
      const members = { ...room.members };
      delete members[action.uid];
      const updated = {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "info", team: m.team, text: `${m.name} left the room`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "updateSettings") {
      if (room.hostId !== action.uid) return { status: 403, error: "Only host can change settings." };
      const next = { ...room.settings, ...action.settings };
      if (!VALID_TIMERS.includes(next.bidTimerSec)) next.bidTimerSec = DEFAULT_BID_SEC;

      if (room.status === "lobby") {
        if (!VALID_PURSES.includes(next.startingPurse)) next.startingPurse = DEFAULT_PURSE;
        if (!VALID_MODES.includes(next.auctionMode)) next.auctionMode = "Mega Auction";
        const isCricketMode = next.entryMode === "cricket" || room.settings?.entryMode === "cricket";
        const nextTeams = isCricketMode
          ? room.teams || Object.fromEntries(TEAMS.map((t) => [t, { budget: next.startingPurse, squad: [] }]))
          : Object.fromEntries(TEAMS.map((t) => [t, { budget: next.startingPurse, squad: [] }]));
        const playerOrder = getPoolForMode(next.auctionMode);
        const updated = {
          ...room,
          settings: next,
          teams: nextTeams,
          playerOrder,
          activity: [
            ...(room.activity || []).slice(-39),
            {
              kind: "settings",
              text: isCricketMode
                ? `${room.hostName} updated match setup (${next.directOvers || 5} overs${next.practiceMode ? " · Practice Slow" : ""})`
                : `${room.hostName} updated settings (${next.bidTimerSec}s · ${next.auctionMode} · ₹${next.startingPurse} Cr)`,
              at: now
            }
          ],
          _v: (room._v || 0) + 1
        };
        rooms.set(code, updated);
        broadcast(code);
        return { status: 200, room: updated };
      }

      // Live mid-auction: only bidTimerSec can change
      const timerChanged = next.bidTimerSec !== room.settings?.bidTimerSec;
      const mergedSettings = { ...room.settings, bidTimerSec: next.bidTimerSec };
      let nextAuction = room.currentAuction;
      if (timerChanged && nextAuction && nextAuction.status === "live") {
        const newMs = next.bidTimerSec * 1000;
        if (nextAuction.paused) {
          nextAuction = {
            ...nextAuction,
            countdownMs: newMs,
            pausedRemainingMs: Math.min(nextAuction.pausedRemainingMs || newMs, newMs)
          };
        } else {
          const bidEndsAt = now + newMs;
          nextAuction = { ...nextAuction, countdownMs: newMs, bidEndsAt };
          scheduleRoundTimer(code, nextAuction.roundId, bidEndsAt);
        }
      }
      const updated = {
        ...room,
        settings: mergedSettings,
        currentAuction: nextAuction,
        activity: timerChanged
          ? [...(room.activity || []).slice(-39), { kind: "settings", text: `${room.hostName} changed bid timer to ${next.bidTimerSec}s`, at: now }]
          : room.activity,
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "chat") {
      const member = room.members?.[action.uid];
      if (!member) return { status: 400, error: "Join the room to chat." };
      const text = String(action.text || "").trim().slice(0, 200);
      if (!text) return { status: 400, error: "Message cannot be empty." };
      const msg = {
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        uid: action.uid,
        name: member.name,
        team: member.team,
        text,
        at: now
      };
      const updated = {
        ...room,
        chat: [...(room.chat || []).slice(-49), msg],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "nextPlayer") {
      if (room.hostId !== action.uid) return { status: 403, error: "Only host can start the auction." };
      if (room.currentAuction && room.currentAuction.status === "live") {
        return { status: 400, error: "Current player auction is still live." };
      }
      const { updated, nextRound } = advanceToNextPlayer(room, {});
      rooms.set(code, updated);
      if (nextRound) scheduleRoundTimer(code, nextRound.roundId, nextRound.bidEndsAt);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "togglePause") {
      if (room.hostId !== action.uid) return { status: 403, error: "Only host can pause the auction." };
      const a = room.currentAuction;
      if (!a || a.status !== "live") return { status: 400, error: "No live player auction." };
      if (!a.paused) {
        const remaining = Math.max(1000, (a.bidEndsAt || now) - now);
        clearRoomTimer(code);
        const updated = {
          ...room,
          currentAuction: { ...a, paused: true, pausedRemainingMs: remaining, bidEndsAt: null },
          activity: [...(room.activity || []).slice(-39), { kind: "info", text: "Auction paused by host", at: now }],
          _v: (room._v || 0) + 1
        };
        rooms.set(code, updated);
        broadcast(code);
        return { status: 200, room: updated };
      }
      const resumeMs = Math.max(1000, a.pausedRemainingMs || getBidMs(room));
      const bidEndsAt = now + resumeMs;
      const updated = {
        ...room,
        currentAuction: { ...a, paused: false, pausedRemainingMs: null, bidEndsAt },
        activity: [...(room.activity || []).slice(-39), { kind: "start", text: "Auction resumed", at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      scheduleRoundTimer(code, a.roundId, bidEndsAt);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "bid") {
      const a = room.currentAuction;
      if (!a || a.status !== "live") return { status: 400, error: "Bidding is closed." };
      if (a.paused) return { status: 400, error: "Auction is paused." };
      if (a.bidEndsAt && now >= a.bidEndsAt) {
        finalizePlayer(code, { expectedRoundId: a.roundId });
        return { status: 409, error: "Bidding time expired for this player." };
      }
      const teamNow = room.members?.[action.uid]?.team;
      const t = room.teams?.[teamNow];
      if (!teamNow || !t) return { status: 400, error: "Select a valid franchise first." };
      if ((t.squad?.length || 0) >= MAX_SQUAD_SIZE) {
        return { status: 400, error: `Squad full: maximum ${MAX_SQUAD_SIZE} players reached.` };
      }
      if (t.budget <= 0) return { status: 400, error: "Cannot bid: remaining purse is ₹0." };
      if (a.highestTeam === teamNow) return { status: 400, error: "Your team already has the highest bid." };

      const amount = +Number(action.amount).toFixed(2);
      const min = a.highestTeam ? +(a.currentBid + 0.25).toFixed(2) : a.basePrice;
      if (!Number.isFinite(amount) || amount < min) return { status: 400, error: `Minimum bid is ${money(min)}.` };
      if (amount > MAX_PLAYER_BID) return { status: 400, error: `Maximum bid per player is ${money(MAX_PLAYER_BID)}.` };
      if (amount > t.budget) return { status: 400, error: `Bid exceeds remaining purse (${money(t.budget)}).` };

      const p = PLAYERS.find((x) => x.id === a.playerId);
      const bidMs = getBidMs(room);
      const bidEndsAt = now + bidMs;
      const updatedAuction = {
        ...a,
        currentBid: amount,
        highestTeam: teamNow,
        highestBidder: action.uid,
        bidEndsAt,
        countdownMs: bidMs,
        mode: "bid"
      };
      const updated = {
        ...room,
        currentAuction: updatedAuction,
        activity: [...(room.activity || []).slice(-39), { kind: "bid", team: teamNow, text: `${teamNow} bid ${money(amount)} for ${p?.name || "player"}`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      scheduleRoundTimer(code, a.roundId, bidEndsAt);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "closePlayer") {
      return finalizePlayer(code, { forceSold: Boolean(action.sold), actorUid: action.uid });
    }

    if (action.type === "kick") {
      if (room.hostId !== action.uid) return { status: 403, error: "Only host can kick teams." };
      if (!action.targetUid || action.targetUid === room.hostId) {
        return { status: 400, error: "Host cannot be kicked." };
      }
      const target = room.members?.[action.targetUid];
      if (!target) return { status: 404, error: "Team member not found." };
      const members = { ...room.members };
      delete members[action.targetUid];
      const kickedUids = [...new Set([...(room.kickedUids || []), action.targetUid])];
      let nextAuction = room.currentAuction;
      if (nextAuction?.status === "live" && nextAuction.highestBidder === action.targetUid) {
        const bidMs = getBidMs(room);
        const bidEndsAt = nextAuction.paused ? null : now + bidMs;
        nextAuction = {
          ...nextAuction,
          currentBid: 0,
          highestTeam: null,
          highestBidder: null,
          mode: "opening",
          countdownMs: bidMs,
          bidEndsAt,
          pausedRemainingMs: nextAuction.paused ? bidMs : null
        };
        if (bidEndsAt) scheduleRoundTimer(code, nextAuction.roundId, bidEndsAt);
      }
      const updated = {
        ...room,
        members,
        kickedUids,
        currentAuction: nextAuction,
        activity: [
          ...(room.activity || []).slice(-39),
          { kind: "info", team: target.team, text: `${target.name} (${target.team}) was kicked by host`, at: now }
        ],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "toggleSquadPlayer") {
      if (room.status !== "lobby") return { status: 400, error: "Squad customization is only available in lobby." };
      const member = room.members?.[action.uid];
      const targetTeam = action.team && TEAMS.includes(action.team) ? action.team : member?.team;
      if (!targetTeam || (member?.team !== targetTeam && room.hostId !== action.uid)) {
        return { status: 403, error: "You can only customize your own team squad." };
      }
      const p = PLAYERS.find((x) => x.id === action.playerId);
      if (!p) return { status: 404, error: "Player not found." };
      const tObj = room.teams?.[targetTeam] || { budget: DEFAULT_PURSE, squad: [] };
      const curSquad = [...(tObj.squad || [])];
      const exists = curSquad.some((x) => x.id === p.id);
      let nextSquad;
      if (exists) {
        nextSquad = curSquad.filter((x) => x.id !== p.id);
      } else {
        if (curSquad.length >= MAX_SQUAD_SIZE) return { status: 400, error: `Maximum ${MAX_SQUAD_SIZE} players per squad.` };
        nextSquad = [...curSquad, { ...p, soldPrice: p.basePrice }];
      }
      const updated = {
        ...room,
        teams: { ...room.teams, [targetTeam]: { ...tObj, squad: nextSquad } },
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "autoFillSquad") {
      if (room.status !== "lobby") return { status: 400, error: "Auto-fill is only available in lobby." };
      const member = room.members?.[action.uid];
      const targetTeam = action.team && TEAMS.includes(action.team) ? action.team : member?.team;
      if (!targetTeam || (member?.team !== targetTeam && room.hostId !== action.uid)) {
        return { status: 403, error: "You can only fill your own team squad." };
      }
      const usedOtherIds = new Set(
        Object.entries(room.teams || {})
          .filter(([t]) => t !== targetTeam)
          .flatMap(([, obj]) => (obj?.squad || []).map((p) => p.id))
      );
      const tIdx = Math.max(0, TEAMS.indexOf(targetTeam));
      const pool = PLAYERS.filter((p) => !usedOtherIds.has(p.id));
      const rotated = [...pool.slice((tIdx * 11) % Math.max(1, pool.length)), ...pool.slice(0, (tIdx * 11) % Math.max(1, pool.length))];
      const bats = rotated.filter((p) => p.role === "Batsman").slice(0, 5);
      const wks = rotated.filter((p) => p.role === "Wicketkeeper").slice(0, 2);
      const ars = rotated.filter((p) => p.role === "All-Rounder").slice(0, 3);
      const bowls = rotated.filter((p) => p.role === "Bowler").slice(0, 5);
      const pick = [...bats, ...wks, ...ars, ...bowls];
      for (const p of rotated) {
        if (pick.length >= 15) break;
        if (!pick.some((x) => x.id === p.id)) pick.push(p);
      }
      const updated = {
        ...room,
        teams: {
          ...room.teams,
          [targetTeam]: { ...(room.teams?.[targetTeam] || { budget: DEFAULT_PURSE }), squad: pick.map((p) => ({ ...p, soldPrice: p.basePrice })) }
        },
        activity: [...(room.activity || []).slice(-39), { kind: "info", team: targetTeam, text: `${targetTeam} auto-filled 15-player match squad`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "endAuction") {
      if (room.hostId !== action.uid) return { status: 403, error: "Only host can end the auction." };
      clearRoomTimer(code);
      const tourn = room.tournament || createTournament(room);
      const updated = {
        ...room,
        status: "finished",
        currentAuction: null,
        tournament: tourn,
        activity: [...(room.activity || []).slice(-39), { kind: "info", text: `Auction ended — ${tourn.participatingTeams.length}-team knockout tournament started!`, at: now }],
        _v: (room._v || 0) + 1
      };
      rooms.set(code, updated);
      if (tourn.autoRun && tourn.stage !== "completed") scheduleTournamentTimer(code);
      broadcast(code);
      return { status: 200, room: updated };
    }

    if (action.type === "tournamentStep") {
      if (room.hostId !== action.uid) return { status: 403, error: "Only host can control the tournament." };
      if (room.status !== "finished") return { status: 400, error: "Finish the auction first." };
      const updated = applyTournamentStep(code, action.mode || "next");
      return { status: 200, room: updated };
    }

    if (action.type === "matchAction") {
      if (room.status !== "finished") return { status: 400, error: "Finish the auction first." };
      try {
        const nextTourn = handleMatchAction(room, action);
        clearRoomTimer(code);
        const lastM = nextTourn.lastMatch;
        const justFinished = nextTourn.liveMatch?.phase === "completed" && room.tournament?.liveMatch?.phase !== "completed";
        const logMsg = justFinished
          ? nextTourn.champion
            ? { kind: "soldCard", team: nextTourn.champion, buyerName: "CHAMPION", playerName: "Grand Final Trophy", amount: 0, text: `🏆 ${nextTourn.champion} won the Tournament! (${lastM?.margin || ""})`, at: now }
            : { kind: "info", team: lastM?.winner, text: `${lastM?.label}: ${lastM?.margin}`, at: now }
          : null;
        const updated = {
          ...room,
          tournament: nextTourn,
          activity: logMsg ? [...(room.activity || []).slice(-39), logMsg] : room.activity,
          _v: (room._v || 0) + 1
        };
        rooms.set(code, updated);

        const activeInn = getActiveInnings(nextTourn.liveMatch);
        if (activeInn?.turnPhase === "BALL_IN_PLAY" && activeInn.pendingPlay) {
          const seq = activeInn.pendingPlay.seq;
          const delayMs = activeInn.pendingPlay.durationMs || 1650;
          const handle = setTimeout(() => {
            timers.delete(code);
            const cur = rooms.get(code);
            if (!cur?.tournament?.liveMatch) return;
            try {
              const finTourn = handleMatchAction(cur, { type: "matchAction", subType: "completeBall", uid: cur.hostId, seq });
              const finM = finTourn.lastMatch;
              const endedNow = finTourn.liveMatch?.phase === "completed" && cur.tournament.liveMatch.phase !== "completed";
              const finLog = endedNow
                ? finTourn.champion
                  ? { kind: "soldCard", team: finTourn.champion, buyerName: "CHAMPION", playerName: "Grand Final Trophy", amount: 0, text: `🏆 ${finTourn.champion} won the Tournament! (${finM?.margin || ""})`, at: Date.now() }
                  : { kind: "info", team: finM?.winner, text: `${finM?.label}: ${finM?.margin}`, at: Date.now() }
                : null;
              const nextRoom = {
                ...cur,
                tournament: finTourn,
                activity: finLog ? [...(cur.activity || []).slice(-39), finLog] : cur.activity,
                _v: (cur._v || 0) + 1
              };
              rooms.set(code, nextRoom);
              broadcast(code);
            } catch {}
          }, delayMs + 80);
          timers.set(code, handle);
        }

        broadcast(code);
        return { status: 200, room: updated };
      } catch (err) {
        const msg = err.message || "Match action failed.";
        return { status: /^(Only |Cannot auto-play)/i.test(msg) ? 403 : 400, error: msg };
      }
    }

    return { status: 400, error: "Unknown action." };
  }

  return {
    name: "local-auction-rooms",
    configureServer(server) {
      const port = server.config.server.port || 5173;
      snapshotPath = path.join(os.tmpdir(), `ipl-auction-rooms-${port}.json`);
      usersPath = path.join(os.tmpdir(), `ipl-auction-users-${port}.json`);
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

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (!url.pathname.startsWith("/api/")) return next();

        res.setHeader("Cache-Control", "no-store");

        if (url.pathname === "/api/info" && req.method === "GET") {
          const port = server.config.server.port || 5173;
          const lanUrls = getLanIps().map((ip) => `http://${ip}:${port}`);
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ lanUrls, serverTime: Date.now() }));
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

        const match = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)(?:\/(events|action))?$/i);
        if (!match) {
          res.statusCode = 404;
          res.end("Not found");
          return;
        }

        const code = match[1].toUpperCase();
        const subRoute = match[2]?.toLowerCase() || "";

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
            const safeSettings = {
              bidTimerSec: VALID_TIMERS.includes(body.settings?.bidTimerSec) ? body.settings.bidTimerSec : DEFAULT_BID_SEC,
              auctionMode: VALID_MODES.includes(body.settings?.auctionMode) ? body.settings.auctionMode : "Mega Auction",
              startingPurse: DEFAULT_PURSE,
              entryMode: body.settings?.entryMode === "cricket" ? "cricket" : "auction",
              directOvers: Math.max(1, Math.min(50, Math.round(Number(body.settings?.directOvers) || 5))),
              practiceMode: Boolean(body.settings?.practiceMode)
            };
            const safeTeams = Object.fromEntries(TEAMS.map((t) => [t, { budget: DEFAULT_PURSE, squad: [] }]));
            const safeOrder =
              Array.isArray(body.playerOrder) && body.playerOrder.length
                ? body.playerOrder
                : getPoolForMode(safeSettings.auctionMode);
            const room = { ...body, settings: safeSettings, teams: safeTeams, playerOrder: safeOrder, _v: 1 };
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
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), localRoomsPlugin()],
  server: {
    host: true,
    port: 5173
  }
});
