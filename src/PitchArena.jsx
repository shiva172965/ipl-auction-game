import React, { useEffect, useRef, useState } from "react";
import { DEFAULT_FIELDERS, DELIVERY_OPTIONS, describePitchTarget, getTimingThresholds, inferFieldPositionName, INNER_CIRCLE_RADIUS, SHOT_OPTIONS } from "./cricketEngine";
import { TEAM_META } from "./players";

const DELIVERY_BY_ID = Object.fromEntries(DELIVERY_OPTIONS.map((d) => [d.id, d]));
const SHOT_BY_ID = Object.fromEntries(SHOT_OPTIONS.map((s) => [s.id, s]));

const CX = 180;
const BOWL_Y = 88;
const BAT_Y = 192;

function toFieldXY(angleDeg, distPct, centerY = 148, rxMax = 154, ryMax = 112) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: Math.max(18, Math.min(342, CX + Math.cos(rad) * distPct * rxMax)),
    y: Math.max(14, Math.min(256, centerY + Math.sin(rad) * distPct * ryMax))
  };
}

function xyToPolar(svgX, svgY, centerY = 148, rxMax = 154, ryMax = 112) {
  const dx = (svgX - CX) / rxMax;
  const dy = (svgY - centerY) / ryMax;
  const distPct = Math.max(0.2, Math.min(0.94, Math.hypot(dx, dy)));
  let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (angleDeg > 180) angleDeg -= 360;
  return { angleDeg: Math.round(angleDeg), distPct: Number(distPct.toFixed(2)) };
}

function posShortCode(name = "") {
  const map = {
    Slip: "SL",
    Gully: "GU",
    Point: "PT",
    Cover: "CV",
    "Extra Cover": "EC",
    "Mid-Off": "MO",
    "Mid-On": "MN",
    "Mid-Wicket": "MW",
    "Square Leg": "SQ",
    "Fine Leg": "FL",
    "Third Man": "3M",
    "Long-Off": "LO",
    "Long-On": "LN",
    "Deep Mid-Wicket": "DW",
    "Deep Cover": "DC"
  };
  return map[name] || name.slice(0, 2).toUpperCase();
}

