import { PLAYERS, TEAM_META } from "./players.js";

export const SHOT_OPTIONS = [
  { id: "defend", label: "Defensive Shot", desc: "Soft hands · safe 0/1", zone: "Pitch / Mid-off", angleDeg: 14, loft: false, minLen: 0.35, maxLen: 0.95 },
  { id: "straight_drive", label: "Straight Drive", desc: "Full ball · past bowler", zone: "Straight Long-off", angleDeg: 4, loft: false, minLen: 0.62, maxLen: 0.93 },
  { id: "cover_drive", label: "Cover Drive", desc: "Through extra cover", zone: "Extra Cover", angleDeg: 52, loft: false, minLen: 0.54, maxLen: 0.88 },
  { id: "pull_shot", label: "Pull Shot", desc: "Short ball · mid-wicket", zone: "Deep Mid-Wicket", angleDeg: -68, loft: true, minLen: 0.16, maxLen: 0.52 },
  { id: "hook_shot", label: "Hook Shot", desc: "Bouncer · fine leg 6", zone: "Fine Leg", angleDeg: -118, loft: true, minLen: 0.14, maxLen: 0.38 },
  { id: "cut_shot", label: "Cut Shot", desc: "Wide/short · backward point", zone: "Deep Point", angleDeg: 95, loft: false, minLen: 0.25, maxLen: 0.62 },
  { id: "sweep_shot", label: "Sweep Shot", desc: "Full/slower · square leg", zone: "Square Leg", angleDeg: -90, loft: false, minLen: 0.54, maxLen: 0.88 },
  { id: "lofted_shot", label: "Lofted Shot", desc: "Clear infield · 4s & 6s", zone: "Long-On / Off", angleDeg: -22, loft: true, minLen: 0.48, maxLen: 0.86 },
  { id: "slog", label: "Slog", desc: "Max power · cow corner", zone: "Cow Corner", angleDeg: -48, loft: true, minLen: 0.42, maxLen: 0.82 }
];

export const DELIVERY_OPTIONS = [
  { id: "yorker", label: "Yorker", desc: "Base of stumps · crush toes", defaultX: 0.04, defaultY: 0.90, defaultSpeed: 142, defaultSwing: 0.1, bounceHeight: 0.16 },
  { id: "good_length", label: "Good Length", desc: "Top of off stump · seam", defaultX: 0.22, defaultY: 0.56, defaultSpeed: 136, defaultSwing: 0.2, bounceHeight: 0.48 },
  { id: "full_length", label: "Full Length", desc: "Up to bat · drive bait", defaultX: 0.16, defaultY: 0.78, defaultSpeed: 137, defaultSwing: 0.15, bounceHeight: 0.30 },
  { id: "short_ball", label: "Short Ball", desc: "Rib-cage test · pull bait", defaultX: 0.06, defaultY: 0.35, defaultSpeed: 141, defaultSwing: 0.0, bounceHeight: 0.72 },
  { id: "bouncer", label: "Bouncer", desc: "Head height · high bounce", defaultX: 0.0, defaultY: 0.22, defaultSpeed: 146, defaultSwing: 0.0, bounceHeight: 0.92 },
  { id: "slower_ball", label: "Slower Ball", desc: "Pace off · deceives timing", defaultX: 0.18, defaultY: 0.65, defaultSpeed: 114, defaultSwing: -0.15, bounceHeight: 0.40 },
  { id: "swing", label: "Swing & Seam", desc: "Late curve · beat the edge", defaultX: 0.22, defaultY: 0.72, defaultSpeed: 138, defaultSwing: 0.58, bounceHeight: 0.35 },
  { id: "spin", label: "Spin", desc: "Sharp turn & flight drift", defaultX: 0.18, defaultY: 0.68, defaultSpeed: 88, defaultSwing: 0.52, bounceHeight: 0.44 }
];

export const STADIUMS = [
  { id: "wankhede", name: "Wankhede Stadium, Mumbai", boundaryDesc: "True bounce · high-scoring" },
  { id: "chepauk", name: "MA Chidambaram, Chennai", boundaryDesc: "Spin grip · tactical battle" },
  { id: "chinnaswamy", name: "M Chinnaswamy, Bengaluru", boundaryDesc: "Short boundaries · six-fest" },
  { id: "eden", name: "Eden Gardens, Kolkata", boundaryDesc: "Evening swing · fast outfield" },
  { id: "ahmedabad", name: "Narendra Modi Stadium, Ahmedabad", boundaryDesc: "Balanced sporting deck" }
];

export const PITCH_TYPES = [
  { id: "batting", label: "Batting Flat", seamMod: -0.06, spinMod: -0.06, batMod: 0.08, bounceMod: -0.04 },
  { id: "balanced", label: "Balanced Sporting", seamMod: 0, spinMod: 0, batMod: 0, bounceMod: 0 },
  { id: "spin", label: "Spin Friendly", seamMod: 0.02, spinMod: 0.18, batMod: -0.03, bounceMod: -0.06 },
  { id: "pace", label: "Pace & Bounce", seamMod: 0.14, spinMod: -0.04, batMod: -0.02, bounceMod: 0.14 }
];

export const MATCH_DIFFICULTIES = {
  casual: { id: "casual", label: "Casual", perfectMs: 195, edgeMs: 380 },
  pro: { id: "pro", label: "Pro", perfectMs: 145, edgeMs: 320 },
  legend: { id: "legend", label: "Legend", perfectMs: 95, edgeMs: 245 }
};

export const BATTING_STANCES = [
  { id: "balanced", label: "Balanced Stance", desc: "Neutral weight · ready for any length", lengthShift: 0, powerBonus: 0, edgeForgive: 0.02 },
  { id: "front_foot", label: "Front Foot", desc: "Stride forward · drives full/good balls", lengthShift: 0.14, powerBonus: 0.04, edgeForgive: 0.04 },
  { id: "back_foot", label: "Back Foot", desc: "Wait deep · dominates short & bouncers", lengthShift: -0.16, powerBonus: 0.04, edgeForgive: 0.03 },
  { id: "attack", label: "Attack Stance", desc: "High backlift · maximum boundary power", lengthShift: 0.06, powerBonus: 0.12, edgeForgive: -0.04 }
];

export const SPEED_PRESETS = [
  { id: "slow", label: "Slow", desc: "Comfortable timing · 112 km/h", speedKmh: 112 },
  { id: "medium", label: "Medium", desc: "Balanced pace · 128 km/h", speedKmh: 128 },
  { id: "fast", label: "Fast", desc: "Quick seam · 140 km/h", speedKmh: 140 },
  { id: "very_fast", label: "Very Fast", desc: "Express thunderbolt · 149 km/h", speedKmh: 149 }
];

const STANCE_MAP = Object.fromEntries(BATTING_STANCES.map((s) => [s.id, s]));

export const BOWLING_LINES = [
  { id: "wide_off", label: "4th/5th Stump", pitchX: 0.44 },
  { id: "off", label: "Off Stump", pitchX: 0.22 },
  { id: "middle", label: "Middle Stump", pitchX: 0.0 },
  { id: "leg", label: "Leg Stump", pitchX: -0.22 }
];

export const INNER_CIRCLE_RADIUS = 0.62;

export const FIELD_POSITIONS = [
  { name: "Slip", angleDeg: 154, distPct: 0.27 },
  { name: "Gully", angleDeg: 132, distPct: 0.30 },
  { name: "Point", angleDeg: 96, distPct: 0.48 },
  { name: "Cover", angleDeg: 68, distPct: 0.49 },
  { name: "Extra Cover", angleDeg: 45, distPct: 0.48 },
  { name: "Mid-Off", angleDeg: 18, distPct: 0.42 },
  { name: "Mid-On", angleDeg: -18, distPct: 0.42 },
  { name: "Mid-Wicket", angleDeg: -56, distPct: 0.49 },
  { name: "Square Leg", angleDeg: -92, distPct: 0.48 },
  { name: "Fine Leg", angleDeg: -134, distPct: 0.80 },
  { name: "Third Man", angleDeg: 136, distPct: 0.80 },
  { name: "Long-Off", angleDeg: 24, distPct: 0.90 },
  { name: "Long-On", angleDeg: -24, distPct: 0.90 },
  { name: "Deep Mid-Wicket", angleDeg: -58, distPct: 0.87 },
  { name: "Deep Cover", angleDeg: 64, distPct: 0.86 }
];

export const FIELD_PRESETS = {
  powerplay: {
    id: "powerplay",
    label: "Powerplay Attack (2 Out)",
    positions: ["Slip", "Point", "Extra Cover", "Mid-Off", "Mid-On", "Mid-Wicket", "Square Leg", "Fine Leg", "Deep Mid-Wicket"]
  },
  attack: {
    id: "attack",
    label: "Catching Ring (1 Out)",
    positions: ["Slip", "Gully", "Point", "Extra Cover", "Mid-Off", "Mid-On", "Mid-Wicket", "Square Leg", "Fine Leg"]
  },
  balanced: {
    id: "balanced",
    label: "Balanced Spread (4 Out)",
    positions: ["Point", "Extra Cover", "Mid-Off", "Mid-On", "Square Leg", "Third Man", "Deep Cover", "Long-On", "Deep Mid-Wicket"]
  },
  death: {
    id: "death",
    label: "Death Spread (5 Out)",
    positions: ["Point", "Mid-Off", "Mid-On", "Square Leg", "Third Man", "Deep Cover", "Long-Off", "Long-On", "Deep Mid-Wicket"]
  }
};

const SHOT_MAP = Object.fromEntries(SHOT_OPTIONS.map((s) => [s.id, s]));
const DELIVERY_MAP = Object.fromEntries(DELIVERY_OPTIONS.map((d) => [d.id, d]));

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function angleDiffDeg(a, b) {
  let diff = ((a - b + 180) % 360 + 360) % 360 - 180;
  return Math.abs(diff);
}

export function inferFieldPositionName(angleDeg, distPct) {
  let best = FIELD_POSITIONS[0];
  let bestScore = Infinity;
  for (const pos of FIELD_POSITIONS) {
    const score = angleDiffDeg(pos.angleDeg, angleDeg) + Math.abs(pos.distPct - distPct) * 85;
    if (score < bestScore) {
      bestScore = score;
      best = pos;
    }
  }
  return best.name;
}

export const MATCH_OVER_PRESETS = [2, 3, 5, 10, 20];

export function clampMatchOvers(overs) {
  const n = Math.round(Number(overs));
  if (!Number.isFinite(n) || n <= 0) return 20;
  return Math.max(1, Math.min(50, n));
}

export function getMaxBowlerOvers(maxOvers = 20, bowlerCount = 5) {
  const ov = clampMatchOvers(maxOvers);
  const std = ov <= 1 ? 1 : Math.max(1, Math.ceil(ov / 5));
  return Math.max(std, Math.ceil(ov / Math.max(1, bowlerCount)));
}

export function getPowerplayLimits(legalBalls = 0, maxOvers = 20) {
  if (maxOvers <= 1) {
    return { isPowerplay: true, maxOutside: 2, ppOvers: 1, label: "Super Over Powerplay · Max 2 outside circle" };
  }
  const ppOvers = maxOvers === 20 ? 6 : Math.max(1, Math.round(maxOvers * 0.3));
  if (legalBalls < ppOvers * 6) {
    return { isPowerplay: true, maxOutside: 2, ppOvers, label: `Powerplay (Ov 1–${ppOvers}) · Max 2 outside 30-yd circle` };
  }
  return { isPowerplay: false, maxOutside: 5, ppOvers, label: `Post-Powerplay (Ov ${ppOvers + 1}–${maxOvers}) · Max 5 outside 30-yd circle` };
}

