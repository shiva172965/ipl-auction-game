import { getPoolForMode, PLAYERS, TEAMS } from "./src/players.js";
import { getActiveInnings } from "./src/cricketEngine.js";
import { advanceTournament, createTournament, handleMatchAction } from "./src/tournament.js";

export const DEFAULT_BID_SEC = 5;
export const DEFAULT_PURSE = 150;
export const MAX_PLAYER_BID = 30;
export const MAX_SQUAD_SIZE = 25;
export const SETTLE_BANNER_MS = 2500;
export const TOURNAMENT_STEP_MS = 3000;
export const VALID_TIMERS = [5, 10, 15, 20, 25];
export const VALID_PURSES = [150];
export const VALID_MODES = ["IPL 2026 Mock Auction", "Legends Upgraded", "IPL Legends Auction", "Mega Auction"];

export function normalizeRoomCode(code) {
  return String(code || "").trim().toUpperCase();
}

function money(n) {
  return `₹${Number(n || 0).toFixed(2)} Cr`;
}

function getBidMs(room) {
  return (room.settings?.bidTimerSec || DEFAULT_BID_SEC) * 1000;
}

export function createRoomRecord(code, body = {}, now = Date.now()) {
  const cleanCode = normalizeRoomCode(code || body.code);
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
  return {
    ...body,
    code: cleanCode,
    settings: safeSettings,
    teams: safeTeams,
    playerOrder: safeOrder,
    createdAt: body.createdAt || now,
    _v: 1
  };
}

export function advanceToNextPlayerState(room, basePatch = {}, now = Date.now()) {
  const soldIds = basePatch.soldPlayerIds ?? room.soldPlayerIds ?? [];
  let idx = (room.auctionIndex ?? -1) + 1;
  while (idx < room.playerOrder.length && soldIds.includes(room.playerOrder[idx])) {
    idx++;
  }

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
        _tournNextAt: tourn.autoRun && tourn.stage !== "completed" && !tourn.liveMatch ? now + TOURNAMENT_STEP_MS : null,
        _ballCompleteAt: null,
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

export function finalizePlayerState(room, { expectedRoundId = null, forceSold = null, actorUid = null } = {}, now = Date.now()) {
  if (!room) return { status: 404, error: "Room code not found." };
  const a = room.currentAuction;
  if (!a || a.status !== "live") return { status: 400, error: "No live player." };
  if (expectedRoundId && a.roundId !== expectedRoundId) return { status: 200, room, unchanged: true };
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
      settledAt: now,
      paused: false
    },
    activity: [...(room.activity || []), resultEntry].slice(-40),
    _v: (room._v || 0) + 1
  };

  return { status: 200, room: updated, finalizedRoundId: a.roundId };
}

export function applyTournamentStepState(room, mode = "next", now = Date.now()) {
  if (!room || room.status !== "finished") return null;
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
  return {
    ...room,
    tournament: nextTourn,
    _tournNextAt: nextTourn.autoRun && nextTourn.stage !== "completed" && !nextTourn.liveMatch ? now + TOURNAMENT_STEP_MS : null,
    activity: logMsg ? [...(room.activity || []).slice(-39), logMsg] : room.activity,
    _v: (room._v || 0) + 1
  };
}

