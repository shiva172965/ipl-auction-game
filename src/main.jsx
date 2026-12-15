import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createRoomDoc,
  DEFAULT_PURSE,
  getServerInfo,
  getShareOrigin,
  getStoredAccount,
  isLocalMode,
  listActiveRooms,
  loginAccount,
  logoutAccount,
  MAX_PLAYER_BID,
  MAX_SQUAD_SIZE,
  normalizeRoomCode,
  performRoomAction,
  registerAccount,
  SETTLE_BANNER_MS,
  subscribeRoom,
  TOURNAMENT_STEP_MS
} from "./roomStore";
import { getPoolForMode, PLAYERS, TEAMS, TEAM_META } from "./players";
import TournamentView from "./TournamentView";
import {
  ArrowLeft,
  Award,
  Briefcase,
  Check,
  Clock,
  Copy,
  Gavel,
  Globe,
  List,
  Lock,
  MessageCircle,
  Pause,
  Play,
  Power,
  Radio,
  Search,
  Send,
  Settings,
  Share2,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  UserX,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Zap
} from "lucide-react";
import "./style.css";

const DEFAULT_TIMER_SEC = 5;
const TIMER_OPTIONS = [5, 10, 15, 20, 25];
const AUCTION_MODE_CARDS = [
  { id: "IPL 2026 Mock Auction", badge: "Official List", desc: `${PLAYERS.length} IPL players · ₹${DEFAULT_PURSE} Cr · Max ${MAX_SQUAD_SIZE}/team` },
  { id: "Legends Upgraded", badge: "STAR", desc: `${getPoolForMode("Legends Upgraded").length} marquee stars & legends · Base ₹1.50 Cr+` },
  { id: "IPL Legends Auction", badge: "CAPPED", desc: `${getPoolForMode("IPL Legends Auction").length} capped stars & legends · Base ₹1.00 Cr+` },
  { id: "Mega Auction", badge: "CLASSIC", desc: `All ${PLAYERS.length} players · ₹${DEFAULT_PURSE} Cr purse · Max ${MAX_SQUAD_SIZE} players` }
];

const money = (n) => `₹${Number(n || 0).toFixed(2)} Cr`;
const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const initials = (s) => s.split(" ").map((x) => x[0]).slice(0, 2).join("");
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const isOverseas = (country) => country && country.toLowerCase() !== "india";

function playTone(freq = 660, duration = 0.08, type = "triangle", gainVal = 0.08) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch { }
}

function playSoldFanfare() {
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    setTimeout(() => playTone(freq, 0.16, "triangle", 0.09), i * 85);
  });
}

function playUnsoldTone() {
  [440, 349.23, 293.66].forEach((freq, i) => {
    setTimeout(() => playTone(freq, 0.14, "sine", 0.07), i * 110);
  });
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { }
  }
  const el = document.createElement("textarea");
  el.value = text;
  el.setAttribute("readonly", "");
  el.style.position = "fixed";
  el.style.opacity = "0";
  document.body.appendChild(el);
  el.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(el);
  return ok;
}