export function countOutsideFielders(fielders = []) {
  return fielders.filter((f) => Number(f.distPct) > INNER_CIRCLE_RADIUS).length;
}

export function validateFieldSetup(fielders, legalBalls = 0, maxOvers = 20) {
  if (!Array.isArray(fielders) || fielders.length > 9) {
    throw new Error("At most 9 outfielders can be placed on the field.");
  }
  const { maxOutside, isPowerplay } = getPowerplayLimits(legalBalls, maxOvers);
  const outsideCount = countOutsideFielders(fielders);
  if (outsideCount > maxOutside) {
    throw new Error(
      `${isPowerplay ? "Powerplay P1" : "T20"} fielding restriction: maximum ${maxOutside} fielders allowed outside the 30-yard circle (${outsideCount} placed).`
    );
  }
}

export function buildInningsFielders(bowlXI, wkId, activeBowlerId = null, presetId = "powerplay") {
  const outfieldCount = Math.min(9, Math.max(0, bowlXI.length - 2));
  if (outfieldCount === 0) return [];
  const candidates = bowlXI.filter((p) => p.id !== wkId && p.id !== activeBowlerId);
  const pool = [...candidates];
  for (const p of bowlXI) {
    if (pool.length >= outfieldCount) break;
    if (!pool.some((x) => x.id === p.id)) pool.push(p);
  }
  const preset = FIELD_PRESETS[presetId] || FIELD_PRESETS.powerplay;
  return preset.positions.slice(0, outfieldCount).map((posName, idx) => {
    const coord = FIELD_POSITIONS.find((f) => f.name === posName) || FIELD_POSITIONS[idx];
    const pl = pool[idx];
    return {
      slot: idx,
      positionName: coord.name,
      angleDeg: coord.angleDeg,
      distPct: coord.distPct,
      playerId: pl.id,
      playerName: pl.name
    };
  });
}

export const DEFAULT_FIELDERS = FIELD_PRESETS.powerplay.positions.map((posName, idx) => {
  const coord = FIELD_POSITIONS.find((f) => f.name === posName) || FIELD_POSITIONS[idx];
  return {
    slot: idx,
    positionName: coord.name,
    angleDeg: coord.angleDeg,
    distPct: coord.distPct,
    playerId: `f${idx}`,
    playerName: coord.name
  };
});

export function calcDeliveryApproachMs(deliveryId, speedKmh = 128, practiceMode = false) {
  const spd = clamp(Number(speedKmh) || 128, 78, 154);
  const runUpMs = 1100;
  const baseFlight =
    deliveryId === "spin"
      ? Math.round(2820 * (90 / clamp(spd, 78, 105)))
      : deliveryId === "slower_ball"
        ? 2720
        : Math.round(2420 * (128 / clamp(spd, 105, 152)));
  const scaledFlight = practiceMode ? Math.round(baseFlight * 1.25) : baseFlight;
  const flightMs = clamp(scaledFlight, practiceMode ? 2400 : 1850, 3900);
  return { runUpMs, flightMs, idealHitMs: runUpMs + flightMs };
}

export function getTimingThresholds(difficulty = "pro", practiceMode = false) {
  const baseDiff = MATCH_DIFFICULTIES[difficulty] || MATCH_DIFFICULTIES.pro;
  return {
    perfectMs: baseDiff.perfectMs + (practiceMode ? 75 : 0),
    edgeMs: baseDiff.edgeMs + (practiceMode ? 110 : 0)
  };
}

export function evaluateSwingTiming(timingOffsetMs, shotId = "straight_drive", difficulty = "pro", practiceMode = false) {
  if (shotId === "missed_leave") {
    return { quality: "missed", category: "LATE", label: "LATE · Beat the Bat", score: 0.08 };
  }
  const { perfectMs, edgeMs } = getTimingThresholds(difficulty, practiceMode);
  const off = Number(timingOffsetMs || 0);
  const abs = Math.abs(off);
  if (abs <= perfectMs) return { quality: "perfect", category: "PERFECT", label: "PERFECT", score: 1.0 };
  if (off < -perfectMs && off >= -edgeMs) return { quality: "early", category: "EARLY", label: "EARLY", score: 0.68 };
  if (off < -edgeMs) return { quality: "very_early", category: "EARLY", label: "EARLY (Too Early)", score: 0.34 };
  if (off > perfectMs && off <= edgeMs) return { quality: "late", category: "LATE", label: "LATE", score: 0.66 };
  return { quality: "very_late", category: "LATE", label: "LATE (Too Late)", score: 0.28 };
}

export function describePitchTarget(pitchX = 0, pitchY = 0.6) {
  const x = Number(pitchX);
  const y = Number(pitchY);
  const lineStr =
    x > 0.65 ? "Wide Off" : x > 0.14 ? "Off Stump" : x >= -0.14 ? "Middle Stump" : x >= -0.62 ? "Leg Stump" : "Down Leg";
  const lenStr =
    y >= 0.84 ? "Yorker" : y >= 0.70 ? "Full Length" : y >= 0.48 ? "Good Length" : y >= 0.30 ? "Short Ball" : "Bouncer";
  return `${lenStr} · ${lineStr}`;
}

export function ballsToOvers(balls) {
  const b = Math.max(0, Math.round(balls || 0));
  return `${Math.floor(b / 6)}.${b % 6}`;
}

export function calcStrikeRate(runs, balls) {
  if (!balls) return "0.0";
  return ((runs / balls) * 100).toFixed(1);
}

export function calcEconomy(runs, balls) {
  if (!balls) return "0.00";
  return (runs / (balls / 6)).toFixed(2);
}

export function calcRunRate(runs, balls) {
  if (!balls) return "0.00";
  return (runs / (balls / 6)).toFixed(2);
}

const ROLE_ORDER = { Wicketkeeper: 1, Batter: 2, "All-rounder": 3, Bowler: 4 };

export function getPlayerSkills(player) {
  const bp = Number(player?.basePrice || 0.5);
  const tierBonus = Math.min(18, Math.round(bp * 8));
  if (player?.role === "Batter") return { batSkill: 74 + tierBonus, bowlSkill: 42 + Math.round(tierBonus * 0.3) };
  if (player?.role === "Wicketkeeper") return { batSkill: 73 + tierBonus, bowlSkill: 35 };
  if (player?.role === "All-rounder") return { batSkill: 68 + tierBonus, bowlSkill: 68 + tierBonus };
  return { batSkill: 48 + Math.round(tierBonus * 0.4), bowlSkill: 74 + tierBonus };
}

export function buildTeamSquadPool(room, team) {
  return (room?.teams?.[team]?.squad || []).map((p) => ({
    ...p,
    ...getPlayerSkills(p),
    isBackup: false
  }));
}

export function pickDefaultXIIds(squadPool) {
  const wks = squadPool.filter((p) => p.role === "Wicketkeeper");
  const bats = squadPool.filter((p) => p.role === "Batter");
  const alls = squadPool.filter((p) => p.role === "All-rounder");
  const bowls = squadPool.filter((p) => p.role === "Bowler");

  const picked = [];
  const add = (p) => {
    if (p && picked.length < 11 && !picked.some((x) => x.id === p.id)) picked.push(p);
  };

  if (wks[0]) add(wks[0]);
  bats.slice(0, 4).forEach(add);
  alls.slice(0, 2).forEach(add);
  bowls.slice(0, 4).forEach(add);

  const bowlOpts = () => picked.filter((p) => p.role === "Bowler" || p.role === "All-rounder").length;
  for (const p of [...bowls, ...alls]) {
    if (picked.length < 11 && bowlOpts() < 5) add(p);
  }
  for (const p of squadPool) {
    if (picked.length >= 11) break;
    add(p);
  }

  picked.sort((a, b) => (ROLE_ORDER[a.role] || 3) - (ROLE_ORDER[b.role] || 3));
  const wk = picked.find((p) => p.role === "Wicketkeeper") || picked[0];
  return {
    xiIds: picked.map((p) => p.id),
    wkId: wk?.id || null
  };
}

export function buildPlayingXI(room, team) {
  const pool = buildTeamSquadPool(room, team);
  const { xiIds } = pickDefaultXIIds(pool);
  return xiIds.map((id) => pool.find((p) => p.id === id)).filter(Boolean);
}

function makeBatterEntry(p) {
  const skills = getPlayerSkills(p);
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    batSkill: p.batSkill || skills.batSkill,
    bowlSkill: p.bowlSkill || skills.bowlSkill,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    batted: false,
    out: false,
    dismissal: ""
  };
}

function makeBowlerEntry(p) {
  const skills = getPlayerSkills(p);
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    batSkill: p.batSkill || skills.batSkill,
    bowlSkill: p.bowlSkill || skills.bowlSkill,
    balls: 0,
    runs: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0
  };
}

function buildBowlerList(bowlXI) {
  const primary = bowlXI.filter((p) => p.role === "Bowler" || p.role === "All-rounder");
  const others = bowlXI.filter((p) => !primary.some((x) => x.id === p.id));
  return [...primary, ...others].map(makeBowlerEntry);
}

export function createInningsState(batTeam, bowlTeam, batXI, bowlXI, maxOvers = 20, maxWickets = 10, wkId = null) {
  const resolvedWkId = wkId || bowlXI.find((p) => p.role === "Wicketkeeper")?.id || bowlXI[0]?.id || null;
  const batters = batXI.map(makeBatterEntry);
  const bowlers = buildBowlerList(bowlXI);
  const fielders = buildInningsFielders(bowlXI, resolvedWkId, null, "powerplay");
  return {
    battingTeam: batTeam,
    bowlingTeam: bowlTeam,
    wkId: resolvedWkId,
    maxOvers,
    maxWickets: Math.min(maxWickets, Math.max(1, batters.length - 1)),
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    turnPhase: "SELECT_OPENERS",
    ballSeq: 1,
    strikerIndex: null,
    nonStrikerIndex: null,
    currentBowlerId: null,
    lastOverBowlerId: null,
    pendingOverEnd: false,
    freeHit: false,
    fieldPreset: "powerplay",
    fielders,
    savedOverFields: {},
    batterPosition: { stance: "balanced", creaseX: 0, preferredShot: "straight_drive", preferredDir: 4 },
    pendingDelivery: null,
    pendingPlay: null,
    lastCompletedBall: null,
    lastReplay: null,
    highlights: [],
    thisOver: [],
    batters,
    bowlers,
    fallOfWickets: [],
    commentary: []
  };
}