export default function PitchArena({
  inn,
  camera = "broadcast",
  onChangeCamera,
  fieldEditMode = false,
  selectedFieldSlot = null,
  onSelectFieldSlot,
  onDropFielder,
  canBowlControl,
  canBatControl,
  selectedPitchSpot,
  onPickPitchSpot,
  selectedShotAngle,
  approachClockRef,
  onApproachMiss,
  stadium = "wankhede",
  dayNight = "night",
  difficulty = "pro",
  practiceMode = false,
  replayFrame = null,
  replaySlowMo = false,
  onReplayFinished
}) {
  const svgRef = useRef(null);
  const missFiredRef = useRef(null);
  const [draggingSlot, setDraggingSlot] = useState(null);
  const [dragPos, setDragPos] = useState(null);
  const [replayStage, setReplayStage] = useState(null); // null | "approach" | "ground" | "done"
  const [animState, setAnimState] = useState({
    bowlerY: 60,
    ballX: CX,
    ballY: BOWL_Y,
    ballZ: 4,
    ballR: 4.5,
    showBall: true,
    released: false,
    bounced: false,
    ballDistM: 20.1,
    progressPct: 0,
    timingDiffMs: -2420,
    fielderIdx: -1,
    fielderX: 0,
    fielderY: 0,
    playBallX: CX,
    playBallY: BAT_Y,
    runnerOffsetY: 0
  });

  const turn = inn?.turnPhase;
  const pd = inn?.pendingDelivery;
  const pendingPlay = inn?.pendingPlay;
  const lastBall = inn?.lastCompletedBall;
  const fielders = Array.isArray(inn?.fielders) ? inn.fielders : [];

  const isReplaying = Boolean(replayFrame);
  const effTurn = isReplaying ? (replayStage === "ground" ? "BALL_IN_PLAY" : "BATTER_SELECT_SHOT") : turn;
  const effPd = isReplaying ? replayFrame : pd;
  const effPendingPlay = isReplaying ? replayFrame : pendingPlay;

  // Non-blocking Local Slow-Mo / Standard Match Replay Playback
  useEffect(() => {
    if (!replayFrame) {
      setReplayStage(null);
      return;
    }
    const mult = replaySlowMo ? 2.2 : 1.0;
    const runUpMs = (replayFrame.runUpMs || 950) * 0.65 * mult;
    const flightMs = (replayFrame.flightMs || 1480) * 0.75 * mult;
    const approachTotal = runUpMs + flightMs;
    const groundDur = 1100 * mult;
    const bounceFrac = 0.25 + (replayFrame.pitchY || 0.6) * 0.55;
    const bounceMs = runUpMs + flightMs * bounceFrac;
    const bounceX = CX + (replayFrame.pitchX || 0) * 18;
    const bounceY = BOWL_Y + (replayFrame.pitchY || 0.6) * (BAT_Y - BOWL_Y);
    const finalX = CX + ((replayFrame.pitchX || 0) + (replayFrame.swingAmt || 0) * 0.24) * 18;
    const target = replayFrame.shotZone
      ? toFieldXY(replayFrame.shotZone.angleDeg || 0, replayFrame.shotZone.distPct || 0.5)
      : { x: CX, y: BAT_Y - 25 };

    let bestFIdx = 0;
    let bestD = Infinity;
    const fielderPositions = fielders.map((f) => toFieldXY(f.angleDeg, f.distPct));
    fielderPositions.forEach((pos, idx) => {
      const dist = Math.hypot(pos.x - target.x, pos.y - target.y);
      if (dist < bestD) {
        bestD = dist;
        bestFIdx = idx;
      }
    });
    const fStart = fielderPositions[bestFIdx] || { x: CX, y: 120 };

    setReplayStage("approach");
    const startPerf = performance.now();
    let rafId;
    const tick = (now) => {
      const elapsed = now - startPerf;
      if (elapsed <= approachTotal) {
        setReplayStage("approach");
        if (elapsed <= runUpMs) {
          const p = elapsed / runUpMs;
          const bY = 56 + p * (BOWL_Y - 56);
          setAnimState((s) => ({ ...s, bowlerY: bY, showBall: false, progressPct: 0 }));
        } else {
          let x, y, z, r;
          if (elapsed <= bounceMs) {
            const leg = (elapsed - runUpMs) / Math.max(1, bounceMs - runUpMs);
            x = CX + (bounceX - CX) * leg + (replayFrame.swingAmt || 0) * 12 * Math.sin(leg * Math.PI);
            y = BOWL_Y + (bounceY - BOWL_Y) * leg;
            z = (1 - leg) * 11;
            r = 3.2 + leg * 1.4;
          } else {
            const postLeg = (elapsed - bounceMs) / Math.max(1, approachTotal - bounceMs);
            z = (replayFrame.bounceHeight || 0.45) * 20 * Math.sin(postLeg * Math.PI * 0.72);
            x = bounceX + (finalX - bounceX) * postLeg;
            y = bounceY + (BAT_Y - bounceY) * postLeg;
            r = 4.6 + postLeg * 2.2;
          }
          setAnimState((s) => ({ ...s, bowlerY: BOWL_Y, showBall: true, ballX: x, ballY: y, ballZ: z, ballR: r, progressPct: 75 }));
        }
        rafId = requestAnimationFrame(tick);
      } else if (elapsed <= approachTotal + groundDur) {
        setReplayStage("ground");
        const p = Math.min(1, (elapsed - approachTotal) / groundDur);
        const ease = 1 - (1 - p) * (1 - p);
        setAnimState((s) => ({
          ...s,
          fielderIdx: bestFIdx,
          fielderX: fStart.x + (target.x - fStart.x) * ease * 0.88,
          fielderY: fStart.y + (target.y - fStart.y) * ease * 0.88,
          playBallX: CX + (target.x - CX) * ease,
          playBallY: BAT_Y + (target.y - BAT_Y) * ease,
          showBall: true
        }));
        rafId = requestAnimationFrame(tick);
      } else {
        setReplayStage(null);
        onReplayFinished?.();
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [replayFrame?.seq, replaySlowMo]);

  // 60fps Approach Animation during BATTER_SELECT_SHOT
  useEffect(() => {
    if (isReplaying || !inn || turn !== "BATTER_SELECT_SHOT" || !pd) {
      if (approachClockRef) approachClockRef.current = null;
      if (!isReplaying && turn !== "BATTER_SELECT_SHOT") {
        setAnimState((s) => ({
          ...s,
          bowlerY: 60,
          showBall: false,
          released: false,
          bounced: false,
          ballDistM: 20.1,
          progressPct: 0,
          timingDiffMs: -(pd?.flightMs || 2420)
        }));
      }
      return;
    }

    const startPerf = performance.now();
    const runUpMs = pd.runUpMs || 1100;
    const flightMs = pd.flightMs || 2420;
    const idealHitMs = pd.idealHitMs || runUpMs + flightMs;
    const bounceFrac = 0.25 + (pd.pitchY || 0.6) * 0.55;
    const bounceMs = runUpMs + flightMs * bounceFrac;
    const bounceX = CX + (pd.pitchX || 0) * 18;
    const bounceY = BOWL_Y + (pd.pitchY || 0.6) * (BAT_Y - BOWL_Y);
    const finalX = CX + ((pd.pitchX || 0) + (pd.swingAmt || 0) * 0.24) * 18;
    const missDeadlineMs = idealHitMs + 950;

    let rafId;
    const tick = (now) => {
      const elapsed = now - startPerf;
      const timingDiffMs = elapsed - idealHitMs;
      const flightElapsed = Math.max(0, elapsed - runUpMs);
      const fracToCrease = Math.min(1.38, flightElapsed / Math.max(1, flightMs));
      const ballDistM = Number((20.12 * (1 - fracToCrease)).toFixed(1));

      if (approachClockRef) {
        approachClockRef.current = {
          seq: pd.seq,
          startPerf,
          elapsedMs: elapsed,
          idealHitMs,
          runUpMs,
          flightMs,
          ballDistanceM: ballDistM
        };
      }

      if (elapsed <= runUpMs) {
        const p = elapsed / runUpMs;
        const bY = 56 + p * (BOWL_Y - 56);
        setAnimState((s) => ({
          ...s,
          bowlerY: bY,
          showBall: true,
          released: false,
          bounced: false,
          ballX: CX,
          ballY: bY,
          ballZ: 9,
          ballR: 4.2,
          ballDistM: 20.1,
          progressPct: 0,
          timingDiffMs
        }));
      } else {
        const totalRatio = Math.min(1.38, flightElapsed / flightMs);
        let x;
        let y;
        let z;
        let r;
        const bounced = elapsed >= bounceMs;
        if (!bounced) {
          const leg = (elapsed - runUpMs) / Math.max(1, bounceMs - runUpMs);
          const swingBend = (pd.swingAmt || 0) * 12 * Math.sin(leg * Math.PI);
          x = CX + (bounceX - CX) * leg + swingBend;
          y = BOWL_Y + (bounceY - BOWL_Y) * leg;
          z = (1 - leg) * 11;
          r = 4.4 + leg * 1.6;
        } else {
          const postLeg = Math.min(1.42, (elapsed - bounceMs) / Math.max(1, idealHitMs - bounceMs));
          const maxRise = (pd.bounceHeight || 0.45) * 20;
          z = maxRise * Math.sin(Math.min(1, postLeg) * Math.PI * 0.72);
          x = bounceX + (finalX - bounceX) * postLeg;
          y = bounceY + (BAT_Y - bounceY) * postLeg;
          r = 6.0 + Math.min(1.4, postLeg) * 2.8 + z * 0.08;
        }

        setAnimState((s) => ({
          ...s,
          bowlerY: BOWL_Y,
          showBall: true,
          released: true,
          bounced,
          ballX: x,
          ballY: y,
          ballZ: z,
          ballR: Math.max(4.2, Math.min(10.5, r)),
          ballDistM,
          progressPct: Math.min(100, Math.round(totalRatio * 100)),
          timingDiffMs
        }));
      }

      if (elapsed >= missDeadlineMs && canBatControl && missFiredRef.current !== pd.seq) {
        missFiredRef.current = pd.seq;
        if (onApproachMiss) onApproachMiss(pd.seq);
        return;
      }

      if (elapsed < missDeadlineMs + 300) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [turn, pd?.seq, canBatControl]);

  // 60fps Post-Swing Ground Animation & Runners during BALL_IN_PLAY
  useEffect(() => {
    if (isReplaying || !inn || turn !== "BALL_IN_PLAY" || !pendingPlay) return;

    const target = pendingPlay.shotZone
      ? toFieldXY(pendingPlay.shotZone.angleDeg || 0, pendingPlay.shotZone.distPct || 0.5)
      : { x: CX, y: BAT_Y - 25 };

    let bestFIdx = 0;
    let bestD = Infinity;
    const fielderPositions = fielders.map((f) => toFieldXY(f.angleDeg, f.distPct));
    fielderPositions.forEach((pos, idx) => {
      const dist = Math.hypot(pos.x - target.x, pos.y - target.y);
      if (dist < bestD) {
        bestD = dist;
        bestFIdx = idx;
      }
    });
    const fStart = fielderPositions[bestFIdx] || { x: CX, y: 120 };
    const dur = Math.max(850, (pendingPlay.durationMs || 1700) - 250);
    const startPerf = performance.now();
    const shouldRun = (pendingPlay.shotZone?.distPct || 0) >= 0.34 && pendingPlay.shot !== "missed_leave";
    let rafId;

    const tick = (now) => {
      const p = Math.min(1, (now - startPerf) / dur);
      const ease = 1 - (1 - p) * (1 - p);
      const bx = CX + (target.x - CX) * ease;
      const by = BAT_Y + (target.y - BAT_Y) * ease;
      const fx = fStart.x + (target.x - fStart.x) * ease * 0.88;
      const fy = fStart.y + (target.y - fStart.y) * ease * 0.88;
      const runShift = shouldRun ? Math.sin(p * Math.PI) * 58 : 0;

      setAnimState((s) => ({
        ...s,
        fielderIdx: bestFIdx,
        fielderX: fx,
        fielderY: fy,
        playBallX: bx,
        playBallY: by,
        runnerOffsetY: runShift,
        showBall: true
      }));

      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [turn, pendingPlay?.seq]);

  if (!inn) return null;
  const batMeta = TEAM_META[inn.battingTeam] || { code: "BAT", bg: "#2563eb", fg: "#fff" };
  const bowlMeta = TEAM_META[inn.bowlingTeam] || { code: "BOWL", bg: "#dc2626", fg: "#fff" };

  const getSvgCoords = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    return {
      svgX: ((e.clientX - rect.left) / rect.width) * 360,
      svgY: ((e.clientY - rect.top) / rect.height) * 270
    };
  };

  const handleSvgClick = (e) => {
    if (draggingSlot !== null) return;
    if (turn !== "BOWLER_SELECT_DELIVERY" || !canBowlControl || !onPickPitchSpot || !svgRef.current) return;
    if (fieldEditMode) return;
    const { svgX, svgY } = getSvgCoords(e);

    if (camera === "broadcast") {
      // Perspective trapezoid pitch bounds: y 92..210, half-width widens 14 -> 32
      if (svgY < 90 || svgY > 212) return;
      const t = Math.max(0, Math.min(1, (svgY - 92) / 118));
      const halfW = 15 + t * 18;
      if (Math.abs(svgX - CX) > halfW + 10) return;
      const px = Math.max(-1, Math.min(1, (svgX - CX) / halfW));
      const py = Math.max(0.14, Math.min(0.95, t));
      onPickPitchSpot(Number(px.toFixed(2)), Number(py.toFixed(2)));
    } else if (camera === "aerial") {
      if (svgX < 148 || svgX > 212 || svgY < 90 || svgY > 194) return;
      const px = Math.max(-1, Math.min(1, (svgX - CX) / 18));
      const py = Math.max(0.14, Math.min(0.95, (svgY - BOWL_Y) / (BAT_Y - BOWL_Y)));
      onPickPitchSpot(Number(px.toFixed(2)), Number(py.toFixed(2)));
    }
  };

  const handleFielderPointerDown = (e, slot) => {
    if (!canBowlControl || (turn !== "BOWLER_SELECT_DELIVERY" && turn !== "SELECT_BOWLER")) return;
    e.stopPropagation();
    onSelectFieldSlot?.(slot);
    if (camera !== "aerial" && !fieldEditMode) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDraggingSlot(slot);
  };

  const handleSvgPointerMove = (e) => {
    if (draggingSlot === null || !svgRef.current) return;
    const { svgX, svgY } = getSvgCoords(e);
    const polar = xyToPolar(svgX, svgY);
    setDragPos({ slot: draggingSlot, ...polar });
  };

  const handleSvgPointerUp = () => {
    if (draggingSlot === null) return;
    if (dragPos && onDropFielder) {
      onDropFielder(draggingSlot, dragPos.angleDeg, dragPos.distPct);
    }
    setDraggingSlot(null);
    setDragPos(null);
  };

  // Marker coords
  const markerPitchX = pd?.pitchX !== undefined ? pd.pitchX : selectedPitchSpot?.pitchX ?? 0.22;
  const markerPitchY = pd?.pitchY !== undefined ? pd.pitchY : selectedPitchSpot?.pitchY ?? 0.56;

  // Perspective transform helper for Broadcast 3D view
  const toBroadcastPitchXY = (px, py, z = 0) => {
    const t = Math.max(-0.32, Math.min(1.22, py));
    const halfW = 14 + Math.max(0, t) * 18;
    return {
      x: CX + px * halfW,
      y: 92 + t * 118 - z
    };
  };

  const aerialMarkerX = CX + markerPitchX * 18;
  const aerialMarkerY = BOWL_Y + markerPitchY * (BAT_Y - BOWL_Y);
  const perspMarker = toBroadcastPitchXY(markerPitchX, markerPitchY, 0);

  const showLastBadge =
    lastBall && lastBall.seq === inn.ballSeq - 1 && turn !== "BALL_IN_PLAY" && turn !== "BATTER_SELECT_SHOT";

  const { perfectMs } = getTimingThresholds(difficulty, practiceMode);
  const pdFlightMs = pd?.flightMs || 2420;
  const diffMs = animState.timingDiffMs;
  const timingCursorPct = (() => {
    if (diffMs <= -pdFlightMs) return 3;
    if (diffMs < -perfectMs) {
      return 4 + ((diffMs + pdFlightMs) / Math.max(1, pdFlightMs - perfectMs)) * 60;
    }
    if (Math.abs(diffMs) <= perfectMs) {
      return 64 + ((diffMs + perfectMs) / Math.max(1, 2 * perfectMs)) * 16;
    }
    return Math.min(98, 80 + ((diffMs - perfectMs) / Math.max(1, 950 - perfectMs)) * 18);
  })();

  const liveTimingZone =
    Math.abs(diffMs) <= perfectMs ? "PERFECT" : diffMs > perfectMs ? "LATE" : "EARLY";
  const inContactZone = animState.released && Math.abs(diffMs) <= perfectMs;
  const activeTimingResult =
    turn === "BALL_IN_PLAY" && pendingPlay
      ? {
          category: pendingPlay.timingCategory || (pendingPlay.timingOffsetMs < 0 ? "EARLY" : pendingPlay.timingOffsetMs > 0 ? "LATE" : "PERFECT"),
          label: pendingPlay.timingLabel || "TIMED",
          distM: pendingPlay.ballDistanceM ?? 0,
          batContact: pendingPlay.batContact ?? true
        }
      : showLastBadge
        ? {
            category: lastBall.timingCategory || "PERFECT",
            label: lastBall.timingLabel || "",
            distM: lastBall.ballDistanceM ?? 0,
            batContact: lastBall.batContact ?? true
          }
        : null;
  const batterPos =
    effTurn === "BALL_IN_PLAY" && effPendingPlay?.batterPosition
      ? effPendingPlay.batterPosition
      : inn.batterPosition || { stance: "balanced", creaseX: 0 };
  const batShiftX = (Number(batterPos.creaseX) || 0) * 15;
  const batShiftY = batterPos.stance === "front_foot" ? -7 : batterPos.stance === "back_foot" ? 6 : 0;
  const aimStart = { x: CX + batShiftX, y: BAT_Y + batShiftY };
  const aimEnd = selectedShotAngle !== undefined ? toFieldXY(selectedShotAngle, 0.82, aimStart.x, aimStart.y, 130) : null;

  let bannerText = "Bowler ready at mark";
  let bannerClass = "wait";
  if (isReplaying && replayFrame) {
    bannerText = `${replaySlowMo ? "🐢 SLOW-MO REPLAY" : "🎬 REPLAY"} · ${replayFrame.over} · ${replayFrame.badge} (${replayFrame.bowlerName})`;
    bannerClass = replayFrame.isWicket ? "wicket" : replayFrame.isBoundary ? "deliver" : "inplay";
  } else if (turn === "SELECT_OPENERS") bannerText = `${batMeta.code} selecting opening batsmen`;
  else if (turn === "SELECT_BOWLER") bannerText = `${bowlMeta.code} setting field & choosing bowler`;
  else if (turn === "NEED_NEXT_BATTER") {
    bannerText = `${batMeta.code} sending next batsman`;
    bannerClass = "wicket";
  } else if (turn === "BOWLER_SELECT_DELIVERY") {
    bannerText = fieldEditMode
      ? "Drag any fielder on the field map (circle rules enforced)"
      : canBowlControl
        ? `Tap pitch to aim (${describePitchTarget(markerPitchX, markerPitchY)})`
        : `${bowlMeta.code} setting field & delivery…`;
  } else if (turn === "BATTER_SELECT_SHOT") {
    const dName = DELIVERY_BY_ID[pd?.delivery]?.label || "Delivery";
    bannerText = `Incoming ${pd?.speedKmh || 136} km/h ${dName} — Time your Swing!`;
    bannerClass = "deliver";
  } else if (turn === "BALL_IN_PLAY" && pendingPlay) {
    const sLabel = pendingPlay.shot === "missed_leave" ? "Beat the Bat" : SHOT_BY_ID[pendingPlay.shot]?.label || "Shot";
    bannerText = `[${pendingPlay.timingLabel}] ${sLabel} → ${pendingPlay.shotZone?.label || "outfield"}…`;
    bannerClass = "inplay";
  }

  return (
    <div className="pitchArenaWrap">
      <div className="pitchSvgCard">
        {/* Camera Selector Bar */}
        <div className="cameraBar">
          {[
            { id: "broadcast", label: "📺 Broadcast 3D" },
            { id: "batter", label: "🏏 Batter's Eye" },
            { id: "aerial", label: "🛸 Aerial Field Map" }
          ].map((cam) => (
            <button
              type="button"
              key={cam.id}
              className={camera === cam.id ? "active" : ""}
              onClick={() => onChangeCamera?.(cam.id)}
            >
              {cam.label}
            </button>
          ))}
        </div>

        <svg
          ref={svgRef}
          viewBox="0 0 360 270"
          className={`pitchSvg ${turn === "BOWLER_SELECT_DELIVERY" && canBowlControl && !fieldEditMode ? "clickablePitch" : ""}`}
          onClick={handleSvgClick}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={handleSvgPointerUp}
          role="img"
          aria-label="Interactive Multi-Camera Cricket Stadium"
        >
          <defs>
            <radialGradient id="turfGrad3" cx="50%" cy="52%" r="58%">
              <stop offset="0%" stopColor={dayNight === "day" ? "#22c55e" : "#16a34a"} />
              <stop offset="72%" stopColor={dayNight === "day" ? "#16a34a" : "#15803d"} />
              <stop offset="100%" stopColor="#14532d" />
            </radialGradient>
            <linearGradient id="stripGrad3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d8b989" />
              <stop offset="50%" stopColor="#ebd1a7" />
              <stop offset="100%" stopColor="#cfa872" />
            </linearGradient>
            <radialGradient id="stadiumCrowd" cx="50%" cy="50%" r="54%">
              <stop offset="82%" stopColor={dayNight === "day" ? "#0369a1" : "#0f172a"} />
              <stop offset="94%" stopColor={dayNight === "day" ? "#0284c7" : "#1e293b"} />
              <stop offset="100%" stopColor={dayNight === "day" ? "#0ea5e9" : "#091020"} />
            </radialGradient>
          </defs>

          {/* Day / Night Stadium Crowd & Floodlights */}
          <rect x="0" y="0" width="360" height="270" rx="14" fill="url(#stadiumCrowd)" />
          {dayNight === "night" ? (
            <>
              <circle cx="30" cy="24" r="14" fill="rgba(253,230,138,0.14)" />
              <circle cx="330" cy="24" r="14" fill="rgba(253,230,138,0.14)" />
              <circle cx="30" cy="24" r="3" fill="#fef08a" />
              <circle cx="330" cy="24" r="3" fill="#fef08a" />
            </>
          ) : (
            <circle cx="332" cy="22" r="9" fill="#fde047" opacity="0.85" />
          )}

          {/* CAMERA 1: AERIAL FIELD MAP */}
          {camera === "aerial" && (
            <g>
              <ellipse cx={CX} cy="148" rx="164" ry="115" fill="url(#turfGrad3)" stroke="#facc15" strokeWidth="2.4" strokeDasharray="7 3" />
              <ellipse
                cx={CX}
                cy="148"
                rx={INNER_CIRCLE_RADIUS * 154}
                ry={INNER_CIRCLE_RADIUS * 112}
                fill="none"
                stroke={fieldEditMode ? "#fde047" : "rgba(255,255,255,0.46)"}
                strokeWidth={fieldEditMode ? "1.8" : "1.2"}
                strokeDasharray="4 4"
              />
              <rect x="160" y="78" width="40" height="124" rx="4" fill="url(#stripGrad3)" stroke="#a17f50" strokeWidth="1" />
              <line x1="154" y1={BOWL_Y} x2="206" y2={BOWL_Y} stroke="#ffffff" strokeWidth="1.4" />
              <line x1="154" y1={BAT_Y} x2="206" y2={BAT_Y} stroke="#ffffff" strokeWidth="1.4" />

              {/* Stumps */}
              <g fill={showLastBadge && lastBall.isWicket ? "#f87171" : "#f8fafc"}>
                <rect x="176" y="81" width="2" height="6" />
                <rect x="180" y="81" width="2" height="6" />
                <rect x="184" y="81" width="2" height="6" />
                <rect x="176" y="193" width="2" height="6" />
                <rect x="180" y="193" width="2" height="6" />
                <rect x="184" y="193" width="2" height="6" />
              </g>

              {/* Wicketkeeper behind striker stumps */}
              <g>
                <circle cx={CX} cy="212" r="4.8" fill={bowlMeta.bg} stroke="#facc15" strokeWidth="1.4" />
                <text x={CX} y="224" textAnchor="middle" fontSize="6.5" fill="#fde68a" fontWeight="700">
                  WK
                </text>
              </g>

              {/* Target Pitch Reticle */}
              {(turn === "BOWLER_SELECT_DELIVERY" || turn === "BATTER_SELECT_SHOT") && (
                <g>
                  <circle cx={aerialMarkerX} cy={aerialMarkerY} r="7" fill="rgba(250,204,21,0.25)" stroke="#facc15" strokeWidth="1.6" />
                  <circle cx={aerialMarkerX} cy={aerialMarkerY} r="2.2" fill="#facc15" />
                </g>
              )}

              {/* Batter Shot Aim Line */}
              {turn === "BATTER_SELECT_SHOT" && canBatControl && aimEnd && (
                <line x1={aimStart.x} y1={aimStart.y} x2={aimEnd.x} y2={aimEnd.y} stroke="rgba(56,189,248,0.65)" strokeWidth="2" strokeDasharray="4 4" />
              )}

              {/* 9 Custom Draggable Fielders */}
              {fielders.map((f, idx) => {
                const effAngle = dragPos && dragPos.slot === idx ? dragPos.angleDeg : f.angleDeg;
                const effDist = dragPos && dragPos.slot === idx ? dragPos.distPct : f.distPct;
                const p = toFieldXY(effAngle, effDist);
                const fx = effTurn === "BALL_IN_PLAY" && animState.fielderIdx === idx ? animState.fielderX : p.x;
                const fy = effTurn === "BALL_IN_PLAY" && animState.fielderIdx === idx ? animState.fielderY : p.y;
                const isSel = selectedFieldSlot === idx || draggingSlot === idx;
                const posLabel = dragPos && dragPos.slot === idx ? inferFieldPositionName(effAngle, effDist) : f.positionName;
                return (
                  <g
                    key={idx}
                    style={{ cursor: canBowlControl && (turn === "BOWLER_SELECT_DELIVERY" || turn === "SELECT_BOWLER") ? "grab" : "default" }}
                    onPointerDown={(e) => handleFielderPointerDown(e, idx)}
                  >
                    <circle
                      cx={fx}
                      cy={fy}
                      r={isSel ? "7.5" : "5.8"}
                      fill={bowlMeta.bg}
                      stroke={isSel ? "#fde047" : "#ffffff"}
                      strokeWidth={isSel ? "2" : "1.3"}
                    />
                    <text x={fx} y={fy + 2.2} textAnchor="middle" fontSize="5.4" fill="#ffffff" fontWeight="800">
                      {posShortCode(posLabel)}
                    </text>
                  </g>
                );
              })}

              {/* Runners (Striker & Non-Striker) */}
              <circle cx="166" cy={BOWL_Y + animState.runnerOffsetY} r="4.8" fill={batMeta.bg} stroke="#fde047" strokeWidth="1.4" />
              <circle cx={CX + batShiftX} cy={BAT_Y + batShiftY - animState.runnerOffsetY} r="5.6" fill={batMeta.bg} stroke="#fde047" strokeWidth="1.7" />
              {/* Bowler */}
              <circle cx={CX} cy={effTurn === "BATTER_SELECT_SHOT" ? animState.bowlerY : 60} r="5.2" fill={bowlMeta.bg} stroke="#ffffff" strokeWidth="1.5" />

              {/* Approaching Ball */}
              {effTurn === "BATTER_SELECT_SHOT" && animState.showBall && (
                <g>
                  <ellipse cx={animState.ballX + 1.5} cy={animState.ballY + 2} rx="3.4" ry="1.8" fill="rgba(0,0,0,0.4)" />
                  <circle cx={animState.ballX} cy={animState.ballY - animState.ballZ * 0.25} r={animState.ballR * 0.85} fill="#ffffff" stroke="#dc2626" strokeWidth="1.4" />
                </g>
              )}

              {/* Outfield Ball In Play */}
              {effTurn === "BALL_IN_PLAY" && effPendingPlay && (
                <g>
                  <line x1={CX} y1={BAT_Y} x2={animState.playBallX} y2={animState.playBallY} stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="4 3" />
                  <circle cx={animState.playBallX} cy={animState.playBallY} r="4.6" fill="#ffffff" stroke="#ef4444" strokeWidth="1.5" />
                </g>
              )}
            </g>
          )}

          {/* CAMERA 2: BROADCAST 3D PERSPECTIVE */}
          {camera === "broadcast" && (
            <g>
              {/* Perspective grass oval & infield circle */}
              <ellipse cx={CX} cy="156" rx="168" ry="104" fill="url(#turfGrad3)" stroke="#facc15" strokeWidth="2.4" strokeDasharray="7 3" />
              <ellipse cx={CX} cy="156" rx="112" ry="64" fill="none" stroke="rgba(255,255,255,0.36)" strokeWidth="1.2" strokeDasharray="4 4" />

              {/* 3D Perspective Pitch Trapezoid */}
              <polygon points="164,90 196,90 214,212 146,212" fill="url(#stripGrad3)" stroke="#9a7545" strokeWidth="1.2" />
              <line x1="158" y1="98" x2="202" y2="98" stroke="#ffffff" strokeWidth="1.3" />
              <line x1="142" y1="202" x2="218" y2="202" stroke="#ffffff" strokeWidth="1.8" />

              {/* Stumps (Top far & Bottom near) */}
              <g fill={showLastBadge && lastBall.isWicket ? "#f87171" : "#f8fafc"}>
                <rect x="176" y="83" width="1.8" height="7" />
                <rect x="179" y="83" width="1.8" height="7" />
                <rect x="182" y="83" width="1.8" height="7" />
                <rect x="173" y="198" width="2.5" height="12" transform={showLastBadge && lastBall.isWicket ? "rotate(-30 174 210)" : ""} />
                <rect x="179" y="198" width="2.5" height="12" transform={showLastBadge && lastBall.isWicket ? "rotate(10 180 210)" : ""} />
                <rect x="185" y="198" width="2.5" height="12" transform={showLastBadge && lastBall.isWicket ? "rotate(34 186 210)" : ""} />
              </g>

              {/* Wicketkeeper crouched behind foreground stumps */}
              <circle cx={CX} cy="226" r="6" fill={bowlMeta.bg} stroke="#facc15" strokeWidth="1.6" />

              {/* 9 Live Custom Fielders projected onto Broadcast view */}
              {fielders.map((f, idx) => {
                const p = toFieldXY(f.angleDeg, f.distPct * 0.92, 156, 152, 92);
                const fx = effTurn === "BALL_IN_PLAY" && animState.fielderIdx === idx ? animState.fielderX : p.x;
                const fy = effTurn === "BALL_IN_PLAY" && animState.fielderIdx === idx ? animState.fielderY : p.y;
                return <circle key={idx} cx={fx} cy={fy} r="4.6" fill={bowlMeta.bg} stroke="#ffffff" strokeWidth="1.2" />;
              })}

              {/* 3D Pitch Target Marker */}
              {(turn === "BOWLER_SELECT_DELIVERY" || effTurn === "BATTER_SELECT_SHOT") && (
                <g>
                  <ellipse cx={perspMarker.x} cy={perspMarker.y} rx="8.5" ry="4.5" fill="rgba(250,204,21,0.28)" stroke="#facc15" strokeWidth="1.6" />
                  <circle cx={perspMarker.x} cy={perspMarker.y} r="2.2" fill="#facc15" />
                </g>
              )}

              {/* Non-striker + Bowler */}
              <circle cx="158" cy="96" r="4.6" fill={batMeta.bg} stroke="#fde047" strokeWidth="1.4" />
              <circle cx={CX} cy={effTurn === "BATTER_SELECT_SHOT" ? animState.bowlerY : 60} r="5.5" fill={bowlMeta.bg} stroke="#ffffff" strokeWidth="1.5" />

              {/* Striker + Contact Zone Ring */}
              {effTurn === "BATTER_SELECT_SHOT" && (
                <>
                  <circle
                    cx={CX + batShiftX}
                    cy={202 + batShiftY}
                    r="17"
                    fill={inContactZone ? "rgba(34,197,94,0.22)" : "none"}
                    stroke={inContactZone ? "#4ade80" : "rgba(250,204,21,0.55)"}
                    strokeWidth={inContactZone ? "2.4" : "1.5"}
                  />
                  {!isReplaying && (
                    <circle
                      cx={CX + batShiftX}
                      cy={202 + batShiftY}
                      r={Math.max(6, 34 - animState.progressPct * 0.22)}
                      fill="none"
                      stroke={inContactZone ? "#22c55e" : "#38bdf8"}
                      strokeWidth="2.2"
                    />
                  )}
                </>
              )}
              <circle cx={CX + batShiftX} cy={202 + batShiftY} r="7" fill={batMeta.bg} stroke="#fde047" strokeWidth="2" />
              <line
                x1={CX + batShiftX + 6}
                y1={202 + batShiftY}
                x2={CX + batShiftX + (effTurn === "BALL_IN_PLAY" ? 20 : 15)}
                y2={202 + batShiftY - (effTurn === "BALL_IN_PLAY" ? 14 : 8)}
                stroke="#fef08a"
                strokeWidth="3"
                strokeLinecap="round"
              />
              {effTurn === "BALL_IN_PLAY" && effPendingPlay && (
                <circle
                  cx={CX + batShiftX + 10}
                  cy={202 + batShiftY - 4}
                  r={effPendingPlay.batContact ? "11" : "8"}
                  fill="none"
                  stroke={effPendingPlay.batContact ? "#4ade80" : "#f87171"}
                  strokeWidth="2.2"
                  strokeDasharray={effPendingPlay.batContact ? undefined : "3 3"}
                />
              )}

              {/* Trajectory Guide & 3D Approaching Ball with shadow + bounce ripple */}
              {effTurn === "BATTER_SELECT_SHOT" && effPd && animState.released && (() => {
                const startPt = toBroadcastPitchXY(0, 0, 8);
                const endPt = toBroadcastPitchXY((effPd.pitchX || 0) + (effPd.swingAmt || 0) * 0.24, 1.0, 2);
                return (
                  <g opacity="0.65">
                    <line x1={startPt.x} y1={startPt.y} x2={perspMarker.x} y2={perspMarker.y} stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 3" />
                    <line x1={perspMarker.x} y1={perspMarker.y} x2={endPt.x} y2={endPt.y} stroke={inContactZone ? "#4ade80" : "#facc15"} strokeWidth="1.3" strokeDasharray="3 3" />
                  </g>
                );
              })()}
              {effTurn === "BATTER_SELECT_SHOT" && animState.showBall && (() => {
                const pyNorm = (animState.ballY - BOWL_Y) / (BAT_Y - BOWL_Y);
                const pxNorm = (animState.ballX - CX) / 18;
                const shadowPt = toBroadcastPitchXY(pxNorm, pyNorm, 0);
                const ballPt = toBroadcastPitchXY(pxNorm, pyNorm, animState.ballZ);
                return (
                  <g>
                    <ellipse cx={shadowPt.x} cy={shadowPt.y} rx={animState.ballR * 0.9} ry={animState.ballR * 0.42} fill="rgba(0,0,0,0.52)" />
                    <circle cx={ballPt.x} cy={ballPt.y} r={animState.ballR + 3} fill={inContactZone ? "rgba(34,197,94,0.38)" : "rgba(248,113,113,0.28)"} />
                    <circle cx={ballPt.x} cy={ballPt.y} r={animState.ballR} fill="#ffffff" stroke="#dc2626" strokeWidth="2.1" />
                    <circle cx={ballPt.x} cy={ballPt.y} r={Math.max(1.8, animState.ballR * 0.45)} fill="#ef4444" />
                  </g>
                );
              })()}

              {/* Outfield Ball In Play */}
              {effTurn === "BALL_IN_PLAY" && effPendingPlay && (
                <g>
                  <line x1={CX} y1="202" x2={animState.playBallX} y2={animState.playBallY} stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="4 3" />
                  <circle cx={animState.playBallX} cy={animState.playBallY} r="5" fill="#ffffff" stroke="#ef4444" strokeWidth="1.6" />
                </g>
              )}
            </g>
          )}

          {/* CAMERA 3: BATTER'S EYE FIRST-PERSON PERSPECTIVE */}
          {camera === "batter" && (
            <g>
              {/* Sightscreen + Far Outfield + Perspective Sky */}
              <rect x="0" y="0" width="360" height="84" fill="#0f172a" />
              <rect x="135" y="28" width="90" height="44" rx="4" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
              <ellipse cx={CX} cy="175" rx="220" ry="105" fill="url(#turfGrad3)" />
              {/* Wide Foreground Pitch */}
              <polygon points="156,84 204,84 248,255 112,255" fill="url(#stripGrad3)" stroke="#9a7545" strokeWidth="1.4" />
              <line x1="146" y1="96" x2="214" y2="96" stroke="#ffffff" strokeWidth="1.4" />
              <line x1="116" y1="234" x2="244" y2="234" stroke="#ffffff" strokeWidth="2.4" />

              {/* Stumps behind Batter */}
              <g fill={showLastBadge && lastBall.isWicket ? "#f87171" : "#f8fafc"} opacity="0.88">
                <rect x="171" y="218" width="3" height="24" />
                <rect x="179" y="218" width="3" height="24" />
                <rect x="187" y="218" width="3" height="24" />
              </g>
              {/* Batter Guard & Stance Marker on Foreground Crease */}
              <g>
                <circle
                  cx={CX + (Number(batterPos.creaseX) || 0) * 26}
                  cy={234 + (batterPos.stance === "front_foot" ? -10 : batterPos.stance === "back_foot" ? 8 : 0)}
                  r="6"
                  fill={batMeta.bg}
                  stroke="#fde047"
                  strokeWidth="1.6"
                  opacity="0.92"
                />
              </g>

              {/* Bowler charging forward */}
              <circle
                cx={CX}
                cy={effTurn === "BATTER_SELECT_SHOT" ? 56 + ((animState.bowlerY - 56) / (BOWL_Y - 56)) * 34 : 64}
                r="7.5"
                fill={bowlMeta.bg}
                stroke="#ffffff"
                strokeWidth="1.8"
              />

              {/* Landing spot & Sweet spot Zone */}
              <ellipse
                cx={CX + markerPitchX * 34}
                cy={96 + markerPitchY * 136}
                rx="12"
                ry="6"
                fill="rgba(250,204,21,0.28)"
                stroke="#facc15"
                strokeWidth="1.6"
              />

              {/* Perspective Approaching Ball */}
              {effTurn === "BATTER_SELECT_SHOT" && animState.showBall && (() => {
                const t = Math.max(0, Math.min(1.25, (animState.ballY - BOWL_Y) / (BAT_Y - BOWL_Y)));
                const x = CX + ((animState.ballX - CX) / 18) * (18 + t * 24);
                const y = 96 + t * 138;
                const ballY = y - animState.ballZ * (1.2 + t * 0.5);
                const rad = 3.5 + t * 7.5;
                return (
                  <g>
                    <ellipse cx={x} cy={y} rx={rad * 0.85} ry={rad * 0.35} fill="rgba(0,0,0,0.45)" />
                    <circle cx={x} cy={ballY} r={rad} fill="#ffffff" stroke="#dc2626" strokeWidth="1.8" />
                  </g>
                );
              })()}
            </g>
          )}
        </svg>

        {/* Live Ball Tracking & Distance Timing Gauge during approach */}
        {turn === "BATTER_SELECT_SHOT" && (
          <div className="timingBarWrap">
            <div className="ballDistHud">
              <span>
                {!animState.released ? (
                  <b>Bowler running in…</b>
                ) : (
                  <>
                    Ball to Crease: <b>{animState.ballDistM > 0 ? `${animState.ballDistM.toFixed(1)}m` : "AT BAT!"}</b>
                  </>
                )}
              </span>
              <span className={`zoneLiveTag ${inContactZone ? "perfect" : liveTimingZone === "LATE" ? "late" : "early"}`}>
                {!animState.released
                  ? "GET READY"
                  : inContactZone
                    ? "🎯 IN CONTACT ZONE — SWING NOW!"
                    : liveTimingZone === "EARLY"
                      ? `EARLY ZONE (${animState.progressPct}%)`
                      : "LATE ZONE — PAST CREASE"}
              </span>
            </div>
            <div className="timingBarLabels">
              <span>EARLY</span>
              <span className="perfLbl">CONTACT ZONE (PERFECT)</span>
              <span>LATE</span>
            </div>
            <div className="timingTrack synced">
              <div className="timingSweetZone synced" />
              <div className={`timingCursor ${inContactZone ? "hit" : ""}`} style={{ left: `${timingCursorPct}%` }} />
            </div>
          </div>
        )}

        {activeTimingResult && !isReplaying && (
          <div className={`timingVerdictBanner ${activeTimingResult.category.toLowerCase()}`}>
            <b>{activeTimingResult.category} TIMING</b>
            <span>
              {activeTimingResult.batContact ? "Bat-on-ball contact" : "Swing missed / beaten"} ·{" "}
              {activeTimingResult.distM > 0
                ? `${activeTimingResult.distM.toFixed(1)}m before crease`
                : activeTimingResult.distM < 0
                  ? `${Math.abs(activeTimingResult.distM).toFixed(1)}m past crease`
                  : "Right on popping crease"}
            </span>
          </div>
        )}

        <div className="pitchStatusRow">
          <span className={`pitchBanner ${bannerClass}`}>{bannerText}</span>
          {showLastBadge && !isReplaying && (
            <span className={`lastBallPill ${lastBall.isWicket ? "wkt" : lastBall.isBoundary ? "bnd" : ""}`}>
              {lastBall.isWicket ? "🎯 WICKET! " : lastBall.badge === "6" ? "🚀 SIX! " : lastBall.badge === "4" ? "🔥 FOUR! " : "Last Ball: "}
              <b>{lastBall.badge}</b> {lastBall.timingLabel ? `· ${lastBall.timingLabel}` : ""}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