function ConfettiBurst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${4 + ((i * 37) % 92)}%`,
        delay: `${(i % 6) * 0.06}s`,
        color: ["#facc15", "#22c55e", "#f97316", "#38bdf8", "#ec4899"][i % 5]
      })),
    []
  );
  return (
    <div className="confettiWrap" aria-hidden="true">
      {pieces.map((p) => (
        <i key={p.id} style={{ left: p.left, animationDelay: p.delay, background: p.color }} />
      ))}
    </div>
  );
}

function TeamBadgeGrid({ selectedTeam, members = {}, myUid = "", onSelect, compact = false }) {
  const owners = useMemo(() => {
    const map = {};
    for (const [id, m] of Object.entries(members)) {
      if (m?.team) map[m.team] = { uid: id, name: m.name };
    }
    return map;
  }, [members]);

  return (
    <div className={compact ? "homeTeamGrid" : "lobbyTeamGrid"}>
      {TEAMS.map((t) => {
        const meta = TEAM_META[t];
        const owner = owners[t];
        const isMine = selectedTeam === t;
        const takenByOther = owner && owner.uid !== myUid;
        return (
          <button
            type="button"
            key={t}
            className={`teamPickTile ${isMine ? "selected" : ""} ${takenByOther ? "taken" : ""}`}
            onClick={() => onSelect(t)}
            disabled={takenByOther}
            title={takenByOther ? `${t} (${owner.name})` : t}
          >
            <div className="teamCircleWrap">
              <span className="teamCircle" style={{ background: meta.bg, color: meta.fg }}>
                {meta.code}
              </span>
              {isMine && compact && (
                <span className="teamCheck">
                  <Check size={10} strokeWidth={3} />
                </span>
              )}
            </div>
            {!compact && <small className="teamOwnerName">{owner ? owner.name : meta.short}</small>}
          </button>
        );
      })}
    </div>
  );
}

function App() {
  const [account, setAccount] = useState(() => getStoredAccount());
  const [authMode, setAuthMode] = useState(null); // null | "login" | "register"
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [screen, setScreen] = useState("home");
  const [createStep, setCreateStep] = useState("entry");
  const [visibility, setVisibility] = useState("public");
  const [name, setName] = useState(() => getStoredAccount()?.name || "");
  const [roomCode, setRoomCode] = useState("");
  const [activeRoom, setActiveRoom] = useState("");
  const [team, setTeam] = useState("");
  const [room, setRoom] = useState(null);
  const [uid, setUid] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const [clockOffset, setClockOffset] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lobbyTab, setLobbyTab] = useState("chat");
  const [liveTab, setLiveTab] = useState("feed");
  const [soundOn, setSoundOn] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [showLiveRooms, setShowLiveRooms] = useState(false);
  const [liveRooms, setLiveRooms] = useState([]);
  const [showStartConfirm, setShowStartConfirm] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [statsTab, setStatsTab] = useState("up");
  const [connState, setConnState] = useState("connected");
  const [serverInfo, setServerInfo] = useState({ available: false, realtime: "local", cloud: false });
  const lastBeepSecRef = useRef(null);

  function saveRoomSession(codeStr, payload) {
    const clean = normalizeRoomCode(codeStr);
    if (!clean) return;
    const raw = JSON.stringify(payload);
    try { sessionStorage.setItem(`ipl_session_${clean}`, raw); } catch {}
    try { localStorage.setItem(`ipl_session_${clean}`, raw); } catch {}
  }

  function loadRoomSession(codeStr) {
    const clean = normalizeRoomCode(codeStr);
    if (!clean) return null;
    try {
      const s = sessionStorage.getItem(`ipl_session_${clean}`);
      if (s) return JSON.parse(s);
    } catch {}
    try {
      const l = localStorage.getItem(`ipl_session_${clean}`);
      if (l) return JSON.parse(l);
    } catch {}
    return null;
  }

  function clearRoomSession(codeStr) {
    const clean = normalizeRoomCode(codeStr);
    if (!clean) return;
    try { sessionStorage.removeItem(`ipl_session_${clean}`); } catch {}
    try { localStorage.removeItem(`ipl_session_${clean}`); } catch {}
  }

  const isHost = !!room && room.hostId === uid;
  const myTeam = room?.members?.[uid]?.team;
  const teams = room?.teams || {};
  const current = room?.currentAuction;
  const startingPurse = room?.settings?.startingPurse ?? DEFAULT_PURSE;
  const myBalance = teams[myTeam]?.budget ?? startingPurse;
  const player = PLAYERS.find((p) => p.id === current?.playerId);
  const roster = useMemo(() => Object.values(teams).flatMap((t) => t.squad || []), [teams]);
  const feedItems = useMemo(() => {
    const act = (room?.activity || []).map((a, i) => ({ ...a, id: `a-${i}-${a.at}`, source: "act" }));
    const chats = (room?.chat || []).map((c) => ({ ...c, kind: "chat", source: "chat" }));
    return [...act, ...chats].sort((a, b) => (a.at || 0) - (b.at || 0));
  }, [room?.activity, room?.chat]);

  useEffect(() => {
    getServerInfo().then(setServerInfo);
    const pathMatch = location.pathname.match(/\/room\/([^\s/?#]+)/i);
    const queryCode = new URLSearchParams(location.search).get("room");
    const c = normalizeRoomCode(pathMatch?.[1] || queryCode);
    if (c) {
      setRoomCode(c);
      const saved = loadRoomSession(c);
      if (saved?.uid) {
        setUid(saved.uid);
        if (saved.name) setName(saved.name);
        setActiveRoom(c);
        return;
      }
      setScreen("join");
    }
  }, []);

  useEffect(() => {
    listActiveRooms().then(setLiveRooms);
    const id = setInterval(() => listActiveRooms().then(setLiveRooms), 5000);
    return () => clearInterval(id);
  }, [screen]);

  useEffect(() => {
    if (room && uid && !room.members?.[uid]) {
      const wasKicked = (room.kickedUids || []).includes(uid);
      clearRoomSession(room.code || activeRoom);
      setActiveRoom("");
      setRoom(null);
      setUid("");
      setShowStartConfirm(false);
      setShowEndConfirm(false);
      setShowStatsModal(false);
      setScreen("home");
      window.history.replaceState(null, "", "/");
      if (wasKicked) setMessage("You were removed from the room by the host.");
    }
  }, [room, uid, activeRoom]);

  useEffect(() => {
    if (!activeRoom) return;
    return subscribeRoom(
      activeRoom,
      (data, serverTime) => {
        if (typeof serverTime === "number") setClockOffset(serverTime - Date.now());
        if (data) {
          setRoom(data);
          setScreen("room");
        } else {
          clearRoomSession(activeRoom);
          setRoom(null);
          setActiveRoom("");
          setUid("");
          setScreen("join");
          setMessage("Room not found.");
        }
      },
      (e) => setMessage(e.message),
      (state) => setConnState(state)
    );
  }, [activeRoom]);

  useEffect(() => {
    if (!activeRoom) return;
    getShareOrigin().then((origin) => {
      setShareUrl(`${origin}/room/${activeRoom}`);
    });
  }, [activeRoom]);

  useEffect(() => {
    if (!current || current.status !== "live" || current.paused || !current.bidEndsAt) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 50);
    return () => clearInterval(id);
  }, [current?.status, current?.paused, current?.bidEndsAt]);

  // Countdown tick beep every second
  const liveTimeLeftMs =
    current?.status === "live"
      ? current.paused
        ? (current.pausedRemainingMs ?? 0)
        : current.bidEndsAt
          ? Math.max(0, current.bidEndsAt - (nowMs + clockOffset))
          : 0
      : 0;
  const liveSec = Math.ceil(liveTimeLeftMs / 1000);

  useEffect(() => {
    if (!soundOn || current?.status !== "live" || current?.paused) {
      lastBeepSecRef.current = null;
      return;
    }
    if (liveSec > 0 && liveSec !== lastBeepSecRef.current) {
      lastBeepSecRef.current = liveSec;
      playTone(liveSec <= 2 ? 980 : 780, 0.06, "sine", 0.05);
    }
  }, [soundOn, current?.status, current?.paused, liveSec]);

  useEffect(() => {
    if (!soundOn) return;
    if (current?.status === "sold") playSoldFanfare();
    else if (current?.status === "unsold") playUnsoldTone();
  }, [soundOn, current?.status, current?.roundId]);

  useEffect(() => {
    if (soundOn && room?.tournament?.champion) playSoldFanfare();
  }, [soundOn, room?.tournament?.champion]);

  // Client fallback timers for Firebase / localStorage-only mode
  useEffect(() => {
    if (!isHost || !activeRoom || !current) return;
    let cancelled = false;
    let timer = null;
    getServerInfo().then((info) => {
      if (cancelled || (info.available && info.realtime === "sse")) return;
      if (current.status === "live" && !current.paused && current.bidEndsAt) {
        const delay = Math.max(0, current.bidEndsAt - (Date.now() + clockOffset)) + 50;
        timer = setTimeout(() => {
          performRoomAction(activeRoom, { type: "expireRound", roundId: current.roundId }).catch(() => { });
        }, delay);
      } else if (current.status === "sold" || current.status === "unsold") {
        timer = setTimeout(() => {
          performRoomAction(activeRoom, { type: "advanceBanner", roundId: current.roundId }).catch(() => { });
        }, SETTLE_BANNER_MS);
      }
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isHost, activeRoom, current?.roundId, current?.bidEndsAt, current?.status, current?.paused, clockOffset]);

  useEffect(() => {
    const tourn = room?.tournament;
    if (!isHost || !activeRoom || room?.status !== "finished" || !tourn?.autoRun || tourn.stage === "completed") return;
    let cancelled = false;
    let timer = null;
    getServerInfo().then((info) => {
      if (cancelled || (info.available && info.realtime === "sse")) return;
      timer = setTimeout(() => {
        performRoomAction(activeRoom, { type: "tournamentStep", uid, mode: "next" }).catch(() => {});
      }, TOURNAMENT_STEP_MS);
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isHost, activeRoom, uid, room?.status, room?.tournament?.autoRun, room?.tournament?.stage, room?.tournament?.lastMatch?.id]);

  async function createRoomWithMode(auctionMode, entryMode = "auction") {
    if (!name.trim()) {
      setMessage("Enter your name first.");
      setCreateStep("entry");
      return;
    }
    if (!team || !TEAMS.includes(team)) {
      setMessage("Select an IPL team first.");
      setCreateStep("entry");
      return;
    }
    setMessage("");
    setBusy(true);
    try {
      const c = code();
      const id = account?.uid || makeId();
      const settings = {
        bidTimerSec: DEFAULT_TIMER_SEC,
        auctionMode,
        startingPurse: DEFAULT_PURSE,
        entryMode,
        directOvers: 5,
        practiceMode: false
      };
      const teamData = Object.fromEntries(TEAMS.map((t) => [t, { budget: settings.startingPurse, squad: [] }]));
      const members = { [id]: { name: name.trim(), team, ready: true, joinedAt: Date.now() } };
      await createRoomDoc(c, {
        code: c,
        hostId: id,
        hostName: name.trim(),
        visibility,
        status: "lobby",
        settings,
        members,
        teams: teamData,
        playerOrder: getPoolForMode(auctionMode),
        soldPlayerIds: [],
        unsoldPlayerIds: [],
        currentAuction: null,
        lastResult: null,
        chat: [],
        auctionIndex: -1,
        activity: [
          { kind: "join", team, text: `${name.trim()} created ${entryMode === "cricket" ? "Play Cricket" : "Auction"} room`, at: Date.now() },
          { kind: "team", team, text: `${name.trim()} selected ${team}`, at: Date.now() + 1 }
        ]
      });
      saveRoomSession(c, { uid: id, name: name.trim() });
      setUid(id);
      setRoomCode(c);
      setActiveRoom(c);
      setCreateStep("entry");
      window.history.replaceState(null, "", `/room/${c}`);
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom(overrideCode) {
    const targetCode = normalizeRoomCode(overrideCode || roomCode);
    if (!name.trim() || !targetCode) {
      setMessage("Enter your name and room code.");
      return;
    }
    if (!team || !TEAMS.includes(team)) {
      setMessage("Select an IPL team first before joining.");
      return;
    }
    setMessage("");
    setBusy(true);
    try {
      const id = account?.uid || makeId();
      await performRoomAction(targetCode, { type: "join", uid: id, name: name.trim(), team });
      saveRoomSession(targetCode, { uid: id, name: name.trim() });
      setUid(id);
      setRoomCode(targetCode);
      setActiveRoom(targetCode);
      window.history.replaceState(null, "", `/room/${targetCode}`);
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  function leaveRoom() {
    if (activeRoom && uid) {
      performRoomAction(activeRoom, { type: "leave", uid }).catch(() => {});
    }
    if (activeRoom) clearRoomSession(activeRoom);
    setActiveRoom("");
    setRoom(null);
    setUid("");
    setMessage("");
    setShowStartConfirm(false);
    setShowEndConfirm(false);
    setShowStatsModal(false);
    setScreen("home");
    window.history.replaceState(null, "", "/");
  }

  async function toggleReady() {
    if (!room || !uid) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "toggleReady", uid });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthErr("");
    try {
      const user =
        authMode === "register"
          ? await registerAccount({ name: authName, email: authEmail, password: authPassword })
          : await loginAccount({ email: authEmail, password: authPassword });
      setAccount(user);
      if (user?.name) setName(user.name);
      setAuthMode(null);
      setAuthPassword("");
    } catch (err) {
      setAuthErr(err.message || "Authentication failed.");
    }
  }

  async function chooseTeam(next) {
    if (!room || !uid) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "chooseTeam", uid, team: next });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function updateSettings(patch) {
    if (!isHost) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "updateSettings", uid, settings: patch });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function sendChat(e) {
    e?.preventDefault();
    if (!chatInput.trim() || !uid) return;
    const text = chatInput.trim();
    setChatInput("");
    try {
      await performRoomAction(activeRoom, { type: "chat", uid, text });
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function nextPlayer() {
    if (!isHost) return;
    setShowStartConfirm(false);
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "nextPlayer", uid });
    } catch (e) {
      setMessage(e.message);
    }
  }

  function handleLobbyStartClick() {
    if (!isHost) return;
    const count = Object.keys(room?.members || {}).length;
    if (count < 10) setShowStartConfirm(true);
    else nextPlayer();
  }

  async function closePlayer(sold) {
    if (!isHost) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "closePlayer", uid, sold });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function togglePause() {
    if (!isHost) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "togglePause", uid });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function kickMember(targetUid) {
    if (!isHost) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "kick", uid, targetUid });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function endAuction() {
    if (!isHost) return;
    setShowEndConfirm(false);
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "endAuction", uid });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function runTournamentStep(mode = "next") {
    if (!isHost) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "tournamentStep", uid, mode });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function runMatchAction(subType, payload = {}) {
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "matchAction", uid, subType, ...payload });
    } catch (e) {
      setMessage(e.message);
    }
  }

  async function getInviteText() {
    const origin = await getShareOrigin();
    const codeVal = activeRoom || roomCode;
    const url = `${origin}/room/${codeVal}`;
    setShareUrl(url);
    return {
      url,
      text: `🏏 Join my IPL Auction Game!\n\nRoom Code: ${codeVal}\n\nClick to join: ${url}`
    };
  }

  async function copyInvite() {
    const { url } = await getInviteText();
    const copied = await copyText(url);
    setMessage(copied ? `Link copied! ${url}` : `Room link: ${url}`);
  }

  async function shareWhatsApp() {
    const { text } = await getInviteText();
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function nativeShare() {
    const { url, text } = await getInviteText();
    if (navigator.share) {
      try {
        await navigator.share({ title: `IPL Auction Room ${activeRoom}`, text, url });
        return;
      } catch { }
    }
    const copied = await copyText(text);
    setMessage(copied ? `Invite message copied! ${url}` : `Share link: ${url}`);
  }

  const available = useMemo(() => {
    const order = room?.playerOrder || PLAYERS.map((p) => p.id);
    const soldSet = new Set(room?.soldPlayerIds || []);
    const unsoldSet = new Set(room?.unsoldPlayerIds || []);
    return order
      .filter((id) => !soldSet.has(id) && !unsoldSet.has(id))
      .map((id) => PLAYERS.find((p) => p.id === id))
      .filter(Boolean);
  }, [room?.playerOrder, room?.soldPlayerIds, room?.unsoldPlayerIds]);

  const soldList = useMemo(() => {
    const all = [];
    for (const t of TEAMS) {
      for (const p of teams[t]?.squad || []) {
        all.push({ ...p, team: t });
      }
    }
    return all;
  }, [teams]);

  const unsoldList = useMemo(
    () => (room?.unsoldPlayerIds || []).map((id) => PLAYERS.find((p) => p.id === id)).filter(Boolean),
    [room?.unsoldPlayerIds]
  );

  const remaining = available.length;
  const countdownPct = current?.countdownMs ? Math.max(0, Math.min(100, (liveTimeLeftMs / current.countdownMs) * 100)) : 0;
  const urgent = !current?.paused && current?.status === "live" && liveTimeLeftMs <= 2000;
  const minBid = current ? (current.highestTeam ? +(current.currentBid + 0.25).toFixed(2) : current.basePrice) : 0;

  if (screen === "home" || screen === "join" || !room) {
    const myMeta = TEAM_META[team] || { code: "IPL", short: "No team chosen yet", bg: "#334155", fg: "#fff" };
    return (
      <div className="app mobileShell">
        <div className="homeCenter">
          <div className="cricketOrb">🏏</div>
          <div className="readyPill">
            <Gavel size={12} /> IPL 2026 Auction Ready
          </div>
          <h1 className="homeTitle">
            Play IPL Auction
            <span>with Friends</span>
          </h1>

          <div className="accountBar">
            {account ? (
              <div className="accountSignedIn">
                <span>
                  Signed in as <b>{account.name}</b> ({account.email})
                </span>
                <button
                  type="button"
                  className="miniJoinBtn"
                  onClick={() => {
                    logoutAccount();
                    setAccount(null);
                  }}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="accountBtns">
                <button
                  type="button"
                  className="tournSecBtn"
                  onClick={() => {
                    setAuthErr("");
                    setAuthMode("login");
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="tournSecBtn"
                  onClick={() => {
                    setAuthErr("");
                    setAuthMode("register");
                  }}
                >
                  Register Account
                </button>
              </div>
            )}
          </div>

          {authMode && (
            <div className="modalBackdrop" onClick={() => setAuthMode(null)}>
              <div className="modalCard" onClick={(e) => e.stopPropagation()}>
                <div className="modalHead">
                  <b>{authMode === "register" ? "Create Account" : "Sign In"}</b>
                  <button type="button" className="iconBtn sm" onClick={() => setAuthMode(null)}>
                    <X size={16} />
                  </button>
                </div>
                <form className="authForm" onSubmit={handleAuthSubmit}>
                  {authMode === "register" && (
                    <input
                      className="darkInput"
                      placeholder="Full Name"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      required
                    />
                  )}
                  <input
                    className="darkInput"
                    type="email"
                    placeholder="Email Address"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    required
                  />
                  <input
                    className="darkInput"
                    type="password"
                    placeholder="Password (4+ chars)"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    required
                  />
                  {authErr && <div className="message">{authErr}</div>}
                  <button type="submit" className="orangeCta">
                    {authMode === "register" ? "Register & Continue" : "Sign In"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {screen === "home" && createStep === "mode" ? (
            <div className="homeCard modeCard">
              <div className="modeTopRow">
                <button type="button" className="backLinkBtn" onClick={() => setCreateStep("entry")}>
                  <ArrowLeft size={14} /> Back
                </button>
                <span className="selectedTeamPill">
                  <i style={{ background: myMeta.bg, color: myMeta.fg }}>{myMeta.code}</i> {name.trim()}
                </span>
              </div>

              <div className="homeBody">
                <div className="visGrid">
                  <button
                    type="button"
                    className={`visCard ${visibility === "public" ? "active" : ""}`}
                    onClick={() => setVisibility("public")}
                  >
                    <b>
                      <Globe size={14} /> Public
                    </b>
                    <small>Anyone can find &amp; join</small>
                  </button>
                  <button
                    type="button"
                    className={`visCard ${visibility === "private" ? "active" : ""}`}
                    onClick={() => setVisibility("private")}
                  >
                    <b>
                      <Lock size={14} /> Private
                    </b>
                    <small>Only people you invite</small>
                  </button>
                </div>

                <label className="fieldLabel">Auction Mode</label>
                <div className="modeList">
                  {AUCTION_MODE_CARDS.map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      className="modeOptionCard"
                      disabled={busy}
                      onClick={() => createRoomWithMode(m.id)}
                    >
                      <div className="modeIconBox">
                        <Trophy size={16} />
                      </div>
                      <div className="modeInfo">
                        <b>
                          {m.id} <span className="modePill">{m.badge}</span>
                        </b>
                        <small>{m.desc}</small>
                      </div>
                    </button>
                  ))}
                </div>
                {message && <div className="message">{message}</div>}
              </div>
            </div>
          ) : (
            <div className="homeCard">
              <div className="homeTabs">
                <button
                  className={screen === "home" ? "active" : ""}
                  onClick={() => {
                    setMessage("");
                    setCreateStep("entry");
                    setScreen("home");
                  }}
                >
                  <Zap size={14} /> New Game
                </button>
                <button
                  className={screen === "join" ? "active" : ""}
                  onClick={() => {
                    setMessage("");
                    setScreen("join");
                  }}
                >
                  <Users size={14} /> Join Room
                </button>
              </div>

              <div className="homeBody">
                <label className="fieldLabel">Your Name</label>
                <input
                  className="darkInput"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                />

                {screen === "join" && (
                  <>
                    <label className="fieldLabel">Room Code</label>
                    <input
                      className="darkInput"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="e.g. 4XK9A6"
                      maxLength={8}
                    />
                  </>
                )}

                <label className="fieldLabel">
                  Choose Your Team{" "}
                  <span style={{ color: team ? "#4ade80" : "#fbbf24", fontWeight: 700 }}>
                    ({team ? TEAM_META[team]?.short : "Required — Pick Any IPL Team"})
                  </span>
                </label>
                <TeamBadgeGrid selectedTeam={team} onSelect={setTeam} compact />

                {team && (
                  <div className="teamPreviewStrip">
                    <span className="selectedTeamPill">
                      <i style={{ background: myMeta.bg, color: myMeta.fg }}>{myMeta.code}</i> {team}
                    </span>
                    <small style={{ color: "#94a3b8", fontSize: 11 }}>
                      ₹{DEFAULT_PURSE} Cr Purse · Build Squad in Auction
                    </small>
                  </div>
                )}

                {screen === "home" ? (
                  <button
                    type="button"
                    className="orangeCta"
                    onClick={() => {
                      if (!name.trim()) {
                        setMessage("Enter your name first.");
                        return;
                      }
                      if (!team || !TEAMS.includes(team)) {
                        setMessage("Select an IPL team first.");
                        return;
                      }
                      setMessage("");
                      setCreateStep("mode");
                    }}
                    disabled={busy}
                  >
                    <Zap size={16} /> {busy ? "Please Wait…" : "Create Auction Room"}
                  </button>
                ) : (
                  <button className="orangeCta" onClick={() => joinRoom()} disabled={busy}>
                    <Zap size={16} /> {busy ? "Joining…" : "Join Room"}
                  </button>
                )}

                <button type="button" className="browseBtn" onClick={() => setShowLiveRooms((v) => !v)}>
                  <span className="browseLeft">
                    <Globe size={15} /> Browse Live Auction Rooms
                  </span>
                  <span className="roomCountPill">● {liveRooms.length}</span>
                </button>

                {showLiveRooms && (
                  <div className="liveRoomsList">
                    {liveRooms.length === 0 ? (
                      <div className="emptyNote">No public rooms yet. Create one above!</div>
                    ) : (
                      liveRooms.map((r) => (
                        <div className="liveRoomRow" key={r.code}>
                          <div>
                            <b>Room {r.code}</b>
                            <small>
                              Host: {r.hostName} · {r.memberCount}/10 · {r.settings?.bidTimerSec || 5}s
                            </small>
                          </div>
                          <button
                            type="button"
                            className="miniJoinBtn"
                            onClick={() => {
                              setRoomCode(r.code);
                              setScreen("join");
                              if (name.trim()) joinRoom(r.code);
                            }}
                          >
                            Join
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {message && <div className="message">{message}</div>}
              </div>
            </div>
          )}

          <div className="homeFoot">
            {!isLocalMode
              ? "FIREBASE MULTIPLAYER"
              : serverInfo.available && serverInfo.cloud
                ? "VERCEL CLOUD MULTIPLAYER"
                : serverInfo.available
                  ? "LOCAL WI-FI REAL-TIME SERVER"
                  : "LOCAL DEVICE ONLY — ADD FIREBASE KEYS FOR ONLINE MULTIPLAYER"}
          </div>
        </div>
      </div>
    );
  }

  if (room.status === "lobby") {
    const myMeta = TEAM_META[myTeam] || { code: "?", short: "Select Team", bg: "#334155", fg: "#fff" };
    const memberCount = Object.keys(room.members || {}).length;
    const settings = room.settings || {
      bidTimerSec: DEFAULT_TIMER_SEC,
      auctionMode: "Mega Auction",
      startingPurse: DEFAULT_PURSE
    };

    return (
      <div className="app lobbyShell">
        <header className="lobbyTopBar">
          <button type="button" className="iconBtn" onClick={leaveRoom} title="Back">
            <ArrowLeft size={18} />
          </button>
          <div className="roomBadgeTitle">
            Room: <b>{room.code}</b>
          </div>
          <div className="lobbyTopRight">
            <button
              type="button"
              className={`readyToggleBtn ${room.members?.[uid]?.ready ? "on" : ""}`}
              onClick={toggleReady}
            >
              {room.members?.[uid]?.ready ? "✓ Ready" : "Ready?"}
            </button>
            {isHost ? (
              <button type="button" className="startOrangeBtn" onClick={handleLobbyStartClick}>
                <Play size={14} fill="currentColor" /> Start Auction
              </button>
            ) : (
              <span className="waitBadge">Waiting</span>
            )}
            <Wifi size={16} className="wifiOk" />
          </div>
        </header>

        <div className="lobbyCards">
          <div className="auctionLockNote">
            🔒 Complete the IPL Auction &amp; confirm completion to unlock <b>Play Cricket</b> gameplay.
          </div>
          <section className="lobbyCard">
            <div className="lobbyCardHead">
              <span>
                <Share2 size={14} /> Invite Friends
              </span>
            </div>
            <div className="inviteRow">
              <input
                className="inviteLinkInput"
                readOnly
                value={shareUrl || `${location.origin}/room/${room.code}`}
                onClick={(e) => e.target.select()}
              />
              <button type="button" className="squareIconBtn" onClick={copyInvite} title="Copy Invite">
                <Copy size={15} />
              </button>
              <button type="button" className="waIconBtn" onClick={shareWhatsApp} title="Share on WhatsApp">
                <MessageCircle size={15} />
              </button>
              <button type="button" className="shareAmberBtn" onClick={nativeShare}>
                <Share2 size={13} /> Share
              </button>
            </div>
          </section>

          <section className="lobbyCard">
            <div className="lobbyCardHead">
              <span>
                <Users size={14} /> Select Your Team
              </span>
              <span className="selectedTeamPill">
                <i style={{ background: myMeta.bg, color: myMeta.fg }}>{myMeta.code}</i> {myMeta.short}
              </span>
            </div>
            <TeamBadgeGrid selectedTeam={myTeam} members={room.members} myUid={uid} onSelect={chooseTeam} />
          </section>

          <section className="lobbyCard tabsCard">
            <div className="lobbySubTabs">
              <button
                type="button"
                className={lobbyTab === "managers" ? "active" : ""}
                onClick={() => setLobbyTab("managers")}
              >
                <Users size={14} /> <span className="countBadge">{memberCount}/10</span>
              </button>
              <button
                type="button"
                className={lobbyTab === "chat" ? "active" : ""}
                onClick={() => setLobbyTab("chat")}
              >
                <MessageCircle size={14} /> Chat
              </button>
              <button
                type="button"
                className={lobbyTab === "settings" ? "active purple" : ""}
                onClick={() => setLobbyTab("settings")}
              >
                <Settings size={14} /> Settings
              </button>
            </div>

            {lobbyTab === "managers" && (
              <div className="managersTabList">
                {Object.entries(room.members || {}).map(([id, m]) => {
                  const meta = TEAM_META[m.team] || TEAM_META[TEAMS[0]];
                  return (
                    <div className="managerRow" key={id}>
                      <span className="miniTeamBadge" style={{ background: meta.bg, color: meta.fg }}>
                        {meta.code}
                      </span>
                      <div className="managerRowInfo">
                        <b>
                          {m.name} {id === room.hostId && <em>HOST</em>}{" "}
                          <span className={`readyDotBadge ${m.ready ? "ok" : ""}`}>
                            {m.ready ? "READY ✓" : "CONNECTED"}
                          </span>
                        </b>
                        <small>{m.team}</small>
                      </div>
                      {isHost && id !== room.hostId && (
                        <button
                          type="button"
                          className="kickBtn"
                          onClick={() => kickMember(id)}
                          title={`Kick ${m.name}`}
                        >
                          <UserX size={13} /> Kick
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {lobbyTab === "chat" && (
              <div className="chatBox">
                <div className="chatMessages">
                  {(room.chat || []).length === 0 ? (
                    (room.activity || []).map((a, i) => (
                      <div className="feedItem" key={i}>
                        <Users size={13} className="feedIcon join" />
                        <span>{a.text}</span>
                      </div>
                    ))
                  ) : (
                    (room.chat || []).map((m) => (
                      <div className="chatLine" key={m.id}>
                        <b>{m.name}</b>
                        <small>({TEAM_META[m.team]?.code || m.team})</small>: {m.text}
                      </div>
                    ))
                  )}
                </div>
                <form className="chatForm" onSubmit={sendChat}>
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Say something..."
                    maxLength={200}
                  />
                  <button type="submit">
                    <Send size={14} />
                  </button>
                </form>
              </div>
            )}

            {lobbyTab === "settings" && (
              <div className="settingsBody">
                <div className="settingBlock">
                  <div className="settingHead">
                    <span>
                      <Clock size={14} /> Bid Timer
                    </span>
                    <b className="purpleText">{settings.bidTimerSec}s</b>
                  </div>
                  <small className="settingHint">Time allowed for each bid round</small>
                  <div className="timerPills">
                    {TIMER_OPTIONS.map((sec) => (
                      <button
                        type="button"
                        key={sec}
                        className={settings.bidTimerSec === sec ? "active" : ""}
                        disabled={!isHost}
                        onClick={() => updateSettings({ bidTimerSec: sec })}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settingRow">
                  <span>Auction Mode</span>
                  <span className="modeTagAmber">{settings.auctionMode}</span>
                </div>

                <div className="settingRow">
                  <span>Max Bid / Player</span>
                  <b className="amberText">₹{MAX_PLAYER_BID} Cr</b>
                </div>

                <div className="settingRow">
                  <span>Starting Purse</span>
                  <b className="greenText">₹{DEFAULT_PURSE} Cr</b>
                </div>

                <div className="settingRow">
                  <span>Max Squad Size</span>
                  <b>{MAX_SQUAD_SIZE} Players / Team</b>
                </div>
                {!isHost && <div className="emptyNote">Only the host can change room settings.</div>}
              </div>
            )}
          </section>

          {message && <div className="message">{message}</div>}
        </div>

        {showStartConfirm && (
          <div className="modalOverlay" onClick={() => setShowStartConfirm(false)}>
            <div className="modalCard confirmModal" onClick={(e) => e.stopPropagation()}>
              <div className="confirmIcon">
                <Users size={22} />
              </div>
              <h3>Only {memberCount} of 10 teams joined</h3>
              <p>
                {10 - memberCount} teams have no players assigned. These teams won&apos;t participate in the bidding.
                <br />
                <span>Others can still join and claim empty teams mid-auction.</span>
              </p>
              <button type="button" className="orangeCta" onClick={nextPlayer}>
                Start Anyway
              </button>
              <button type="button" className="waitModalBtn" onClick={() => setShowStartConfirm(false)}>
                Wait for Others
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const memberCount = Object.keys(room.members || {}).length;
  const mySquad = teams[myTeam]?.squad || [];
  const leadMeta = current?.highestTeam ? TEAM_META[current.highestTeam] : null;
  const settings = room.settings || {
    bidTimerSec: DEFAULT_TIMER_SEC,
    auctionMode: "Mega Auction",
    startingPurse: DEFAULT_PURSE
  };

  async function quickBid() {
    if (!myTeam || !current || !player) return;
    setMessage("");
    try {
      await performRoomAction(activeRoom, { type: "bid", uid, amount: minBid });
    } catch (e) {
      setMessage(e.message);
    }
  }

  const topBuys = soldList.slice().sort((a, b) => b.soldPrice - a.soldPrice).slice(0, 10);

  return (
    <div className="app lobbyShell">
      <header className="liveTopBar">
        <div className="liveBarLeft">
          <span className="liveRoomCode">{room.code}</span>
          <span className="liveOnlinePill">
            <i /> {memberCount}/10
          </span>
          {connState === "reconnecting" && <span className="reconnPill">Reconnecting…</span>}
        </div>
        <div className="liveBarActions">
          <button type="button" className="waIconBtn sm" onClick={shareWhatsApp} title="Share on WhatsApp">
            <MessageCircle size={14} />
          </button>
          <button type="button" className="squareIconBtn sm" onClick={nativeShare} title="Share Invite">
            <Share2 size={14} />
          </button>
          {isHost && room.status !== "finished" && (
            <>
              {current?.status === "live" && (
                <>
                  <button
                    type="button"
                    className="pauseIconBtn sm"
                    onClick={togglePause}
                    title={current.paused ? "Resume Auction" : "Pause Auction"}
                  >
                    {current.paused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                  <button
                    type="button"
                    className="skipIconBtn sm"
                    onClick={() => closePlayer(false)}
                    title="Mark Unsold & Next"
                  >
                    <SkipForward size={14} />
                  </button>
                </>
              )}
              <button
                type="button"
                className="endIconBtn sm"
                onClick={() => setShowEndConfirm(true)}
                title="End Auction"
              >
                <Power size={14} />
              </button>
            </>
          )}
          <button
            type="button"
            className={`soundIconBtn sm ${soundOn ? "on" : ""}`}
            onClick={() => setSoundOn((v) => !v)}
            title={soundOn ? "Mute sound" : "Unmute sound"}
          >
            {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </header>

      {room.status === "finished" ? (
        <TournamentView
          room={room}
          isHost={isHost}
          myTeam={myTeam}
          onStep={runTournamentStep}
          onMatchAction={runMatchAction}
          onShowSquads={() => {
            setStatsTab("top");
            setShowStatsModal(true);
          }}
          onLeave={leaveRoom}
        />
      ) : current?.status === "sold" && room.lastResult ? (
        <section className="soldCelebrationCard">
          <ConfettiBurst />
          <div className="soldBigTitle">SOLD!</div>
          <div className="soldBigAmount">{room.lastResult.amount.toFixed(2)} Cr</div>
          <div className="soldTeamLine">
            <span
              className="miniTeamBadge"
              style={{
                background: TEAM_META[room.lastResult.team]?.bg,
                color: TEAM_META[room.lastResult.team]?.fg
              }}
            >
              {TEAM_META[room.lastResult.team]?.code}
            </span>
            <b>{TEAM_META[room.lastResult.team]?.short || room.lastResult.team}</b>
          </div>
        </section>
      ) : current?.status === "unsold" && room.lastResult ? (
        <section className="unsoldCelebrationCard">
          <div className="unsoldBigTitle">UNSOLD</div>
          <div className="unsoldSub">No bids received</div>
        </section>
      ) : player && current?.status === "live" ? (
        <section className="liveBidCard">
          <div className="livePlayerRow">
            <div className="livePlayerInfo">
              <div className="playerTagsRow">
                <span className="roleBadge">{player.role}</span>
                <span className="countryTag">🏏 {player.country.slice(0, 3).toUpperCase()}</span>
              </div>
              <h2 className="livePlayerName">{player.name}</h2>
              <small className="playerStyleSub">
                {player.batStyle || "Right-hand bat"} · {player.bowlStyle || "Right-arm medium"}
              </small>
            </div>

            <div className="liveBidRight">
              <div className="bidAmountCol">
                <small>{current.highestTeam ? "BID" : "BASE"}</small>
                <b className={current.highestTeam ? "greenAmt" : "whiteAmt"}>
                  {(current.highestTeam ? current.currentBid : current.basePrice).toFixed(2)} Cr
                </b>
              </div>
              {leadMeta && (
                <span className="leadTeamCircle" style={{ background: leadMeta.bg, color: leadMeta.fg }}>
                  {leadMeta.code}
                </span>
              )}
              <div className={`timerBox ${urgent ? "urgent" : ""} ${current.paused ? "paused" : ""}`}>
                <b>{current.paused ? "II" : liveSec}</b>
                <small>{current.paused ? "PAUSE" : "SEC"}</small>
                <span className="timerBoxBar" style={{ width: `${countdownPct}%` }} />
              </div>
            </div>
          </div>

          <div className="liveActionRow">
            <div className="purseInline">
              Purse: <b>{myBalance.toFixed(2)} Cr</b>
              <small>
                Squad: {mySquad.length}/{MAX_SQUAD_SIZE}
              </small>
            </div>
            {(() => {
              const squadFull = mySquad.length >= MAX_SQUAD_SIZE;
              const purseEmpty = myBalance <= 0;
              const maxBidReached = minBid > MAX_PLAYER_BID;
              const lowPurse = minBid > myBalance;
              const alreadyLead = current.highestTeam === myTeam;
              const bidDisabled = current.paused || squadFull || purseEmpty || maxBidReached || lowPurse || alreadyLead;
              const bidLabel = current.paused
                ? "PAUSED"
                : squadFull
                  ? `SQUAD FULL (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})`
                  : purseEmpty
                    ? "PURSE EMPTY (₹0)"
                    : maxBidReached
                      ? `MAX BID ₹${MAX_PLAYER_BID} Cr`
                      : lowPurse
                        ? "LOW PURSE"
                        : alreadyLead
                          ? "HIGHEST BID"
                          : current.highestTeam
                            ? "BID (+25L)"
                            : `BID ${minBid.toFixed(2)} Cr`;
              return (
                <button
                  type="button"
                  className={current.highestTeam ? "bidOrangeBtn" : "bidGreenBtn"}
                  onClick={quickBid}
                  disabled={bidDisabled}
                >
                  {bidLabel}
                </button>
              );
            })()}
            <button
              type="button"
              className="poolToggleBtn"
              onClick={() => setShowStatsModal(true)}
              title="Auction Stats"
            >
              <List size={16} />
            </button>
          </div>
        </section>
      ) : (
        <section className="liveBidCard finishedCard">
          <h3>Ready for Auction</h3>
          {isHost && (
            <button type="button" className="orangeCta" onClick={nextPlayer}>
              Start Auction
            </button>
          )}
        </section>
      )}

      {message && <div className="message">{message}</div>}

      {room.status !== "finished" && (
        <section className="lobbyCard tabsCard liveTabsCard">
          <div className="liveSubTabs">
            <button
              type="button"
              className={liveTab === "feed" ? "active" : ""}
              onClick={() => setLiveTab("feed")}
            >
              <MessageCircle size={14} /> <span className="countBadge">{feedItems.length}</span>
            </button>
            <button
              type="button"
              className={liveTab === "squads" ? "active" : ""}
              onClick={() => setLiveTab("squads")}
            >
              <Briefcase size={14} /> <span className="countBadge">{mySquad.length}/{MAX_SQUAD_SIZE}</span>
            </button>
            <button
              type="button"
              className={liveTab === "pool" ? "active" : ""}
              onClick={() => setLiveTab("pool")}
            >
              <Users size={14} /> <span className="countBadge">{remaining}</span>
            </button>
            <button
              type="button"
              className={liveTab === "settings" ? "active purple" : ""}
              onClick={() => setLiveTab("settings")}
            >
              <Settings size={14} />
            </button>
          </div>

          {liveTab === "feed" && (
            <div className="feedTabBody">
              <div className="liveFeedList">
                {feedItems
                  .slice()
                  .reverse()
                  .map((item) => {
                    const meta = item.team ? TEAM_META[item.team] : null;
                    if (item.kind === "soldCard" && meta) {
                      return (
                        <div className="soldFeedCard" key={item.id}>
                          <div className="soldFeedHead">
                            <span className="miniTeamBadge" style={{ background: meta.bg, color: meta.fg }}>
                              {meta.code}
                            </span>
                            <b>{item.buyerName || meta.short}</b>
                            <span className="soldTagGreen">SOLD</span>
                          </div>
                          <div className="soldFeedBox">
                            <b>
                              {item.playerName} • {money(item.amount)}
                            </b>
                            <small>{meta.slogan} {item.playerName} joins {meta.short}!</small>
                          </div>
                        </div>
                      );
                    }
                    if (item.source === "chat") {
                      return (
                        <div className="feedItem chat" key={item.id}>
                          <MessageCircle size={13} className="feedIcon chat" />
                          {meta && (
                            <span className="miniChip" style={{ background: meta.bg, color: meta.fg }}>
                              {meta.code}
                            </span>
                          )}
                          <span>
                            <b>{item.name}:</b> {item.text}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div className="feedItem" key={item.id}>
                        {item.kind === "bid" ? (
                          <Gavel size={13} className="feedIcon bid" />
                        ) : item.kind === "unsold" ? (
                          <X size={13} className="feedIcon unsold" />
                        ) : item.kind === "join" ? (
                          <Users size={13} className="feedIcon join" />
                        ) : item.kind === "settings" ? (
                          <Settings size={13} className="feedIcon settings" />
                        ) : item.kind === "start" ? (
                          <Play size={13} className="feedIcon start" />
                        ) : (
                          <Radio size={13} className="feedIcon info" />
                        )}
                        {meta && (
                          <span className="miniChip" style={{ background: meta.bg, color: meta.fg }}>
                            {meta.code}
                          </span>
                        )}
                        <span>{item.text}</span>
                      </div>
                    );
                  })}
              </div>
              <form className="chatForm" onSubmit={sendChat}>
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Send a message..."
                  maxLength={200}
                />
                <button type="submit">
                  <Send size={14} />
                </button>
              </form>
            </div>
          )}

          {liveTab === "squads" && (
            <div className="squadsTabBody">
              <div className="compactTeamsList">
                {TEAMS.slice()
                  .sort((a, b) => (a === myTeam ? -1 : b === myTeam ? 1 : 0))
                  .map((t) => {
                    const ownerEntry = Object.entries(room.members || {}).find(([, m]) => m.team === t);
                    const ownerId = ownerEntry?.[0];
                    const owner = ownerEntry?.[1];
                    const x = teams[t] || { budget: startingPurse, squad: [] };
                    const meta = TEAM_META[t] || TEAM_META[TEAMS[0]];
                    const squad = x.squad || [];
                    const slotsLeft = Math.max(0, MAX_SQUAD_SIZE - squad.length);
                    const osCount = squad.filter((p) => isOverseas(p.country)).length;
                    const spent = +(startingPurse - x.budget).toFixed(2);
                    const grouped = squad.reduce((acc, p) => {
                      const key = p.role.toUpperCase();
                      acc[key] = acc[key] || [];
                      acc[key].push(p);
                      return acc;
                    }, {});
                    return (
                      <div className={`compactTeamCard ${t === myTeam ? "mine" : ""}`} key={t}>
                        <div className="compactTeamHead">
                          <span className="miniTeamBadge" style={{ background: meta.bg, color: meta.fg }}>
                            {meta.code}
                          </span>
                          <div className="compactTeamTitle">
                            <b>
                              {meta.short}{" "}
                              {owner ? (
                                <>
                                  · {owner.name} {ownerId === uid && <em>YOU</em>}{" "}
                                  {ownerId === room.hostId && <em className="hostEm">HOST</em>}
                                </>
                              ) : (
                                <em className="unclaimedEm">Unclaimed</em>
                              )}
                            </b>
                            <small>
                              Total: ₹{startingPurse} Cr · Spent: {spent.toFixed(2)} Cr · OS: {osCount}
                            </small>
                          </div>
                          {isHost && owner && ownerId !== room.hostId && (
                            <button
                              type="button"
                              className="kickBtn"
                              onClick={() => kickMember(ownerId)}
                              title={`Kick ${owner.name}`}
                            >
                              <UserX size={13} /> Kick
                            </button>
                          )}
                        </div>
                        <div className="teamDashboardGrid">
                          <div>
                            <small>TOTAL BUDGET</small>
                            <b>₹{startingPurse} Cr</b>
                          </div>
                          <div>
                            <small>REMAINING</small>
                            <b className="greenText">{money(x.budget)}</b>
                          </div>
                          <div>
                            <small>PURCHASED</small>
                            <b>
                              {squad.length}/{MAX_SQUAD_SIZE}
                            </b>
                          </div>
                          <div>
                            <small>SLOTS LEFT</small>
                            <b className="amberText">{slotsLeft}/{MAX_SQUAD_SIZE}</b>
                          </div>
                        </div>
                        {squad.length > 0 && (
                          <div className="groupedSquad">
                            <div className="boughtHead">
                              Bought ({squad.length}/{MAX_SQUAD_SIZE})
                            </div>
                            {Object.entries(grouped).map(([role, list]) => (
                              <div key={role} className="roleGroup">
                                <small>
                                  {role} ({list.length})
                                </small>
                                {list.map((p) => (
                                  <div className="boughtRow" key={p.id}>
                                    <span>{p.name}</span>
                                    <b className="greenText">{p.soldPrice.toFixed(2)} Cr</b>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {liveTab === "pool" && (
            <div className="poolTabBody">
              <div className="search compactSearch">
                <Search size={14} />
                <input placeholder="Search remaining players..." value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
              <div className="playerList" style={{ maxHeight: 320, overflowY: "auto" }}>
                {available
                  .filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()))
                  .slice(0, filter ? 100 : 60)
                  .map((p) => (
                    <div key={p.id}>
                      <span className="smallAvatar">{initials(p.name)}</span>
                      <span>
                        <b>
                          {p.name} {isOverseas(p.country) && <em className="osChip">OS</em>}
                        </b>
                        <small>
                          {p.role} · {p.country}
                        </small>
                      </span>
                      <strong>{money(p.basePrice)}</strong>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {liveTab === "settings" && (
            <div className="settingsBody">
              <div className="settingBlock">
                <div className="settingHead">
                  <span>
                    <Clock size={14} /> Bid Timer
                  </span>
                  <b className="purpleText">{settings.bidTimerSec}s</b>
                </div>
                <small className="settingHint">Time allowed for each bid round</small>
                <div className="timerPills">
                  {TIMER_OPTIONS.map((sec) => (
                    <button
                      type="button"
                      key={sec}
                      className={settings.bidTimerSec === sec ? "active" : ""}
                      disabled={!isHost}
                      onClick={() => updateSettings({ bidTimerSec: sec })}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
              <div className="settingRow">
                <span>Auction Mode</span>
                <span className="modeTagAmber">{settings.auctionMode}</span>
              </div>
              <div className="settingRow">
                <span>Max Bid / Player</span>
                <b className="amberText">₹{MAX_PLAYER_BID} Cr</b>
              </div>
              <div className="settingRow">
                <span>Starting Purse</span>
                <b className="greenText">₹{startingPurse} Cr</b>
              </div>
              <div className="settingRow">
                <span>Max Squad Size</span>
                <b>{MAX_SQUAD_SIZE} Players / Team</b>
              </div>
              {isHost && current?.status === "live" && (
                <div className="hostControls">
                  <button type="button" className="sold" onClick={() => closePlayer(true)}>
                    ✓ SOLD NOW
                  </button>
                  <button type="button" className="unsold" onClick={() => closePlayer(false)}>
                    ✕ UNSOLD
                  </button>
                </div>
              )}
              {isHost && room.status !== "finished" && (
                <button type="button" className="endAuctionBtn" onClick={() => setShowEndConfirm(true)}>
                  <Power size={14} /> End Auction
                </button>
              )}
              <button type="button" className="browseBtn" onClick={leaveRoom}>
                <span>Leave Room</span>
                <ArrowLeft size={14} />
              </button>
            </div>
          )}
        </section>
      )}

      {showEndConfirm && (
        <div className="modalOverlay" onClick={() => setShowEndConfirm(false)}>
          <div className="modalCard confirmModal" onClick={(e) => e.stopPropagation()}>
            <div className="confirmIcon danger">
              <Power size={22} />
            </div>
            <h3>Confirm &amp; Complete Auction?</h3>
            <p>
              Finishing the auction locks all final squads and budgets and unlocks the 🏏 <b>Play Cricket</b> match screen for both friends.
            </p>
            <button type="button" className="orangeCta" onClick={endAuction}>
              ✓ Confirm Auction &amp; Unlock Play Cricket
            </button>
            <button type="button" className="waitModalBtn" onClick={() => setShowEndConfirm(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {showStatsModal && (
        <div className="modalOverlay" onClick={() => setShowStatsModal(false)}>
          <div className="modalCard statsModal" onClick={(e) => e.stopPropagation()}>
            <div className="statsModalHead">
              <h3>Auction Stats</h3>
              <button type="button" className="iconBtn" onClick={() => setShowStatsModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="statsTabs">
              <button type="button" className={statsTab === "up" ? "active" : ""} onClick={() => setStatsTab("up")}>
                <Clock size={12} /> Up <span className="countBadge">{available.length}</span>
              </button>
              <button type="button" className={statsTab === "sold" ? "active" : ""} onClick={() => setStatsTab("sold")}>
                <Check size={12} /> Sold <span className="countBadge">{soldList.length}</span>
              </button>
              <button type="button" className={statsTab === "un" ? "active" : ""} onClick={() => setStatsTab("un")}>
                <X size={12} /> Un <span className="countBadge">{unsoldList.length}</span>
              </button>
              <button type="button" className={statsTab === "top" ? "active" : ""} onClick={() => setStatsTab("top")}>
                <Trophy size={12} /> Top
              </button>
            </div>

            <div className="statsBody">
              {statsTab === "up" && (
                <div className="statsList">
                  {available.map((p) => (
                    <div className="statsRow" key={p.id}>
                      <div>
                        <b>{p.name}</b>
                        <div className="statsMeta">
                          <span className="roleBadge">{p.role}</span>
                          {isOverseas(p.country) && <span className="osChip">OS</span>}
                        </div>
                      </div>
                      <div className="statsPrice">
                        <b className="greenText">{p.basePrice.toFixed(2)} Cr</b>
                        <small>Base</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {statsTab === "sold" && (
                <div className="statsList">
                  {soldList.length === 0 ? (
                    <div className="emptyNote">No players sold yet.</div>
                  ) : (
                    soldList.map((p, i) => {
                      const meta = TEAM_META[p.team];
                      return (
                        <div className="statsRow" key={p.id}>
                          <div className="rankLeft">
                            <span className="rankNum">{i + 1}</span>
                            <div>
                              <b>{p.name}</b>
                              <div className="statsMeta">
                                <span className="roleBadge">{p.role}</span>
                                {isOverseas(p.country) && <span className="osChip">OS</span>}
                              </div>
                            </div>
                          </div>
                          <div className="statsSoldRight">
                            <span className="miniTeamBadge" style={{ background: meta.bg, color: meta.fg }}>
                              {meta.code}
                            </span>
                            <div className="statsPrice">
                              <b className="greenText">{p.soldPrice.toFixed(2)} Cr</b>
                              <small>Base: {p.basePrice.toFixed(2)} Cr</small>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {statsTab === "un" && (
                <div className="statsList">
                  {unsoldList.length === 0 ? (
                    <div className="emptyStatsState">
                      <X size={28} />
                      <b>No unsold players</b>
                      <small>All auctioned players found a team!</small>
                    </div>
                  ) : (
                    unsoldList.map((p) => (
                      <div className="statsRow" key={p.id}>
                        <div>
                          <b>{p.name}</b>
                          <div className="statsMeta">
                            <span className="roleBadge">{p.role}</span>
                            {isOverseas(p.country) && <span className="osChip">OS</span>}
                          </div>
                        </div>
                        <div className="statsPrice">
                          <b>{p.basePrice.toFixed(2)} Cr</b>
                          <small>Unsold</small>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {statsTab === "top" && (
                <div className="statsList">
                  <div className="topGroupLabel">
                    <Award size={13} /> Most Expensive Buys
                  </div>
                  {topBuys.length === 0 ? (
                    <div className="emptyNote">No buys recorded yet.</div>
                  ) : (
                    topBuys.map((p, i) => {
                      const meta = TEAM_META[p.team];
                      return (
                        <div className="statsRow" key={p.id}>
                          <div className="rankLeft">
                            <span className="rankNum">{i + 1}</span>
                            <div>
                              <b>{p.name}</b>
                              <small>{p.role}</small>
                            </div>
                          </div>
                          <div className="statsSoldRight">
                            <span className="miniTeamBadge" style={{ background: meta.bg, color: meta.fg }}>
                              {meta.code}
                            </span>
                            <b className="greenText">{p.soldPrice.toFixed(2)} Cr</b>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div className="topGroupLabel" style={{ marginTop: 12 }}>
                    <Sparkles size={13} /> Team Spending
                  </div>
                  {TEAMS.map((t) => {
                    const meta = TEAM_META[t];
                    const squadLen = teams[t]?.squad?.length || 0;
                    const budgetLeft = teams[t]?.budget ?? startingPurse;
                    const spent = +(startingPurse - budgetLeft).toFixed(2);
                    return (
                      <div className="statsRow" key={t}>
                        <div className="rankLeft">
                          <span className="miniTeamBadge" style={{ background: meta.bg, color: meta.fg }}>
                            {meta.code}
                          </span>
                          <div>
                            <b>{meta.short}</b>
                            <small>
                              {squadLen}/{MAX_SQUAD_SIZE} bought · {MAX_SQUAD_SIZE - squadLen} slots left
                            </small>
                          </div>
                        </div>
                        <div className="statsPrice">
                          <b className="greenText">{budgetLeft.toFixed(2)} Cr left</b>
                          <small>
                            Spent {spent.toFixed(2)} / {startingPurse} Cr
                          </small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="app mobileShell">
          <div className="liveBidCard" style={{ marginTop: 40 }}>
            <h3 style={{ marginTop: 0, color: "#fca5a5" }}>Recovered from display issue</h3>
            <p style={{ fontSize: 12, color: "#cbd5e1" }}>{this.state.error.message}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="orangeCta"
                onClick={() => this.setState({ error: null })}
              >
                Retry View
              </button>
              <button
                type="button"
                className="tournSecBtn"
                onClick={() => {
                  window.history.replaceState(null, "", "/");
                  this.setState({ error: null });
                  location.reload();
                }}
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