export function createLiveMatch(match, room, maxOvers = 20) {
  const squadPoolA = buildTeamSquadPool(room, match.teamA);
  const squadPoolB = buildTeamSquadPool(room, match.teamB);
  if (squadPoolA.length < 2) {
    throw new Error(`${TEAM_META[match.teamA]?.short || match.teamA} purchased ${squadPoolA.length} player(s) in the auction. Minimum 2 auction-purchased players required to play.`);
  }
  if (squadPoolB.length < 2) {
    throw new Error(`${TEAM_META[match.teamB]?.short || match.teamB} purchased ${squadPoolB.length} player(s) in the auction. Minimum 2 auction-purchased players required to play.`);
  }
  const defA = pickDefaultXIIds(squadPoolA);
  const defB = pickDefaultXIIds(squadPoolB);
  const cleanOvers = clampMatchOvers(maxOvers);

  return {
    ...match,
    phase: "squadSetup",
    maxOvers: cleanOvers,
    oversConfirmed: false,
    matchFormat: cleanOvers >= 40 ? "ODI" : cleanOvers === 20 ? "T20" : "Custom",
    stadium: "wankhede",
    dayNight: "night",
    pitchType: "balanced",
    difficulty: "pro",
    practiceMode: Boolean(room?.settings?.practiceMode),
    tossMode: "coin",
    directBatFirst: match.teamA,
    maxSubs: 1,
    squadPoolA,
    squadPoolB,
    setupA: { ...defA, capId: defA.xiIds[0] || null, vcId: defA.xiIds[1] || defA.xiIds[0] || null, confirmed: false },
    setupB: { ...defB, capId: defB.xiIds[0] || null, vcId: defB.xiIds[1] || defB.xiIds[0] || null, confirmed: false },
    subsUsedA: 0,
    subsUsedB: 0,
    xiA: defA.xiIds.map((id) => squadPoolA.find((p) => p.id === id)).filter(Boolean),
    xiB: defB.xiIds.map((id) => squadPoolB.find((p) => p.id === id)).filter(Boolean),
    subsA: squadPoolA.filter((p) => !defA.xiIds.includes(p.id)),
    subsB: squadPoolB.filter((p) => !defB.xiIds.includes(p.id)),
    wkA: defA.wkId,
    wkB: defB.wkId,
    capA: defA.xiIds[0] || null,
    vcA: defA.xiIds[1] || null,
    capB: defB.xiIds[0] || null,
    vcB: defB.xiIds[1] || null,
    tossCall: "Heads",
    coinFace: null,
    tossWinner: null,
    tossChoice: null,
    innings1: null,
    innings2: null,
    superOver: null,
    target: null,
    winner: null,
    loser: null,
    margin: "",
    pom: null
  };
}

export function configureMatchSettings(liveMatch, settings = {}) {
  if (!liveMatch || liveMatch.phase !== "squadSetup" || liveMatch.oversConfirmed) {
    throw new Error("Match settings are locked once confirmed or match has started.");
  }
  const nextOvers = settings.maxOvers !== undefined ? clampMatchOvers(settings.maxOvers) : liveMatch.maxOvers;
  const stadium = STADIUMS.some((s) => s.id === settings.stadium) ? settings.stadium : liveMatch.stadium;
  const dayNight = settings.dayNight === "day" || settings.dayNight === "night" ? settings.dayNight : liveMatch.dayNight;
  const pitchType = PITCH_TYPES.some((p) => p.id === settings.pitchType) ? settings.pitchType : liveMatch.pitchType;
  const difficulty = MATCH_DIFFICULTIES[settings.difficulty] ? settings.difficulty : liveMatch.difficulty;
  const tossMode = settings.tossMode === "direct" || settings.tossMode === "coin" ? settings.tossMode : liveMatch.tossMode;
  const practiceMode = settings.practiceMode !== undefined ? Boolean(settings.practiceMode) : Boolean(liveMatch.practiceMode);
  const directBatFirst =
    settings.directBatFirst === liveMatch.teamA || settings.directBatFirst === liveMatch.teamB
      ? settings.directBatFirst
      : liveMatch.directBatFirst;

  return {
    ...liveMatch,
    maxOvers: nextOvers,
    matchFormat: nextOvers >= 40 ? "ODI" : nextOvers === 20 ? "T20" : "Custom",
    stadium,
    dayNight,
    pitchType,
    difficulty,
    practiceMode,
    tossMode,
    directBatFirst
  };
}

export function setMatchOvers(liveMatch, overs) {
  if (!liveMatch || liveMatch.phase !== "squadSetup" || liveMatch.oversConfirmed) {
    throw new Error("Cannot change overs after match overs are confirmed or match has started.");
  }
  return {
    ...liveMatch,
    maxOvers: clampMatchOvers(overs)
  };
}

function finalizeSquadSetupPhase(updated) {
  const xiA = updated.setupA.xiIds.map((id) => updated.squadPoolA.find((p) => p.id === id)).filter(Boolean);
  const xiB = updated.setupB.xiIds.map((id) => updated.squadPoolB.find((p) => p.id === id)).filter(Boolean);
  const subsA = updated.squadPoolA.filter((p) => !updated.setupA.xiIds.includes(p.id));
  const subsB = updated.squadPoolB.filter((p) => !updated.setupB.xiIds.includes(p.id));
  const commonOut = {
    ...updated,
    xiA,
    xiB,
    subsA,
    subsB,
    wkA: updated.setupA.wkId,
    wkB: updated.setupB.wkId,
    capA: updated.setupA.capId || xiA[0]?.id || null,
    vcA: updated.setupA.vcId || xiA[1]?.id || null,
    capB: updated.setupB.capId || xiB[0]?.id || null,
    vcB: updated.setupB.vcId || xiB[1]?.id || null
  };

  if (commonOut.tossMode === "direct") {
    const batFirst = commonOut.directBatFirst === commonOut.teamB ? commonOut.teamB : commonOut.teamA;
    const bowlFirst = batFirst === commonOut.teamA ? commonOut.teamB : commonOut.teamA;
    const batXI = batFirst === commonOut.teamA ? xiA : xiB;
    const bowlXI = bowlFirst === commonOut.teamA ? xiA : xiB;
    const bowlWk = bowlFirst === commonOut.teamA ? commonOut.wkA : commonOut.wkB;
    return {
      ...commonOut,
      tossWinner: batFirst,
      tossChoice: "bat",
      phase: "innings1",
      innings1: createInningsState(batFirst, bowlFirst, batXI, bowlXI, commonOut.maxOvers || 20, 10, bowlWk)
    };
  }
  return { ...commonOut, phase: "toss" };
}

export function confirmMatchOvers(liveMatch, overs = null) {
  if (!liveMatch || liveMatch.phase !== "squadSetup") {
    throw new Error("Cannot confirm overs after the match has started.");
  }
  const cleanOvers = overs !== null && overs !== undefined ? clampMatchOvers(overs) : clampMatchOvers(liveMatch.maxOvers);
  const updated = {
    ...liveMatch,
    maxOvers: cleanOvers,
    matchFormat: cleanOvers >= 40 ? "ODI" : cleanOvers === 20 ? "T20" : "Custom",
    oversConfirmed: true
  };
  if (!updated.setupA.confirmed || !updated.setupB.confirmed) return updated;
  return finalizeSquadSetupPhase(updated);
}

function resolveTeamSide(liveMatch, team) {
  if (team === liveMatch.teamA) return "A";
  if (team === liveMatch.teamB) return "B";
  throw new Error("Invalid team for this match.");
}

export function toggleXIPlayer(liveMatch, team, playerId) {
  if (liveMatch.phase !== "squadSetup") throw new Error("Playing XI can only be edited during Squad Setup.");
  const side = resolveTeamSide(liveMatch, team);
  const setupKey = side === "A" ? "setupA" : "setupB";
  const pool = side === "A" ? liveMatch.squadPoolA : liveMatch.squadPoolB;
  const setup = liveMatch[setupKey];
  if (setup.confirmed) throw new Error("Playing XI already confirmed.");
  const player = pool.find((p) => p.id === playerId);
  if (!player) throw new Error("Player not found in team squad.");

  let xiIds;
  const maxPick = Math.min(11, pool.length);
  if (setup.xiIds.includes(playerId)) {
    xiIds = setup.xiIds.filter((id) => id !== playerId);
  } else {
    if (setup.xiIds.length >= maxPick) throw new Error(`Maximum ${maxPick} player${maxPick > 1 ? "s" : ""} allowed from purchased squad. Remove someone first.`);
    xiIds = [...setup.xiIds, playerId];
  }
  const wkId = xiIds.includes(setup.wkId) ? setup.wkId : xiIds.find((id) => pool.find((p) => p.id === id)?.role === "Wicketkeeper") || xiIds[0] || null;
  return {
    ...liveMatch,
    [setupKey]: { ...setup, xiIds, wkId }
  };
}

export function moveBatterOrder(liveMatch, team, playerId, dir) {
  if (liveMatch.phase !== "squadSetup") throw new Error("Batting order can only be arranged during Squad Setup.");
  const side = resolveTeamSide(liveMatch, team);
  const setupKey = side === "A" ? "setupA" : "setupB";
  const setup = liveMatch[setupKey];
  if (setup.confirmed) throw new Error("Playing XI already confirmed.");
  const idx = setup.xiIds.indexOf(playerId);
  if (idx === -1) return liveMatch;
  const nextIdx = idx + (dir < 0 ? -1 : 1);
  if (nextIdx < 0 || nextIdx >= setup.xiIds.length) return liveMatch;
  const xiIds = [...setup.xiIds];
  [xiIds[idx], xiIds[nextIdx]] = [xiIds[nextIdx], xiIds[idx]];
  return { ...liveMatch, [setupKey]: { ...setup, xiIds } };
}

export function setCaptainRole(liveMatch, team, playerId, roleType = "captain") {
  if (liveMatch.phase !== "squadSetup") throw new Error("Captain/Vice-Captain can only be set during Squad Setup.");
  const side = resolveTeamSide(liveMatch, team);
  const setupKey = side === "A" ? "setupA" : "setupB";
  const setup = liveMatch[setupKey];
  if (setup.confirmed) throw new Error("Playing XI already confirmed.");
  if (!setup.xiIds.includes(playerId)) throw new Error("Player must be in Playing XI.");
  if (roleType === "viceCaptain") {
    return { ...liveMatch, [setupKey]: { ...setup, vcId: playerId } };
  }
  return { ...liveMatch, [setupKey]: { ...setup, capId: playerId } };
}

export function setWicketkeeper(liveMatch, team, playerId) {
  if (liveMatch.phase !== "squadSetup") throw new Error("Wicketkeeper can only be set during Squad Setup.");
  const side = resolveTeamSide(liveMatch, team);
  const setupKey = side === "A" ? "setupA" : "setupB";
  const setup = liveMatch[setupKey];
  if (setup.confirmed) throw new Error("Playing XI already confirmed.");
  if (!setup.xiIds.includes(playerId)) throw new Error("Wicketkeeper must be in the Playing XI.");
  return { ...liveMatch, [setupKey]: { ...setup, wkId: playerId } };
}

export function autoPickTeamXI(liveMatch, team) {
  if (liveMatch.phase !== "squadSetup") return liveMatch;
  const side = resolveTeamSide(liveMatch, team);
  const setupKey = side === "A" ? "setupA" : "setupB";
  const pool = side === "A" ? liveMatch.squadPoolA : liveMatch.squadPoolB;
  if (liveMatch[setupKey].confirmed) return liveMatch;
  const def = pickDefaultXIIds(pool);
  return { ...liveMatch, [setupKey]: { ...def, confirmed: false } };
}

export function confirmTeamXI(liveMatch, team) {
  if (liveMatch.phase !== "squadSetup") throw new Error("Match is not in Squad Setup phase.");
  const side = resolveTeamSide(liveMatch, team);
  const setupKey = side === "A" ? "setupA" : "setupB";
  const pool = side === "A" ? liveMatch.squadPoolA : liveMatch.squadPoolB;
  const setup = liveMatch[setupKey];
  const requiredCount = Math.min(11, pool.length);
  if (pool.length < 2) {
    throw new Error(`${TEAM_META[team]?.short || team} needs at least 2 auction-purchased players to play.`);
  }
  if (setup.xiIds.length !== requiredCount) {
    throw new Error(`Select ${requiredCount} player${requiredCount > 1 ? "s" : ""} (${setup.xiIds.length}/${requiredCount} selected).`);
  }
  if (!setup.wkId || !setup.xiIds.includes(setup.wkId)) throw new Error("Select a Wicketkeeper from your Playing Squad.");

  const nextSetup = { ...setup, confirmed: true };
  const updated = { ...liveMatch, [setupKey]: nextSetup };
  if (!updated.setupA.confirmed || !updated.setupB.confirmed || !updated.oversConfirmed) return updated;
  return finalizeSquadSetupPhase(updated);
}