export function applyRoomActionRecord(room, action, now = Date.now()) {
  if (!room) return { status: 404, error: "Room code not found." };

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
    return {
      status: 200,
      room: {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "join", team: requested, text: `${memberName} joined with ${requested}`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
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
    return {
      status: 200,
      room: {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "team", team: action.team, text: `${memberName} selected ${action.team}`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "toggleReady") {
    const m = room.members?.[action.uid];
    if (!m) return { status: 400, error: "Member not found." };
    const nextReady = !m.ready;
    const members = { ...room.members, [action.uid]: { ...m, ready: nextReady } };
    return {
      status: 200,
      room: {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "info", team: m.team, text: `${m.name} is ${nextReady ? "Ready ✓" : "Not Ready"}`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "leave") {
    const m = room.members?.[action.uid];
    if (!m) return { status: 200, room, unchanged: true };
    const members = { ...room.members };
    delete members[action.uid];
    return {
      status: 200,
      room: {
        ...room,
        members,
        activity: [...(room.activity || []).slice(-39), { kind: "info", team: m.team, text: `${m.name} left the room`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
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
      return {
        status: 200,
        room: {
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
        }
      };
    }

    const timerChanged = next.bidTimerSec !== room.settings?.bidTimerSec;
    const mergedSettings = { ...room.settings, bidTimerSec: next.bidTimerSec };
    let nextAuction = room.currentAuction;
    let rescheduledRound = null;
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
        rescheduledRound = { roundId: nextAuction.roundId, bidEndsAt };
      }
    }
    return {
      status: 200,
      room: {
        ...room,
        settings: mergedSettings,
        currentAuction: nextAuction,
        activity: timerChanged
          ? [...(room.activity || []).slice(-39), { kind: "settings", text: `${room.hostName} changed bid timer to ${next.bidTimerSec}s`, at: now }]
          : room.activity,
        _v: (room._v || 0) + 1
      },
      rescheduledRound
    };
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
    return {
      status: 200,
      room: {
        ...room,
        chat: [...(room.chat || []).slice(-49), msg],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "nextPlayer") {
    if (room.hostId !== action.uid) return { status: 403, error: "Only host can start the auction." };
    if (room.currentAuction && room.currentAuction.status === "live") {
      return { status: 400, error: "Current player auction is still live." };
    }
    const { updated, nextRound } = advanceToNextPlayerState(room, {}, now);
    return { status: 200, room: updated, nextRound };
  }

  if (action.type === "advanceBanner") {
    const a = room.currentAuction;
    if (!a || (a.status !== "sold" && a.status !== "unsold")) return { status: 200, room, unchanged: true };
    if (action.roundId && a.roundId !== action.roundId) return { status: 200, room, unchanged: true };
    const { updated, nextRound } = advanceToNextPlayerState(room, {}, now);
    return { status: 200, room: updated, nextRound };
  }

  if (action.type === "expireRound") {
    const a = room.currentAuction;
    if (!a || a.status !== "live" || a.paused) return { status: 200, room, unchanged: true };
    if (action.roundId && a.roundId !== action.roundId) return { status: 200, room, unchanged: true };
    if (a.bidEndsAt && now < a.bidEndsAt - 100) return { status: 200, room, unchanged: true };
    return finalizePlayerState(room, { expectedRoundId: action.roundId || a.roundId }, now);
  }

  if (action.type === "togglePause") {
    if (room.hostId !== action.uid) return { status: 403, error: "Only host can pause the auction." };
    const a = room.currentAuction;
    if (!a || a.status !== "live") return { status: 400, error: "No live player auction." };
    if (!a.paused) {
      const remaining = Math.max(1000, (a.bidEndsAt || now) - now);
      return {
        status: 200,
        clearTimer: true,
        room: {
          ...room,
          currentAuction: { ...a, paused: true, pausedRemainingMs: remaining, bidEndsAt: null },
          activity: [...(room.activity || []).slice(-39), { kind: "info", text: "Auction paused by host", at: now }],
          _v: (room._v || 0) + 1
        }
      };
    }
    const resumeMs = Math.max(1000, a.pausedRemainingMs || getBidMs(room));
    const bidEndsAt = now + resumeMs;
    return {
      status: 200,
      rescheduledRound: { roundId: a.roundId, bidEndsAt },
      room: {
        ...room,
        currentAuction: { ...a, paused: false, pausedRemainingMs: null, bidEndsAt },
        activity: [...(room.activity || []).slice(-39), { kind: "start", text: "Auction resumed", at: now }],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "bid") {
    const a = room.currentAuction;
    if (!a || a.status !== "live") return { status: 400, error: "Bidding is closed." };
    if (a.paused) return { status: 400, error: "Auction is paused." };
    if (a.bidEndsAt && now >= a.bidEndsAt) {
      const fin = finalizePlayerState(room, { expectedRoundId: a.roundId }, now);
      return { status: 409, error: "Bidding time expired for this player.", room: fin.room, finalizedRoundId: fin.finalizedRoundId };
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
    return {
      status: 200,
      rescheduledRound: { roundId: a.roundId, bidEndsAt },
      room: {
        ...room,
        currentAuction: updatedAuction,
        activity: [...(room.activity || []).slice(-39), { kind: "bid", team: teamNow, text: `${teamNow} bid ${money(amount)} for ${p?.name || "player"}`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "closePlayer") {
    return finalizePlayerState(room, { forceSold: Boolean(action.sold), actorUid: action.uid }, now);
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
    let rescheduledRound = null;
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
      if (bidEndsAt) rescheduledRound = { roundId: nextAuction.roundId, bidEndsAt };
    }
    return {
      status: 200,
      rescheduledRound,
      room: {
        ...room,
        members,
        kickedUids,
        currentAuction: nextAuction,
        activity: [
          ...(room.activity || []).slice(-39),
          { kind: "info", team: target.team, text: `${target.name} (${target.team}) was kicked by host`, at: now }
        ],
        _v: (room._v || 0) + 1
      }
    };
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
    return {
      status: 200,
      room: {
        ...room,
        teams: { ...room.teams, [targetTeam]: { ...tObj, squad: nextSquad } },
        _v: (room._v || 0) + 1
      }
    };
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
    return {
      status: 200,
      room: {
        ...room,
        teams: {
          ...room.teams,
          [targetTeam]: { ...(room.teams?.[targetTeam] || { budget: DEFAULT_PURSE }), squad: pick.map((p) => ({ ...p, soldPrice: p.basePrice })) }
        },
        activity: [...(room.activity || []).slice(-39), { kind: "info", team: targetTeam, text: `${targetTeam} auto-filled 15-player match squad`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "endAuction") {
    if (room.hostId !== action.uid) return { status: 403, error: "Only host can end the auction." };
    const tourn = room.tournament || createTournament(room);
    return {
      status: 200,
      clearTimer: true,
      room: {
        ...room,
        status: "finished",
        currentAuction: null,
        tournament: tourn,
        _tournNextAt: tourn.autoRun && tourn.stage !== "completed" && !tourn.liveMatch ? now + TOURNAMENT_STEP_MS : null,
        _ballCompleteAt: null,
        activity: [...(room.activity || []).slice(-39), { kind: "info", text: `Auction ended — ${tourn.participatingTeams.length}-team knockout tournament started!`, at: now }],
        _v: (room._v || 0) + 1
      }
    };
  }

  if (action.type === "tournamentStep") {
    if (room.hostId !== action.uid) return { status: 403, error: "Only host can control the tournament." };
    if (room.status !== "finished") return { status: 400, error: "Finish the auction first." };
    const updated = applyTournamentStepState(room, action.mode || "next", now);
    return { status: 200, room: updated };
  }

  if (action.type === "matchAction") {
    if (room.status !== "finished") return { status: 400, error: "Finish the auction first." };
    try {
      const nextTourn = handleMatchAction(room, action);
      const lastM = nextTourn.lastMatch;
      const justFinished = nextTourn.liveMatch?.phase === "completed" && room.tournament?.liveMatch?.phase !== "completed";
      const logMsg = justFinished
        ? nextTourn.champion
          ? { kind: "soldCard", team: nextTourn.champion, buyerName: "CHAMPION", playerName: "Grand Final Trophy", amount: 0, text: `🏆 ${nextTourn.champion} won the Tournament! (${lastM?.margin || ""})`, at: now }
          : { kind: "info", team: lastM?.winner, text: `${lastM?.label}: ${lastM?.margin}`, at: now }
        : null;
      const activeInn = getActiveInnings(nextTourn.liveMatch);
      const pendingBall =
        activeInn?.turnPhase === "BALL_IN_PLAY" && activeInn.pendingPlay
          ? { seq: activeInn.pendingPlay.seq, delayMs: (activeInn.pendingPlay.durationMs || 1650) + 80 }
          : null;
      return {
        status: 200,
        pendingBall,
        clearTimer: true,
        room: {
          ...room,
          tournament: nextTourn,
          _ballCompleteAt: pendingBall ? now + pendingBall.delayMs + 250 : null,
          _tournNextAt: nextTourn.autoRun && nextTourn.stage !== "completed" && !nextTourn.liveMatch ? now + TOURNAMENT_STEP_MS : null,
          activity: logMsg ? [...(room.activity || []).slice(-39), logMsg] : room.activity,
          _v: (room._v || 0) + 1
        }
      };
    } catch (err) {
      const msg = err.message || "Match action failed.";
      return { status: /^(Only |Cannot auto-play)/i.test(msg) ? 403 : 400, error: msg };
    }
  }

  return { status: 400, error: "Unknown action." };
}

export function reconcileRoomTimers(room, now = Date.now()) {
  if (!room) return null;
  let cur = room;
  let changed = false;

  if (cur.status === "live" && cur.currentAuction) {
    const a = cur.currentAuction;
    if (a.status === "live" && !a.paused && a.bidEndsAt && now >= a.bidEndsAt) {
      const fin = finalizePlayerState(cur, { expectedRoundId: a.roundId }, a.bidEndsAt);
      if (fin.room && !fin.unchanged) {
        cur = fin.room;
        changed = true;
      }
    }
    const afterA = cur.currentAuction;
    if (afterA && (afterA.status === "sold" || afterA.status === "unsold")) {
      const settledAt = afterA.settledAt || cur.lastResult?.at;
      if (settledAt && now >= settledAt + SETTLE_BANNER_MS) {
        const adv = advanceToNextPlayerState(cur, {}, now);
        cur = adv.updated;
        changed = true;
      }
    }
  } else if (cur.status === "finished" && cur.tournament) {
    const activeInn = getActiveInnings(cur.tournament.liveMatch);
    if (activeInn?.turnPhase === "BALL_IN_PLAY" && activeInn.pendingPlay && cur._ballCompleteAt && now >= cur._ballCompleteAt) {
      try {
        const res = applyRoomActionRecord(cur, { type: "matchAction", subType: "completeBall", uid: cur.hostId, seq: activeInn.pendingPlay.seq }, now);
        if (res.status === 200 && res.room) {
          cur = res.room;
          changed = true;
        }
      } catch {}
    } else if (cur.tournament.autoRun && cur.tournament.stage !== "completed" && !cur.tournament.liveMatch && cur._tournNextAt && now >= cur._tournNextAt) {
      const stepped = applyTournamentStepState(cur, "next", now);
      if (stepped) {
        cur = stepped;
        changed = true;
      }
    }
  }

  return changed ? cur : null;
}