export function flipTossCoin(liveMatch, call = "Heads") {
  if (liveMatch.phase !== "toss" || liveMatch.tossWinner) return liveMatch;
  const cleanCall = call === "Tails" ? "Tails" : "Heads";
  const coinFace = Math.random() < 0.5 ? "Heads" : "Tails";
  const tossWinner = coinFace === cleanCall ? liveMatch.teamA : liveMatch.teamB;
  return { ...liveMatch, tossCall: cleanCall, coinFace, tossWinner };
}

export function applyTossDecision(liveMatch, choice) {
  if (liveMatch.phase !== "toss") throw new Error("Toss is not active.");
  const winner = liveMatch.tossWinner || (Math.random() < 0.5 ? liveMatch.teamA : liveMatch.teamB);
  const dec = choice === "bowl" ? "bowl" : "bat";
  const other = winner === liveMatch.teamA ? liveMatch.teamB : liveMatch.teamA;
  const batFirst = dec === "bowl" ? other : winner;
  const bowlFirst = batFirst === liveMatch.teamA ? liveMatch.teamB : liveMatch.teamA;
  const batXI = batFirst === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
  const bowlXI = bowlFirst === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
  const bowlWk = bowlFirst === liveMatch.teamA ? liveMatch.wkA : liveMatch.wkB;

  return {
    ...liveMatch,
    tossWinner: winner,
    tossChoice: dec,
    phase: "innings1",
    innings1: createInningsState(batFirst, bowlFirst, batXI, bowlXI, liveMatch.maxOvers || 20, 10, bowlWk)
  };
}

export function getActiveInningsKey(liveMatch) {
  if (liveMatch?.phase === "innings1") return "innings1";
  if (liveMatch?.phase === "innings2") return "innings2";
  if (liveMatch?.phase === "superOver1") return "superOver1";
  if (liveMatch?.phase === "superOver2") return "superOver2";
  return null;
}

export function getActiveInnings(liveMatch) {
  const key = getActiveInningsKey(liveMatch);
  if (key === "innings1") return liveMatch.innings1;
  if (key === "innings2") return liveMatch.innings2;
  if (key === "superOver1") return liveMatch.superOver?.innings1 || null;
  if (key === "superOver2") return liveMatch.superOver?.innings2 || null;
  return null;
}

function setActiveInnings(liveMatch, key, nextInn) {
  if (key === "innings1") return { ...liveMatch, innings1: nextInn };
  if (key === "innings2") return { ...liveMatch, innings2: nextInn };
  if (key === "superOver1") return { ...liveMatch, superOver: { ...liveMatch.superOver, innings1: nextInn } };
  return { ...liveMatch, superOver: { ...liveMatch.superOver, innings2: nextInn } };
}

export function setBatterPosition(liveMatch, pos = {}) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase === "BALL_IN_PLAY") {
    throw new Error("Cannot adjust stance while ball is in play.");
  }
  const prev = inn.batterPosition || { stance: "balanced", creaseX: 0, preferredShot: "straight_drive", preferredDir: 4 };
  const stance = STANCE_MAP[pos.stance] ? pos.stance : prev.stance;
  const creaseX =
    pos.creaseX !== undefined ? Number(clamp(Number(pos.creaseX) || 0, -0.65, 0.65).toFixed(2)) : prev.creaseX;
  const preferredShot = pos.preferredShot && SHOT_MAP[pos.preferredShot] ? pos.preferredShot : prev.preferredShot;
  const preferredDir =
    pos.preferredDir !== undefined
      ? clamp(Math.round(Number(pos.preferredDir) || 0), -165, 165)
      : prev.preferredDir;

  return setActiveInnings(liveMatch, key, {
    ...inn,
    batterPosition: { stance, creaseX, preferredShot, preferredDir }
  });
}

export function setFielderPosition(liveMatch, slot, angleDeg, distPct, positionName = null) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase === "BATTER_SELECT_SHOT" || inn.turnPhase === "BALL_IN_PLAY") {
    throw new Error("Fielders cannot move while a delivery is in motion.");
  }
  const idx = Number(slot);
  if (idx < 0 || idx >= (inn.fielders?.length || 0)) throw new Error("Fielder slot not found.");

  const safeAngle = clamp(Math.round(Number(angleDeg) || 0), -175, 175);
  const safeDist = clamp(Number(distPct) || 0.45, 0.2, 0.94);
  const label = positionName || inferFieldPositionName(safeAngle, safeDist);

  const nextFielders = inn.fielders.map((f, i) =>
    i === idx ? { ...f, angleDeg: safeAngle, distPct: Number(safeDist.toFixed(2)), positionName: label } : f
  );
  validateFieldSetup(nextFielders, inn.legalBalls, inn.maxOvers);

  const overNo = Math.floor(inn.legalBalls / 6) + 1;
  const savedOverFields = { ...(inn.savedOverFields || {}), [String(overNo)]: nextFielders };
  return setActiveInnings(liveMatch, key, {
    ...inn,
    fieldPreset: "custom",
    fielders: nextFielders,
    savedOverFields
  });
}

export function assignFielderPlayer(liveMatch, slot, playerId) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase === "BATTER_SELECT_SHOT" || inn.turnPhase === "BALL_IN_PLAY") {
    throw new Error("Fielders cannot swap while a delivery is in motion.");
  }
  const idx = Number(slot);
  if (idx < 0 || idx >= (inn.fielders?.length || 0)) throw new Error("Fielder slot not found.");
  const bowlXI = inn.bowlingTeam === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
  const player = bowlXI.find((p) => p.id === playerId);
  if (!player) throw new Error("Player must be in Bowling Playing XI.");
  if (player.id === inn.wkId) throw new Error("Wicketkeeper remains behind the stumps.");
  if (player.id === inn.currentBowlerId) throw new Error("Current bowler is bowling the over.");

  const existingIdx = inn.fielders.findIndex((f, i) => i !== idx && f.playerId === player.id);
  const prevTarget = inn.fielders[idx];
  const nextFielders = inn.fielders.map((f, i) => {
    if (i === idx) return { ...f, playerId: player.id, playerName: player.name };
    if (i === existingIdx) return { ...f, playerId: prevTarget.playerId, playerName: prevTarget.playerName };
    return f;
  });

  const overNo = Math.floor(inn.legalBalls / 6) + 1;
  const savedOverFields = { ...(inn.savedOverFields || {}), [String(overNo)]: nextFielders };
  return setActiveInnings(liveMatch, key, { ...inn, fielders: nextFielders, savedOverFields });
}

export function applyFieldPreset(liveMatch, presetId) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase === "BATTER_SELECT_SHOT" || inn.turnPhase === "BALL_IN_PLAY") {
    throw new Error("Fielding preset cannot change while a delivery is in motion.");
  }
  const bowlXI = inn.bowlingTeam === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
  const nextFielders = buildInningsFielders(bowlXI, inn.wkId, inn.currentBowlerId, presetId);
  validateFieldSetup(nextFielders, inn.legalBalls, inn.maxOvers);

  const overNo = Math.floor(inn.legalBalls / 6) + 1;
  const savedOverFields = { ...(inn.savedOverFields || {}), [String(overNo)]: nextFielders };
  return setActiveInnings(liveMatch, key, {
    ...inn,
    fieldPreset: presetId,
    fielders: nextFielders,
    savedOverFields
  });
}

export function confirmOpeners(liveMatch, strikerId, nonStrikerId) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase !== "SELECT_OPENERS") throw new Error("Opening batsmen already selected.");
  if (!strikerId || !nonStrikerId || strikerId === nonStrikerId) {
    throw new Error("Select two different opening batsmen.");
  }
  const sIdx = inn.batters.findIndex((b) => b.id === strikerId && !b.out);
  const nsIdx = inn.batters.findIndex((b) => b.id === nonStrikerId && !b.out);
  if (sIdx === -1 || nsIdx === -1) throw new Error("Selected openers must be in the Playing XI.");

  const batters = inn.batters.map((b, idx) =>
    idx === sIdx || idx === nsIdx ? { ...b, batted: true } : b
  );
  const nextInn = {
    ...inn,
    batters,
    strikerIndex: sIdx,
    nonStrikerIndex: nsIdx,
    turnPhase: "SELECT_BOWLER"
  };
  return setActiveInnings(liveMatch, key, nextInn);
}

export function selectNextBatter(liveMatch, batterId) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase !== "NEED_NEXT_BATTER") throw new Error("Not waiting for next batsman selection.");
  const idx = inn.batters.findIndex((b) => b.id === batterId && !b.out && !b.batted);
  if (idx === -1) throw new Error("Select an available batsman who has not batted yet.");

  const batters = inn.batters.map((b, i) => (i === idx ? { ...b, batted: true } : b));
  let strikerIndex = idx;
  let nonStrikerIndex = inn.nonStrikerIndex;
  let turnPhase = "BOWLER_SELECT_DELIVERY";
  let currentBowlerId = inn.currentBowlerId;
  let pendingOverEnd = false;

  if (inn.pendingOverEnd) {
    [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
    currentBowlerId = null;
    turnPhase = "SELECT_BOWLER";
  }

  const nextInn = {
    ...inn,
    batters,
    strikerIndex,
    nonStrikerIndex,
    currentBowlerId,
    pendingOverEnd,
    turnPhase
  };
  return setActiveInnings(liveMatch, key, nextInn);
}

export function setActiveBowler(liveMatch, bowlerId) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase !== "SELECT_BOWLER" && inn.turnPhase !== "BOWLER_SELECT_DELIVERY") {
    throw new Error("Bowler cannot be changed during a delivery.");
  }
  if (inn.legalBalls % 6 !== 0) {
    throw new Error("Bowler can only be changed at the end of an over.");
  }
  const maxBallsPerBowler = getMaxBowlerOvers(inn.maxOvers, inn.bowlers.length) * 6;
  const targetBowler = inn.bowlers.find((b) => b.id === bowlerId);
  if (!targetBowler) throw new Error("Bowler not found.");
  if (targetBowler.balls >= maxBallsPerBowler) {
    throw new Error(`${targetBowler.name} has already bowled maximum overs.`);
  }
  const otherEligible = inn.bowlers.some((b) => b.id !== bowlerId && b.balls < maxBallsPerBowler);
  if (inn.lastOverBowlerId === bowlerId && otherEligible) {
    throw new Error(`${targetBowler.name} bowled the previous over.`);
  }

  // Keep fielders updated so the active bowler isn't also standing in a fielding slot
  const bowlXI = inn.bowlingTeam === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
  const existingBowlFieldSlot = inn.fielders.findIndex((f) => f.playerId === bowlerId);
  let fielders = inn.fielders;
  if (existingBowlFieldSlot !== -1) {
    const fallback = bowlXI.find((p) => p.id !== inn.wkId && p.id !== bowlerId && !inn.fielders.some((f) => f.playerId === p.id));
    if (fallback) {
      fielders = inn.fielders.map((f, i) =>
        i === existingBowlFieldSlot ? { ...f, playerId: fallback.id, playerName: fallback.name } : f
      );
    }
  }

  const overNo = Math.floor(inn.legalBalls / 6) + 1;
  const savedOverFields = { ...(inn.savedOverFields || {}), [String(overNo)]: fielders };
  const nextInn = {
    ...inn,
    currentBowlerId: bowlerId,
    fielders,
    savedOverFields,
    turnPhase: "BOWLER_SELECT_DELIVERY"
  };
  return setActiveInnings(liveMatch, key, nextInn);
}

export function substituteMatchPlayer(liveMatch, team, outPlayerId, inPlayerId) {
  const side = resolveTeamSide(liveMatch, team);
  const xiKey = side === "A" ? "xiA" : "xiB";
  const subsKey = side === "A" ? "subsA" : "subsB";
  const usedKey = side === "A" ? "subsUsedA" : "subsUsedB";
  if ((liveMatch[usedKey] || 0) >= (liveMatch.maxSubs || 1)) {
    throw new Error("Maximum tactical substitutions used for this match.");
  }
  const subPlayer = (liveMatch[subsKey] || []).find((p) => p.id === inPlayerId);
  if (!subPlayer) throw new Error("Substitute player not found on bench.");
  const xiIdx = (liveMatch[xiKey] || []).findIndex((p) => p.id === outPlayerId);
  if (xiIdx === -1) throw new Error("Outgoing player is not in Playing XI.");

  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (inn) {
    if (inn.battingTeam === team) {
      const batEntry = inn.batters.find((b) => b.id === outPlayerId);
      if (batEntry && (batEntry.batted || batEntry.out || batEntry.balls > 0)) {
        throw new Error("Cannot substitute a batsman who has already batted.");
      }
    }
    if (inn.bowlingTeam === team) {
      const bowlEntry = inn.bowlers.find((b) => b.id === outPlayerId);
      if (bowlEntry && (bowlEntry.balls > 0 || inn.currentBowlerId === outPlayerId)) {
        throw new Error("Cannot substitute a bowler who has already bowled.");
      }
    }
  }

  const replaced = liveMatch[xiKey][xiIdx];
  const nextXI = liveMatch[xiKey].map((p, i) => (i === xiIdx ? subPlayer : p));
  const nextSubs = (liveMatch[subsKey] || []).map((p) => (p.id === inPlayerId ? replaced : p));
  let updated = {
    ...liveMatch,
    [xiKey]: nextXI,
    [subsKey]: nextSubs,
    [usedKey]: (liveMatch[usedKey] || 0) + 1
  };

  if (key && inn) {
    let batters = inn.batters;
    let bowlers = inn.bowlers;
    let fielders = inn.fielders;
    if (inn.battingTeam === team) {
      batters = batters.map((b) => (b.id === outPlayerId ? makeBatterEntry(subPlayer) : b));
    }
    if (inn.bowlingTeam === team) {
      const bIdx = bowlers.findIndex((b) => b.id === outPlayerId);
      if (bIdx !== -1) {
        bowlers = bowlers.map((b, i) => (i === bIdx ? makeBowlerEntry(subPlayer) : b));
      } else {
        bowlers = [...bowlers, makeBowlerEntry(subPlayer)];
      }
      fielders = fielders.map((f) =>
        f.playerId === outPlayerId ? { ...f, playerId: subPlayer.id, playerName: subPlayer.name } : f
      );
    }
    updated = setActiveInnings(updated, key, { ...inn, batters, bowlers, fielders });
  }
  return updated;
}

function findNearestFielder(fielders, angleDeg, targetDistPct) {
  const list = Array.isArray(fielders) ? fielders : [];
  if (list.length === 0) {
    return {
      fielder: { positionName: "Bowler/WK Chase", playerName: "Bowler/WK", angleDeg: -180, distPct: 0.2 },
      fielderLabel: "Bowler / Keeper",
      angleDiff: 90,
      distDiff: 0.8
    };
  }
  let best = list[0];
  let bestScore = Infinity;
  for (const f of list) {
    const aDiff = angleDiffDeg(f.angleDeg, angleDeg);
    const dDiff = Math.abs(f.distPct - targetDistPct) * 60;
    const score = aDiff + dDiff * 0.45;
    if (score < bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return {
    fielder: best,
    fielderLabel: best.playerName && best.playerName !== best.positionName ? `${best.playerName} (${best.positionName})` : best.positionName,
    angleDiff: angleDiffDeg(best.angleDeg, angleDeg),
    distDiff: Math.abs(best.distPct - targetDistPct)
  };
}

function calculatePhysicsOutcome({ striker, bowler, deliveryMeta, pitchX, pitchY, speedKmh, swingAmt, shotId, shotDirectionDeg, timingOffsetMs, freeHit, fielders, wkName, pitchType = "balanced", difficulty = "pro", batterPosition = null, practiceMode = false }) {
  const timing = evaluateSwingTiming(timingOffsetMs, shotId, difficulty, practiceMode);
  const pitchMeta = PITCH_TYPES.find((p) => p.id === pitchType) || PITCH_TYPES[1];
  const movementMod = deliveryMeta.id === "spin" ? pitchMeta.spinMod : pitchMeta.seamMod;
  const effectiveX = clamp(pitchX + (swingAmt + (swingAmt >= 0 ? movementMod : -movementMod)) * 0.25, -1.25, 1.25);
  const pos = batterPosition || { stance: "balanced", creaseX: 0 };
  const stanceMeta = STANCE_MAP[pos.stance] || STANCE_MAP.balanced;
  const creaseShift = Number(pos.creaseX) || 0;
  const relX = clamp(effectiveX - creaseShift * 0.45, -1.25, 1.25);
  const effectivePitchY = clamp(pitchY + stanceMeta.lengthShift, 0.1, 0.99);
  const atStumps = Math.abs(effectiveX) <= 0.25;

  // 1. Check Wide ball
  const isWideLine = effectiveX > 0.90 || effectiveX < -0.78;
  if (isWideLine && (timing.quality === "missed" || Math.abs(effectiveX) > 1.02)) {
    return {
      res: { type: "WD", batRuns: 0 },
      timing,
      dismissalText: "",
      dismissalMeta: null,
      shotZone: { label: effectiveX > 0 ? "Wide Off Side" : "Wide Down Leg", angleDeg: effectiveX > 0 ? 148 : -148, distPct: 0.24 },
      fielderChase: { fielderName: wkName || "Keeper", interceptDist: 0.28, action: "collect" }
    };
  }

  // No-ball risk
  const nbChance = speedKmh >= 145 || deliveryMeta.id === "yorker" ? 0.025 : 0.012;
  const isNoBall = Math.random() < nbChance;

  // 2. Shot compatibility
  const shot = SHOT_MAP[shotId] || SHOT_MAP.straight_drive;
  const aimedAngle = Number.isFinite(Number(shotDirectionDeg)) ? clamp(Number(shotDirectionDeg), -165, 165) : shot.angleDeg;

  let lengthFit = 1.0;
  if (effectivePitchY < shot.minLen) {
    lengthFit = Math.max(0.28, 1 - (shot.minLen - effectivePitchY) * 1.9);
  } else if (effectivePitchY > shot.maxLen) {
    lengthFit = Math.max(0.25, 1 - (effectivePitchY - shot.maxLen) * 2.1);
  }

  let lineFit = 1.0;
  if (shot.id === "cut_shot" && relX < 0.08) lineFit = 0.45;
  if ((shot.id === "sweep_shot" || shot.id === "pull_shot") && relX > 0.55) lineFit = 0.55;
  if ((shot.id === "cover_drive" || shot.id === "straight_drive") && relX < -0.35) lineFit = 0.62;

  const skillEdge = ((striker?.batSkill || 75) - (bowler?.bowlSkill || 75)) / 100;
  const speedPenalty = speedKmh >= 144 ? -0.04 : (speedKmh <= 118 || deliveryMeta.id === "spin") && timing.quality !== "perfect" ? -0.04 : 0;
  const contactScore = clamp(timing.score * 0.58 + lengthFit * 0.24 + lineFit * 0.18 + skillEdge * 0.22 + speedPenalty + pitchMeta.batMod + stanceMeta.edgeForgive, 0, 1.25);

  // 3. Beaten / Missed / Pad Deflection -> Bowled, LBW, Stumped, Hit Wicket, Edged Caught, Byes, Leg-Byes, Dot
  if (shotId === "missed_leave" || contactScore < 0.28 || (timing.score < 0.38 && Math.random() < 0.42)) {
    // Hit Wicket on very late cramped cross-bat shot
    if (!freeHit && !isNoBall && timing.quality === "very_late" && (shot.id === "pull_shot" || shot.id === "hook_shot" || shot.id === "cut_shot") && atStumps && Math.random() < 0.28) {
      return {
        res: { type: "W", batRuns: 0 },
        timing,
        dismissalText: `hit wicket b ${bowler.name}`,
        dismissalMeta: { kind: "hit_wicket", fielderName: "" },
        shotZone: { label: "Hit Wicket!", angleDeg: 180, distPct: 0.06 },
        fielderChase: { fielderName: wkName || "Keeper", interceptDist: 0.15, action: "wicket" }
      };
    }

    // Stumped when charging/missing Spin or Slower Ball
    if (!freeHit && !isNoBall && (deliveryMeta.id === "spin" || deliveryMeta.id === "slower_ball") && (shot.id === "lofted_shot" || shot.id === "slog" || shot.id === "sweep_shot") && timing.score < 0.5 && Math.random() < 0.48) {
      return {
        res: { type: "W", batRuns: 0 },
        timing,
        dismissalText: wkName ? `st †${wkName} b ${bowler.name}` : `st b ${bowler.name}`,
        dismissalMeta: { kind: "stumped", fielderName: wkName || "" },
        shotZone: { label: "Stumped!", angleDeg: 180, distPct: 0.12 },
        fielderChase: { fielderName: wkName || "Keeper", interceptDist: 0.18, action: "wicket" }
      };
    }

    if (!freeHit && !isNoBall && atStumps && pitchY >= 0.44) {
      const roll = Math.random();
      const bowledBias = pitchY >= 0.80 || pitchY <= 0.55 ? 0.58 : 0.36;
      if (roll < bowledBias) {
        return {
          res: { type: "W", batRuns: 0 },
          timing,
          dismissalText: `b ${bowler.name}`,
          dismissalMeta: { kind: "bowled", fielderName: "" },
          shotZone: { label: "Bowled! Timber!", angleDeg: 180, distPct: 0.08 },
          fielderChase: { fielderName: bowler.name, interceptDist: 0.14, action: "wicket" }
        };
      }
      return {
        res: { type: "W", batRuns: 0 },
        timing,
        dismissalText: `lbw b ${bowler.name}`,
        dismissalMeta: { kind: "lbw", fielderName: "" },
        shotZone: { label: "LBW Trapped!", angleDeg: 168, distPct: 0.10 },
        fielderChase: { fielderName: bowler.name, interceptDist: 0.16, action: "wicket" }
      };
    }

    if (!freeHit && !isNoBall && shotId !== "missed_leave" && timing.score < 0.45 && Math.random() < 0.28) {
      return {
        res: { type: "W", batRuns: 0 },
        timing,
        dismissalText: wkName ? `c †${wkName} b ${bowler.name}` : `c slip b ${bowler.name}`,
        dismissalMeta: { kind: "caught", fielderName: wkName || "" },
        shotZone: { label: "Edged Behind!", angleDeg: 145, distPct: 0.22 },
        fielderChase: { fielderName: wkName || "Keeper", interceptDist: 0.24, action: "catch" }
      };
    }

    // Authentic Leg-Byes (deflected off pad down leg) or Byes (slips past keeper on leg/swing)
    if (!isNoBall && effectiveX <= 0.05 && Math.random() < 0.22) {
      const fineLegGuard = findNearestFielder(fielders, -135, 0.82);
      const lbRuns = fineLegGuard.angleDiff > 22 && Math.random() < 0.18 ? 4 : 1;
      return {
        res: { type: "LB", batRuns: lbRuns },
        timing,
        dismissalText: "",
        shotZone: { label: lbRuns === 4 ? "Leg-Bye Boundary" : "Leg-Bye to Fine Leg", angleDeg: -135, distPct: lbRuns === 4 ? 0.94 : 0.48 },
        fielderChase: { fielderName: fineLegGuard.fielderLabel, interceptDist: 0.52, action: lbRuns === 4 ? "chase_boundary" : "stop" }
      };
    }
    if (!isNoBall && (swingAmt > 0.35 || deliveryMeta.id === "bouncer") && Math.random() < 0.12) {
      const bRuns = Math.random() < 0.22 ? 4 : 1;
      return {
        res: { type: "B", batRuns: bRuns },
        timing,
        dismissalText: "",
        shotZone: { label: bRuns === 4 ? "Byes Past Keeper!" : "Bye Run", angleDeg: 156, distPct: bRuns === 4 ? 0.94 : 0.45 },
        fielderChase: { fielderName: wkName || "Keeper", interceptDist: 0.35, action: "collect" }
      };
    }

    return {
      res: { type: isNoBall ? "NB" : "RUN", batRuns: 0 },
      timing,
      dismissalText: "",
      shotZone: { label: "Beaten / Dot Ball", angleDeg: aimedAngle, distPct: 0.15 },
      fielderChase: { fielderName: wkName || "Keeper", interceptDist: 0.22, action: "collect" }
    };
  }

  // 4. Bat Contact -> Evaluate against LIVE CUSTOM FIELDERS!
  const timingAngleShift =
    timing.quality === "early" ? -12 : timing.quality === "very_early" ? -24 : timing.quality === "late" ? 14 : timing.quality === "very_late" ? 26 : 0;
  const finalAngle = clamp(aimedAngle + timingAngleShift + Math.round((Math.random() - 0.5) * 8), -170, 170);

  const shotPowerBase =
    shot.id === "defend"
      ? 0.28
      : shot.id === "slog" || shot.id === "hook_shot"
        ? 0.98
        : shot.id === "lofted_shot" || shot.id === "pull_shot"
          ? 0.90
          : 0.78;

  const actualPower = clamp(shotPowerBase * (0.42 + timing.score * 0.58) * (0.55 + lengthFit * 0.45) + skillEdge * 0.18 + stanceMeta.powerBonus, 0.12, 1.18);
  const estDist = clamp(actualPower * 0.96, 0.15, 1.05);
  const { fielder, fielderLabel, angleDiff } = findNearestFielder(fielders, finalAngle, estDist);
  const aerial = shot.loft || timing.quality === "very_early" || timing.quality === "very_late" || (timing.score < 0.7 && lengthFit < 0.6);

  if (shot.id === "defend") {
    const r = timing.score >= 0.95 && angleDiff > 16 ? (Math.random() < 0.35 ? 2 : 1) : timing.score >= 0.6 ? (Math.random() < 0.45 ? 1 : 0) : 0;
    return {
      res: { type: isNoBall ? "NB" : "RUN", batRuns: r },
      timing,
      dismissalText: "",
      shotZone: { label: shot.zone, angleDeg: finalAngle, distPct: 0.22 + r * 0.1 },
      fielderChase: { fielderName: fielderLabel, interceptDist: 0.28 + r * 0.1, action: "stop" }
    };
  }

  // Lofted SIX: clears deep boundary riders
  if (shot.loft && timing.quality === "perfect" && actualPower >= 0.86 && (angleDiff > 11 || actualPower >= 0.95)) {
    return {
      res: { type: isNoBall ? "NB" : "RUN", batRuns: 6 },
      timing,
      dismissalText: "",
      shotZone: { label: `${shot.zone} SIX!`, angleDeg: finalAngle, distPct: 1.02 },
      fielderChase: { fielderName: fielderLabel, interceptDist: 0.96, action: "watch_six" }
    };
  }

  // Catch chance directly driven by custom fielder proximity!
  if (aerial && angleDiff <= 15 && estDist >= 0.30 && estDist <= 0.96 && Math.abs(fielder.distPct - estDist) <= 0.32) {
    const catchProb = timing.quality === "perfect" ? 0.15 : timing.score >= 0.6 ? 0.42 : 0.76;
    if (!freeHit && !isNoBall && Math.random() < catchProb) {
      const fName = fielder.playerName || fielder.positionName;
      return {
        res: { type: "W", batRuns: 0 },
        timing,
        dismissalText: `c ${fName} b ${bowler.name}`,
        dismissalMeta: { kind: "caught", fielderName: fName },
        shotZone: { label: `Caught at ${fielder.positionName}`, angleDeg: fielder.angleDeg, distPct: fielder.distPct },
        fielderChase: { fielderName: fielderLabel, interceptDist: fielder.distPct, action: "catch" }
      };
    }
  }

  // Boundary FOUR: splits custom fielder gaps (or beats inner ring when deep boundary is open!)
  const deepFenceUnprotected = fielder.distPct <= INNER_CIRCLE_RADIUS && actualPower >= 0.74;
  if (actualPower >= 0.72 && (angleDiff >= 13 || deepFenceUnprotected || (timing.quality === "perfect" && actualPower >= 0.84))) {
    return {
      res: { type: isNoBall ? "NB" : "RUN", batRuns: 4 },
      timing,
      dismissalText: "",
      dismissalMeta: null,
      shotZone: { label: `${shot.zone} Boundary`, angleDeg: finalAngle, distPct: 0.95 },
      fielderChase: { fielderName: fielderLabel, interceptDist: 0.91, action: "chase_boundary" }
    };
  }

  let runs = 1;
  if (actualPower >= 0.68 && fielder.distPct > 0.65) runs = Math.random() < 0.25 ? 3 : 2;
  else if (actualPower >= 0.50) runs = Math.random() < 0.35 ? 2 : 1;
  else runs = angleDiff <= 9 ? 0 : 1;

  if (!isNoBall && runs >= 2 && timing.score < 0.66 && Math.random() < 0.08) {
    const fName = fielder.playerName || fielder.positionName;
    return {
      res: { type: "W", batRuns: 0 },
      timing,
      dismissalText: `run out (${fName})`,
      dismissalMeta: { kind: "run_out", fielderName: fName },
      shotZone: { label: `Run Out Throw (${fielder.positionName})`, angleDeg: finalAngle, distPct: estDist },
      fielderChase: { fielderName: fielderLabel, interceptDist: estDist, action: "throw_runout" }
    };
  }

  return {
    res: { type: isNoBall ? "NB" : "RUN", batRuns: runs },
    timing,
    dismissalText: "",
    dismissalMeta: null,
    shotZone: { label: shot.zone, angleDeg: finalAngle, distPct: clamp(estDist, 0.25, 0.78) },
    fielderChase: { fielderName: fielderLabel, interceptDist: clamp(estDist, 0.25, 0.78), action: "stop" }
  };
}

function buildBallNarrative(bowler, batter, deliveryMeta, pitchDesc, speedKmh, shotId, timingLabel, res, dismissalText) {
  const dLabel = deliveryMeta?.label || "Good Length";
  const sLabel = shotId === "missed_leave" ? "Missed / Left" : SHOT_MAP[shotId]?.label || "Drive";
  const prefix = `${bowler.name} (${speedKmh} km/h ${dLabel}, ${pitchDesc}) to ${batter.name}`;

  if (res.type === "WD") {
    return { badge: "WD", isWicket: false, isBoundary: false, text: `${prefix}: WIDE! Strays outside the tramline (+1).` };
  }
  if (res.type === "B") {
    return { badge: `${res.batRuns}B`, isWicket: false, isBoundary: res.batRuns >= 4, text: `${prefix}: BYES! Beat keeper for ${res.batRuns} run${res.batRuns > 1 ? "s" : ""}.` };
  }
  if (res.type === "LB") {
    return { badge: `${res.batRuns}LB`, isWicket: false, isBoundary: res.batRuns >= 4, text: `${prefix}: LEG-BYE! Off the pads for ${res.batRuns} run${res.batRuns > 1 ? "s" : ""}.` };
  }
  if (res.type === "NB") {
    return {
      badge: res.batRuns > 0 ? `NB+${res.batRuns}` : "NB",
      isWicket: false,
      isBoundary: res.batRuns >= 4,
      text: `${prefix}: NO-BALL! [${timingLabel}] ${sLabel}${res.batRuns ? ` scores ${res.batRuns}` : ""}! Free Hit next.`
    };
  }
  if (res.type === "W") {
    return { badge: "W", isWicket: true, isBoundary: false, text: `${prefix}: OUT! [${timingLabel}] ${sLabel} — ${dismissalText}` };
  }
  const r = res.batRuns;
  if (r === 6) return { badge: "6", isWicket: false, isBoundary: true, text: `${prefix}: SIX! [${timingLabel}] Cracking ${sLabel} clears the ropes!` };
  if (r === 4) return { badge: "4", isWicket: false, isBoundary: true, text: `${prefix}: FOUR! [${timingLabel}] ${sLabel} pierces the field!` };
  if (r === 0) return { badge: "0", isWicket: false, isBoundary: false, text: `${prefix}: Dot ball (${sLabel} · ${timingLabel}).` };
  return { badge: String(r), isWicket: false, isBoundary: false, text: `${prefix}: ${r} run${r > 1 ? "s" : ""} (${sLabel} · ${timingLabel}).` };
}

export function submitBowlingDelivery(liveMatch, deliveryInput, seq = null) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase !== "BOWLER_SELECT_DELIVERY") {
    throw new Error("Wait for the current delivery sequence to finish.");
  }

  const opts = typeof deliveryInput === "string" ? { delivery: deliveryInput } : deliveryInput || {};
  const checkSeq = opts.seq !== undefined ? opts.seq : seq;
  if (checkSeq !== null && checkSeq !== undefined && checkSeq !== inn.ballSeq) {
    throw new Error("Out-of-sequence bowling submission ignored.");
  }

  const dMeta = DELIVERY_MAP[opts.delivery];
  if (!dMeta) throw new Error("Invalid bowling delivery selection.");
  if (!inn.currentBowlerId) throw new Error("Select a bowler first.");

  validateFieldSetup(inn.fielders, inn.legalBalls, inn.maxOvers);

  const pitchX = clamp(opts.pitchX !== undefined ? Number(opts.pitchX) : dMeta.defaultX, -1.0, 1.0);
  const pitchY = clamp(opts.pitchY !== undefined ? Number(opts.pitchY) : dMeta.defaultY, 0.14, 0.95);
  const rawSpeed = opts.speedKmh !== undefined ? Number(opts.speedKmh) : dMeta.defaultSpeed;
  const speedKmh =
    dMeta.id === "spin"
      ? clamp(rawSpeed, 78, 105)
      : dMeta.id === "slower_ball"
        ? clamp(rawSpeed, 105, 124)
        : clamp(rawSpeed, 108, 152);
  const swingAmt = clamp(opts.swingAmt !== undefined ? Number(opts.swingAmt) : dMeta.defaultSwing, -0.8, 0.8);
  const timing = calcDeliveryApproachMs(dMeta.id, speedKmh, Boolean(liveMatch.practiceMode));
  const pitchMeta = PITCH_TYPES.find((p) => p.id === liveMatch.pitchType) || PITCH_TYPES[1];
  const bounceHeight = clamp(dMeta.bounceHeight + pitchMeta.bounceMod, 0.12, 0.98);

  const nextInn = {
    ...inn,
    turnPhase: "BATTER_SELECT_SHOT",
    pendingDelivery: {
      seq: inn.ballSeq,
      bowlerId: inn.currentBowlerId,
      delivery: dMeta.id,
      pitchX,
      pitchY,
      speedKmh,
      swingAmt,
      bounceHeight,
      pitchDesc: describePitchTarget(pitchX, pitchY),
      runUpMs: timing.runUpMs,
      flightMs: timing.flightMs,
      idealHitMs: timing.idealHitMs,
      startedAt: Date.now()
    },
    pendingPlay: null
  };
  return setActiveInnings(liveMatch, key, nextInn);
}

export function submitBattingShot(liveMatch, shotInput, seq = null) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) throw new Error("No active innings.");
  if (inn.turnPhase !== "BATTER_SELECT_SHOT" || !inn.pendingDelivery) {
    throw new Error("Bowler must deliver the ball before batting.");
  }

  const opts = typeof shotInput === "string" ? { shot: shotInput } : shotInput || {};
  const checkSeq = opts.seq !== undefined ? opts.seq : seq;
  if (checkSeq !== null && checkSeq !== undefined && checkSeq !== inn.ballSeq) {
    throw new Error("Out-of-sequence batting action ignored.");
  }

  const shotId = opts.shot || "straight_drive";
  if (shotId !== "missed_leave" && !SHOT_MAP[shotId]) {
    throw new Error("Invalid batting shot selection.");
  }

  const striker = inn.batters[inn.strikerIndex];
  const bowler = inn.bowlers.find((b) => b.id === inn.currentBowlerId) || inn.bowlers[0];
  if (!striker || !bowler) throw new Error("Active striker or bowler missing.");

  const pd = inn.pendingDelivery;
  const dMeta = DELIVERY_MAP[pd.delivery] || DELIVERY_MAP.good_length;
  const bowlXI = inn.bowlingTeam === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
  const wkName = bowlXI.find((p) => p.id === inn.wkId)?.name || "";
  const pdFlightMs = pd.flightMs || 2420;
  const ballDistanceM =
    opts.ballDistanceM !== undefined
      ? clamp(Number(opts.ballDistanceM), -6, 22)
      : opts.timingOffsetMs !== undefined
        ? Number((20.12 * (-Number(opts.timingOffsetMs) / Math.max(1, pdFlightMs))).toFixed(1))
        : 0;
  const timingOffsetMs =
    opts.timingOffsetMs !== undefined
      ? clamp(Number(opts.timingOffsetMs), -3800, 1200)
      : opts.ballDistanceM !== undefined
        ? Math.round(-(clamp(Number(opts.ballDistanceM), -6, 22) / 20.12) * pdFlightMs)
        : 0;

  const calc = calculatePhysicsOutcome({
    striker,
    bowler,
    deliveryMeta: dMeta,
    pitchX: pd.pitchX,
    pitchY: pd.pitchY,
    speedKmh: pd.speedKmh,
    swingAmt: pd.swingAmt,
    shotId,
    shotDirectionDeg: opts.shotDirectionDeg,
    timingOffsetMs,
    freeHit: inn.freeHit,
    fielders: inn.fielders,
    wkName,
    pitchType: liveMatch.pitchType || "balanced",
    difficulty: liveMatch.difficulty || "pro",
    batterPosition: inn.batterPosition,
    practiceMode: Boolean(liveMatch.practiceMode)
  });

  const missedStumpsOrPad =
    shotId === "missed_leave" ||
    calc.res.type === "B" ||
    calc.res.type === "LB" ||
    calc.res.type === "WD" ||
    (calc.res.type === "W" && ["bowled", "lbw", "stumped"].includes(calc.dismissalMeta?.kind)) ||
    calc.shotZone?.label === "Beaten / Dot Ball";

  const nextInn = {
    ...inn,
    turnPhase: "BALL_IN_PLAY",
    pendingPlay: {
      seq: inn.ballSeq,
      bowlerId: bowler.id,
      batterId: striker.id,
      delivery: pd.delivery,
      pitchX: pd.pitchX,
      pitchY: pd.pitchY,
      speedKmh: pd.speedKmh,
      swingAmt: pd.swingAmt,
      bounceHeight: pd.bounceHeight || dMeta.bounceHeight,
      batterPosition: inn.batterPosition || { stance: "balanced", creaseX: 0 },
      runUpMs: pd.runUpMs || 1100,
      flightMs: pdFlightMs,
      idealHitMs: pd.idealHitMs || 3520,
      pitchDesc: pd.pitchDesc,
      shot: shotId,
      timingOffsetMs,
      ballDistanceM: Number(ballDistanceM.toFixed(1)),
      batContact: !missedStumpsOrPad,
      timingQuality: calc.timing.quality,
      timingCategory: calc.timing.category,
      timingLabel: calc.timing.label,
      shotZone: calc.shotZone,
      fielderChase: calc.fielderChase,
      res: calc.res,
      dismissalText: calc.dismissalText,
      dismissalMeta: calc.dismissalMeta || null,
      durationMs: 1700,
      startedAt: Date.now()
    }
  };
  return setActiveInnings(liveMatch, key, nextInn);
}

function computeMatchPotm(liveMatch) {
  const scores = new Map();
  const addPts = (name, team, pts, summary) => {
    const cur = scores.get(name) || { name, team, pts: 0, summary };
    cur.pts += pts;
    cur.summary = summary;
    scores.set(name, cur);
  };

  for (const inn of [liveMatch.innings1, liveMatch.innings2].filter(Boolean)) {
    for (const b of inn.batters) {
      if (b.runs > 0) {
        const winBonus = inn.battingTeam === liveMatch.winner ? 12 : 0;
        addPts(b.name, inn.battingTeam, b.runs + b.fours + b.sixes * 2 + winBonus, `${b.name} (${b.runs} off ${b.balls})`);
      }
    }
    for (const bw of inn.bowlers) {
      if (bw.wickets > 0) {
        const winBonus = inn.bowlingTeam === liveMatch.winner ? 12 : 0;
        const pts = bw.wickets * 24 + winBonus - Math.round(bw.runs * 0.2);
        const existing = scores.get(bw.name);
        if (!existing || pts > existing.pts) {
          addPts(bw.name, inn.bowlingTeam, pts, `${bw.name} (${bw.wickets}/${bw.runs})`);
        }
      }
    }
  }

  let best = null;
  for (const item of scores.values()) {
    if (!best || item.pts > best.pts) best = item;
  }
  return best?.summary || `${TEAM_META[liveMatch.winner]?.code || liveMatch.winner} Star`;
}

export function summarizeInnings(inn) {
  if (!inn) return null;
  const topBatters = [...inn.batters]
    .filter((b) => b.balls > 0 || b.runs > 0)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 2)
    .map((b) => ({ name: b.name, runs: b.runs, balls: b.balls }));
  const topBowlers = [...inn.bowlers]
    .filter((b) => b.balls > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .slice(0, 2)
    .map((b) => ({ name: b.name, wickets: b.wickets, runs: b.runs }));
  const isAllOut = inn.wickets >= (inn.maxWickets || 10);
  return {
    ...inn,
    overs: ballsToOvers(inn.legalBalls),
    isAllOut,
    endReason: isAllOut
      ? `ALL OUT (${inn.wickets}/${inn.maxWickets} wkts)`
      : inn.legalBalls >= inn.maxOvers * 6
        ? "Overs Completed"
        : "Target Chased",
    topBatters,
    topBowlers
  };
}

export function completeBallDelivery(liveMatch, seq = null) {
  const key = getActiveInningsKey(liveMatch);
  const inn = getActiveInnings(liveMatch);
  if (!key || !inn) return liveMatch;
  if (inn.turnPhase !== "BALL_IN_PLAY" || !inn.pendingPlay) {
    return liveMatch;
  }
  if (seq !== null && seq !== undefined && inn.pendingPlay.seq !== seq) {
    return liveMatch;
  }

  const play = inn.pendingPlay;
  const { res, delivery, pitchDesc, speedKmh, shot, timingLabel, dismissalText, shotZone } = play;
  const dMeta = DELIVERY_MAP[delivery] || DELIVERY_MAP.good_length;

  const bowlers = inn.bowlers.map((b) => ({ ...b }));
  const batters = inn.batters.map((b) => ({ ...b }));
  const bowler = bowlers.find((b) => b.id === play.bowlerId) || bowlers[0];
  let strikerIndex = inn.strikerIndex;
  let nonStrikerIndex = inn.nonStrikerIndex;
  const striker = batters[strikerIndex];

  let runs = inn.runs;
  let wickets = inn.wickets;
  let legalBalls = inn.legalBalls;
  const extras = {
    wides: inn.extras?.wides || 0,
    noBalls: inn.extras?.noBalls || 0,
    byes: inn.extras?.byes || 0,
    legByes: inn.extras?.legByes || 0,
    total: inn.extras?.total || 0
  };
  let freeHit = inn.freeHit;
  let thisOver =
    inn.legalBalls % 6 === 0 && inn.thisOver.length > 0 && !inn.thisOver.every((x) => x === "WD" || x === "NB")
      ? []
      : [...inn.thisOver];
  const fallOfWickets = [...inn.fallOfWickets];

  if (res.type === "WD") {
    runs += 1;
    extras.wides += 1;
    extras.total += 1;
    bowler.runs += 1;
    bowler.wides += 1;
  } else if (res.type === "B") {
    legalBalls += 1;
    runs += res.batRuns;
    extras.byes += res.batRuns;
    extras.total += res.batRuns;
    striker.balls += 1;
    bowler.balls += 1; // Byes not charged to bowler
    freeHit = false;
    if (res.batRuns % 2 === 1) [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
  } else if (res.type === "LB") {
    legalBalls += 1;
    runs += res.batRuns;
    extras.legByes += res.batRuns;
    extras.total += res.batRuns;
    striker.balls += 1;
    bowler.balls += 1; // Leg-Byes not charged to bowler
    freeHit = false;
    if (res.batRuns % 2 === 1) [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
  } else if (res.type === "NB") {
    const totalNb = 1 + res.batRuns;
    runs += totalNb;
    extras.noBalls += 1;
    extras.total += 1;
    striker.runs += res.batRuns;
    if (res.batRuns === 4) striker.fours += 1;
    if (res.batRuns === 6) striker.sixes += 1;
    bowler.runs += totalNb;
    bowler.noBalls += 1;
    freeHit = true;
    if (res.batRuns % 2 === 1) [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
  } else if (res.type === "W") {
    legalBalls += 1;
    striker.balls += 1;
    striker.out = true;
    striker.dismissal = dismissalText || `b ${bowler.name}`;
    bowler.balls += 1;
    if (!dismissalText.startsWith("run out")) bowler.wickets += 1;
    wickets += 1;
    freeHit = false;
    fallOfWickets.push({
      wicketNo: wickets,
      runs,
      overs: ballsToOvers(legalBalls),
      batterName: striker.name,
      bowlerName: bowler.name,
      dismissalText: striker.dismissal,
      dismissalKind: play.dismissalMeta?.kind || "bowled",
      fielderName: play.dismissalMeta?.fielderName || ""
    });
  } else {
    const r = res.batRuns;
    legalBalls += 1;
    runs += r;
    striker.balls += 1;
    striker.runs += r;
    if (r === 4) striker.fours += 1;
    if (r === 6) striker.sixes += 1;
    bowler.balls += 1;
    bowler.runs += r;
    freeHit = false;
    if (r % 2 === 1) [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
  }

  const narrative = buildBallNarrative(bowler, striker, dMeta, pitchDesc || "Good Length", speedKmh || 136, shot, timingLabel || "Timed", res, dismissalText);
  thisOver.push(narrative.badge);
  const overStr = ballsToOvers(legalBalls);
  const commentary = [
    { over: overStr, badge: narrative.badge, isWicket: narrative.isWicket, isBoundary: narrative.isBoundary, text: narrative.text },
    ...inn.commentary
  ].slice(0, 40);

  const target =
    key === "innings2"
      ? liveMatch.target
      : key === "superOver2"
        ? liveMatch.superOver?.target
        : null;

  const inningsEnded =
    wickets >= inn.maxWickets ||
    legalBalls >= inn.maxOvers * 6 ||
    (target !== null && runs >= target);

  const isLegal = res.type !== "WD" && res.type !== "NB";
  const overEnded = isLegal && legalBalls > 0 && legalBalls % 6 === 0;
  let lastOverBowlerId = inn.lastOverBowlerId;
  let currentBowlerId = bowler.id;
  let pendingOverEnd = false;
  let nextTurnPhase = "BOWLER_SELECT_DELIVERY";

  if (!inningsEnded) {
    if (res.type === "W" && wickets < inn.maxWickets) {
      strikerIndex = null;
      pendingOverEnd = overEnded;
      if (overEnded) lastOverBowlerId = bowler.id;
      nextTurnPhase = "NEED_NEXT_BATTER";
    } else if (overEnded) {
      [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
      lastOverBowlerId = bowler.id;
      currentBowlerId = null;
      nextTurnPhase = "SELECT_BOWLER";
    }
  } else {
    nextTurnPhase = "COMPLETED";
  }

  const replayFrame = {
    seq: play.seq,
    over: overStr,
    badge: narrative.badge,
    isWicket: narrative.isWicket,
    isBoundary: narrative.isBoundary,
    delivery,
    pitchX: play.pitchX ?? 0.2,
    pitchY: play.pitchY ?? 0.6,
    speedKmh: play.speedKmh || 136,
    swingAmt: play.swingAmt || 0,
    bounceHeight: play.bounceHeight || 0.45,
    runUpMs: play.runUpMs || 950,
    flightMs: play.flightMs || 1480,
    idealHitMs: play.idealHitMs || 2430,
    shot,
    shotZone,
    timingLabel: timingLabel || "",
    bowlerName: bowler.name,
    batterName: striker.name,
    dismissalKind: play.dismissalMeta?.kind || "",
    text: narrative.text
  };
  const highlights =
    narrative.isBoundary || narrative.isWicket
      ? [replayFrame, ...(inn.highlights || [])].slice(0, 15)
      : inn.highlights || [];

  const nextInn = {
    ...inn,
    runs,
    wickets,
    legalBalls,
    extras,
    strikerIndex,
    nonStrikerIndex,
    currentBowlerId,
    lastOverBowlerId,
    pendingOverEnd,
    freeHit,
    turnPhase: nextTurnPhase,
    ballSeq: inn.ballSeq + 1,
    pendingDelivery: null,
    pendingPlay: null,
    lastReplay: replayFrame,
    highlights,
    lastCompletedBall: {
      seq: play.seq,
      badge: narrative.badge,
      batRuns: res.type === "RUN" || res.type === "NB" ? res.batRuns : 0,
      isWicket: narrative.isWicket,
      isBoundary: narrative.isBoundary,
      delivery,
      shot,
      timingCategory: play.timingCategory || "PERFECT",
      timingLabel: timingLabel || "",
      ballDistanceM: play.ballDistanceM ?? 0,
      batContact: play.batContact ?? true,
      shotZone,
      text: narrative.text
    },
    thisOver,
    batters,
    bowlers,
    fallOfWickets,
    commentary
  };

  if (!inningsEnded) {
    return setActiveInnings(liveMatch, key, nextInn);
  }

  if (key === "innings1") {
    return {
      ...liveMatch,
      innings1: summarizeInnings(nextInn),
      target: nextInn.runs + 1,
      phase: "inningsBreak"
    };
  }

  if (key === "innings2") {
    const fin2 = summarizeInnings(nextInn);
    if (fin2.runs >= liveMatch.target) {
      const winner = fin2.battingTeam;
      const loser = fin2.bowlingTeam;
      const wktsLeft = Math.max(1, (fin2.maxWickets || 10) - fin2.wickets);
      const updated = {
        ...liveMatch,
        innings2: fin2,
        phase: "completed",
        status: "completed",
        winner,
        loser,
        margin: `${TEAM_META[winner]?.code || winner} won by ${wktsLeft} wicket${wktsLeft === 1 ? "" : "s"}`
      };
      return { ...updated, pom: computeMatchPotm(updated) };
    }
    if (fin2.runs < liveMatch.target - 1) {
      const winner = liveMatch.innings1.battingTeam;
      const loser = fin2.battingTeam;
      const updated = {
        ...liveMatch,
        innings2: fin2,
        phase: "completed",
        status: "completed",
        winner,
        loser,
        margin: `${TEAM_META[winner]?.code || winner} won by ${liveMatch.target - 1 - fin2.runs} runs`
      };
      return { ...updated, pom: computeMatchPotm(updated) };
    }

    const soBatFirst = fin2.battingTeam;
    const soBowlFirst = fin2.bowlingTeam;
    const soBatXI = soBatFirst === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
    const soBowlXI = soBowlFirst === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
    const soWk = soBowlFirst === liveMatch.teamA ? liveMatch.wkA : liveMatch.wkB;
    return {
      ...liveMatch,
      innings2: fin2,
      phase: "superOver1",
      superOver: {
        target: null,
        innings1: createInningsState(soBatFirst, soBowlFirst, soBatXI, soBowlXI, 1, 2, soWk),
        innings2: null
      }
    };
  }

  if (key === "superOver1") {
    return {
      ...liveMatch,
      phase: "superOverBreak",
      superOver: {
        ...liveMatch.superOver,
        innings1: summarizeInnings(nextInn),
        target: nextInn.runs + 1
      }
    };
  }

  const so1 = liveMatch.superOver.innings1;
  const so2 = summarizeInnings(nextInn);
  let winner;
  let loser;
  let margin;
  if (so2.runs >= liveMatch.superOver.target) {
    winner = so2.battingTeam;
    loser = so2.bowlingTeam;
    margin = `${TEAM_META[winner]?.code || winner} won via Super Over (${so2.runs}/${so2.wickets} vs ${so1.runs}/${so1.wickets})`;
  } else if (so2.runs < so1.runs) {
    winner = so1.battingTeam;
    loser = so2.battingTeam;
    margin = `${TEAM_META[winner]?.code || winner} won via Super Over (${so1.runs}/${so1.wickets} vs ${so2.runs}/${so2.wickets})`;
  } else {
    const b1 = liveMatch.innings1.batters.reduce((s, b) => s + b.fours + b.sixes, 0);
    const b2 = liveMatch.innings2.batters.reduce((s, b) => s + b.fours + b.sixes, 0);
    winner = b2 >= b1 ? so2.battingTeam : so1.battingTeam;
    loser = winner === liveMatch.teamA ? liveMatch.teamB : liveMatch.teamA;
    margin = `${TEAM_META[winner]?.code || winner} won on Super Over boundary count`;
  }
  const updated = {
    ...liveMatch,
    phase: "completed",
    status: "completed",
    superOver: { ...liveMatch.superOver, innings2: so2 },
    winner,
    loser,
    margin
  };
  return { ...updated, pom: computeMatchPotm(updated) };
}

export function startSecondInnings(liveMatch) {
  if (liveMatch.phase === "inningsBreak") {
    const batSecond = liveMatch.innings1.bowlingTeam;
    const bowlSecond = liveMatch.innings1.battingTeam;
    const batXI = batSecond === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
    const bowlXI = bowlSecond === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
    const bowlWk = bowlSecond === liveMatch.teamA ? liveMatch.wkA : liveMatch.wkB;
    return {
      ...liveMatch,
      phase: "innings2",
      innings2: createInningsState(batSecond, bowlSecond, batXI, bowlXI, liveMatch.maxOvers || 20, 10, bowlWk)
    };
  }
  if (liveMatch.phase === "superOverBreak") {
    const soBat2 = liveMatch.superOver.innings1.bowlingTeam;
    const soBowl2 = liveMatch.superOver.innings1.battingTeam;
    const batXI = soBat2 === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
    const bowlXI = soBowl2 === liveMatch.teamA ? liveMatch.xiA : liveMatch.xiB;
    const bowlWk = soBowl2 === liveMatch.teamA ? liveMatch.wkA : liveMatch.wkB;
    return {
      ...liveMatch,
      phase: "superOver2",
      superOver: {
        ...liveMatch.superOver,
        innings2: createInningsState(soBat2, soBowl2, batXI, bowlXI, 1, 2, bowlWk)
      }
    };
  }
  return liveMatch;
}

export function stepAITurnOnce(liveMatch) {
  const inn = getActiveInnings(liveMatch);
  if (!inn) return liveMatch;
  if (inn.turnPhase === "SELECT_OPENERS") {
    return confirmOpeners(liveMatch, inn.batters[0].id, inn.batters[1].id);
  }
  if (inn.turnPhase === "NEED_NEXT_BATTER") {
    const nextB = inn.batters.find((b) => !b.out && !b.batted);
    return nextB ? selectNextBatter(liveMatch, nextB.id) : liveMatch;
  }
  if (inn.turnPhase === "SELECT_BOWLER") {
    const maxBalls = getMaxBowlerOvers(inn.maxOvers, inn.bowlers.length) * 6;
    const elig = inn.bowlers.filter((b) => b.balls < maxBalls && b.id !== inn.lastOverBowlerId);
    const chosen = elig.length ? elig[0] : inn.bowlers.find((b) => b.balls < maxBalls) || inn.bowlers[0];
    return setActiveBowler(liveMatch, chosen.id);
  }
  if (inn.turnPhase === "BOWLER_SELECT_DELIVERY") {
    const dMeta = DELIVERY_OPTIONS[Math.floor(Math.random() * DELIVERY_OPTIONS.length)];
    return submitBowlingDelivery(liveMatch, {
      delivery: dMeta.id,
      pitchX: clamp(dMeta.defaultX + (Math.random() - 0.5) * 0.2, -0.7, 0.7),
      pitchY: clamp(dMeta.defaultY + (Math.random() - 0.5) * 0.08, 0.16, 0.93),
      speedKmh: dMeta.defaultSpeed,
      swingAmt: dMeta.defaultSwing,
      seq: inn.ballSeq
    });
  }
  if (inn.turnPhase === "BATTER_SELECT_SHOT") {
    const striker = inn.batters[inn.strikerIndex];
    const pool = striker?.role === "Bowler" ? ["defend", "straight_drive", "pull_shot"] : SHOT_OPTIONS.map((s) => s.id);
    const shotId = pool[Math.floor(Math.random() * pool.length)];
    const timingOffsetMs = Math.round((Math.random() - 0.5) * 320);
    return submitBattingShot(liveMatch, { shot: shotId, timingOffsetMs, seq: inn.ballSeq });
  }
  if (inn.turnPhase === "BALL_IN_PLAY") {
    return completeBallDelivery(liveMatch, inn.pendingPlay?.seq);
  }
  return liveMatch;
}

export function playFullMatchBallByBall(match, room, maxOvers = 20) {
  let state = createLiveMatch(match, room, maxOvers);
  state = confirmMatchOvers(state, maxOvers);
  state = confirmTeamXI(state, state.teamA);
  state = confirmTeamXI(state, state.teamB);
  state = flipTossCoin(state);
  state = applyTossDecision(state, Math.random() < 0.5 ? "bat" : "bowl");

  let guard = 0;
  while (state.phase !== "completed" && guard < 1500) {
    if (state.phase === "inningsBreak" || state.phase === "superOverBreak") {
      state = startSecondInnings(state);
    } else {
      state = stepAITurnOnce(state);
    }
    guard++;
  }
  return state;
}
