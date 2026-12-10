import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Coins, Flame, Play, RefreshCw, Shield, Sparkles, Trophy, Users } from "lucide-react";
import { TEAM_META } from "./players";
import {
  ballsToOvers,
  BATTING_STANCES,
  BOWLING_LINES,
  calcEconomy,
  calcRunRate,
  calcStrikeRate,
  countOutsideFielders,
  DELIVERY_OPTIONS,
  describePitchTarget,
  FIELD_POSITIONS,
  FIELD_PRESETS,
  getActiveInnings,
  getMaxBowlerOvers,
  getPowerplayLimits,
  MATCH_DIFFICULTIES,
  MATCH_OVER_PRESETS,
  PITCH_TYPES,
  SHOT_OPTIONS,
  SPEED_PRESETS,
  STADIUMS
} from "./cricketEngine";
import PitchArena from "./PitchArena";

function Logo({ team, size = 30 }) {
  const meta = TEAM_META[team] || { code: "?", bg: "#334155", fg: "#fff" };
  return (
    <span
      className="tournLogo"
      style={{
        width: size,
        height: size,
        background: meta.bg,
        color: meta.fg,
        fontSize: Math.max(8, Math.round(size * 0.32))
      }}
    >
      {meta.code}
    </span>
  );
}

function FullScorecardTables({ inn }) {
  if (!inn) return null;
  return (
    <div className="fullCardBox">
      <div className="fullCardHead">
        <div className="tblTeam">
          <Logo team={inn.battingTeam} size={22} />
          <b>{TEAM_META[inn.battingTeam]?.short || inn.battingTeam} Batting</b>
        </div>
        <b>
          {inn.runs}/{inn.wickets} ({ballsToOvers(inn.legalBalls)} ov){inn.isAllOut ? " · ALL OUT!" : ""}
        </b>
      </div>

      <div className="ptsTableWrap">
        <table className="ptsTable scTable">
          <thead>
            <tr>
              <th>Batter</th>
              <th>R</th>
              <th>B</th>
              <th>4s</th>
              <th>6s</th>
              <th>SR</th>
            </tr>
          </thead>
          <tbody>
            {inn.batters
              .filter((b, idx) => b.batted || b.balls > 0 || b.out || idx === inn.strikerIndex || idx === inn.nonStrikerIndex)
              .map((b) => (
                <tr key={b.id}>
                  <td>
                    <b>{b.name}</b>
                    <small className="dismissTxt">{b.out ? b.dismissal : "not out"}</small>
                  </td>
                  <td className="ptsCol">{b.runs}</td>
                  <td>{b.balls}</td>
                  <td>{b.fours}</td>
                  <td>{b.sixes}</td>
                  <td>{calcStrikeRate(b.runs, b.balls)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="extrasLine">
        Extras: <b>{inn.extras.total}</b> (wd {inn.extras.wides || 0}, nb {inn.extras.noBalls || 0}, b {inn.extras.byes || 0}, lb{" "}
        {inn.extras.legByes || 0})
      </div>

      {inn.fallOfWickets?.length > 0 && (
        <div className="fowLine">
          <small>FOW:</small>{" "}
          {inn.fallOfWickets.map((f) => `${f.runs}-${f.wicketNo} (${f.batterName}, ${f.overs})`).join(" · ")}
        </div>
      )}

      <div className="fullCardHead" style={{ marginTop: 10 }}>
        <b>{TEAM_META[inn.bowlingTeam]?.short || inn.bowlingTeam} Bowling</b>
      </div>
      <div className="ptsTableWrap">
        <table className="ptsTable scTable">
          <thead>
            <tr>
              <th>Bowler</th>
              <th>O</th>
              <th>R</th>
              <th>W</th>
              <th>Econ</th>
            </tr>
          </thead>
          <tbody>
            {inn.bowlers
              .filter((bw) => bw.balls > 0)
              .map((bw) => (
                <tr key={bw.id}>
                  <td>
                    <b>{bw.name}</b>
                  </td>
                  <td>{ballsToOvers(bw.balls)}</td>
                  <td>{bw.runs}</td>
                  <td className="ptsCol">{bw.wickets}</td>
                  <td>{calcEconomy(bw.runs, bw.balls)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MatchPlayView({ liveMatch, roomMembers = {}, isHost, myTeam, onMatchAction }) {
  const [shot, setShot] = useState("straight_drive");
  const [shotDirectionDeg, setShotDirectionDeg] = useState(4);
  const [delivery, setDelivery] = useState("good_length");
  const [pitchX, setPitchX] = useState(0.18);
  const [pitchY, setPitchY] = useState(0.56);
  const [speedKmh, setSpeedKmh] = useState(128);
  const [swingAmt, setSwingAmt] = useState(0.2);
  const [subTab, setSubTab] = useState("commentary");
  const [setupSide, setSetupSide] = useState("A");
  const [opener1, setOpener1] = useState("");
  const [opener2, setOpener2] = useState("");
  const [subOutId, setSubOutId] = useState("");
  const [camera, setCamera] = useState("broadcast");
  const [fieldEditMode, setFieldEditMode] = useState(false);
  const [selectedFieldSlot, setSelectedFieldSlot] = useState(0);
  const [customOversInput, setCustomOversInput] = useState(String(liveMatch?.maxOvers || 20));
  const [tossCall, setTossCall] = useState("Heads");
  const [replayFrame, setReplayFrame] = useState(null);
  const [replaySlowMo, setReplaySlowMo] = useState(false);
  const approachClockRef = useRef(null);
  const swungSeqRef = useRef(null);

  const inn = getActiveInnings(liveMatch);

  const handleSelectDelivery = (d) => {
    setDelivery(d.id);
    setPitchX(d.defaultX);
    setPitchY(d.defaultY);
    setSpeedKmh(d.id === "spin" ? d.defaultSpeed : d.id === "slower_ball" ? 112 : Math.min(d.defaultSpeed, 134));
    setSwingAmt(d.defaultSwing);
  };

  const handleSelectShot = (s) => {
    setShot(s.id);
    setShotDirectionDeg(s.angleDeg);
    if (inn && inn.turnPhase !== "BALL_IN_PLAY" && canControlTeamCheck(inn.battingTeam)) {
      onMatchAction("setBatterPosition", { preferredShot: s.id, preferredDir: s.angleDeg });
    }
  };

  const hasHumanOwnerCheck = (team) => Object.values(roomMembers || {}).some((m) => m?.team === team);
  const canControlTeamCheck = (team) => (hasHumanOwnerCheck(team) ? myTeam === team : isHost);
  const canSwingHere = Boolean(inn && inn.turnPhase === "BATTER_SELECT_SHOT" && canControlTeamCheck(inn.battingTeam));

  const triggerSwing = (forcedShotId = null) => {
    if (!inn || inn.turnPhase !== "BATTER_SELECT_SHOT") return;
    if (swungSeqRef.current === inn.ballSeq) return;
    swungSeqRef.current = inn.ballSeq;
    const clk = approachClockRef.current;
    const liveElapsed =
      clk && clk.seq === inn.ballSeq && Number.isFinite(clk.startPerf)
        ? performance.now() - clk.startPerf
        : clk && clk.seq === inn.ballSeq
          ? clk.elapsedMs
          : null;
    const idealHitMs = clk?.idealHitMs || inn.pendingDelivery?.idealHitMs || 3520;
    const runUpMs = clk?.runUpMs || inn.pendingDelivery?.runUpMs || 1100;
    const flightMs = clk?.flightMs || inn.pendingDelivery?.flightMs || 2420;
    const timingOffsetMs = liveElapsed !== null ? Math.round(liveElapsed - idealHitMs) : 0;
    const flightFrac =
      liveElapsed !== null ? Math.min(1.38, Math.max(0, liveElapsed - runUpMs) / Math.max(1, flightMs)) : 1;
    const ballDistanceM = Number((20.12 * (1 - flightFrac)).toFixed(1));
    onMatchAction("submitShot", {
      shot: forcedShotId || shot,
      shotDirectionDeg,
      timingOffsetMs,
      ballDistanceM,
      seq: inn.ballSeq
    });
  };

  useEffect(() => {
    if (!canSwingHere) return;
    const onKeyDown = (e) => {
      if (e.code === "Space" && e.target.tagName !== "INPUT" && e.target.tagName !== "SELECT" && e.target.tagName !== "TEXTAREA") {
        e.preventDefault();
        triggerSwing();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSwingHere, inn?.ballSeq, shot, shotDirectionDeg]);

  // Sync setup tab to my team automatically when entering squadSetup
  useEffect(() => {
    if (liveMatch?.phase === "squadSetup") {
      if (myTeam === liveMatch.teamB) setSetupSide("B");
      else setSetupSide("A");
      if (liveMatch.maxOvers) setCustomOversInput(String(liveMatch.maxOvers));
    }
  }, [liveMatch?.phase, liveMatch?.teamA, liveMatch?.teamB, liveMatch?.maxOvers, myTeam]);

  // Reset opener picker defaults when SELECT_OPENERS begins
  useEffect(() => {
    if (inn?.turnPhase === "SELECT_OPENERS" && inn.batters?.length >= 2) {
      setOpener1(inn.batters[0].id);
      setOpener2(inn.batters[1].id);
    }
  }, [inn?.turnPhase, inn?.battingTeam]);

  // Trigger completeBall strictly after BALL_IN_PLAY animation finishes
  useEffect(() => {
    if (!inn || inn.turnPhase !== "BALL_IN_PLAY" || !inn.pendingPlay) return;
    const seq = inn.pendingPlay.seq;
    const waitMs = inn.pendingPlay.durationMs || 1650;
    const canFinish = isHost || myTeam === inn.battingTeam || myTeam === inn.bowlingTeam;
    if (!canFinish) return;
    const timer = setTimeout(() => {
      onMatchAction("completeBall", { seq });
    }, waitMs);
    return () => clearTimeout(timer);
  }, [inn?.turnPhase, inn?.pendingPlay?.seq, isHost, myTeam]);

  if (!liveMatch) return null;

  const hasHumanOwner = (team) => Object.values(roomMembers || {}).some((m) => m?.team === team);
  const canControlTeam = (team) => (hasHumanOwner(team) ? myTeam === team : isHost);
  const canJoinMatch = isHost || myTeam === liveMatch.teamA || myTeam === liveMatch.teamB;
  const isSuperOver =
    liveMatch.phase === "superOver1" || liveMatch.phase === "superOver2" || liveMatch.phase === "superOverBreak";

  // 1. Coin Toss Screen
  if (liveMatch.phase === "toss") {
    const canChooseToss = liveMatch.tossWinner ? canControlTeam(liveMatch.tossWinner) : false;
    return (
      <div className="matchPlayWrap">
        <div className="stadiumCard tossCard">
          <div className="matchStagePill">
            <Trophy size={12} /> {liveMatch.label} · 2. COIN TOSS
          </div>
          <div className="tossTeams">
            <div className="tossSide">
              <Logo team={liveMatch.teamA} size={46} />
              <b>{TEAM_META[liveMatch.teamA]?.short || liveMatch.teamA}</b>
              <small>{hasHumanOwner(liveMatch.teamA) ? "Player Controlled" : "AI / Host"}</small>
            </div>
            <span className="vsPill">VS</span>
            <div className="tossSide">
              <Logo team={liveMatch.teamB} size={46} />
              <b>{TEAM_META[liveMatch.teamB]?.short || liveMatch.teamB}</b>
              <small>{hasHumanOwner(liveMatch.teamB) ? "Player Controlled" : "AI / Host"}</small>
            </div>
          </div>

          {!liveMatch.tossWinner ? (
            canJoinMatch ? (
              <div className="tossCallBox">
                <div className="linePills" style={{ justifyContent: "center", marginBottom: 10 }}>
                  {["Heads", "Tails"].map((c) => (
                    <button
                      type="button"
                      key={c}
                      className={tossCall === c ? "activeBowl" : ""}
                      onClick={() => setTossCall(c)}
                    >
                      Call {c}
                    </button>
                  ))}
                </div>
                <button type="button" className="orangeCta" onClick={() => onMatchAction("tossFlip", { call: tossCall })}>
                  <Coins size={16} /> Flip Coin ({tossCall})
                </button>
              </div>
            ) : (
              <div className="emptyNote">Waiting for captains / host to flip the coin…</div>
            )
          ) : (
            <div className="tossWonBox">
              <div className="tossWinText">
                <Sparkles size={14} /> {liveMatch.coinFace ? `${liveMatch.coinFace}! ` : ""}
                <b>{TEAM_META[liveMatch.tossWinner]?.short || liveMatch.tossWinner}</b> won the toss!
              </div>
              {canChooseToss ? (
                <div className="tossChoiceRow">
                  <button type="button" className="bidGreenBtn" onClick={() => onMatchAction("tossDecision", { choice: "bat" })}>
                    🏏 Bat First
                  </button>
                  <button type="button" className="bidOrangeBtn" onClick={() => onMatchAction("tossDecision", { choice: "bowl" })}>
                    🎯 Bowl First
                  </button>
                </div>
              ) : (
                <div className="emptyNote">Waiting for {TEAM_META[liveMatch.tossWinner]?.short} owner to choose Bat or Bowl…</div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. Pre-Match Squad & Playing XI Selection Screen
  if (liveMatch.phase === "squadSetup") {
    const activeTeam = setupSide === "B" ? liveMatch.teamB : liveMatch.teamA;
    const pool = setupSide === "B" ? liveMatch.squadPoolB || [] : liveMatch.squadPoolA || [];
    const setup = setupSide === "B" ? liveMatch.setupB : liveMatch.setupA;
    const canEditThisTeam = canControlTeam(activeTeam);
    const reqA = Math.min(11, (liveMatch.squadPoolA || []).length);
    const reqB = Math.min(11, (liveMatch.squadPoolB || []).length);
    const reqXI = Math.min(11, pool.length);
    const xiPlayers = (setup?.xiIds || []).map((id) => pool.find((p) => p.id === id)).filter(Boolean);
    const benchPlayers = pool.filter((p) => !setup?.xiIds?.includes(p.id));
    const bowlCount = xiPlayers.length;

    return (
      <div className="matchPlayWrap">
        <div className="stadiumCard">
          <div className="stadiumTop">
            <span className="matchStagePill">1. MATCH OVERS & PLAYING XI</span>
            <small className="tossMetaNote">Confirm Overs & Lock Both XIs → Coin Toss</small>
          </div>

          {/* Pre-Match Overs Selection Card */}
          {(() => {
            const curOvers = liveMatch.maxOvers || 20;
            const maxBowlOv = getMaxBowlerOvers(curOvers);
            const ppInfo = getPowerplayLimits(0, curOvers);
            return (
              <div className="oversSetupBox">
                <div className="oversSetupHead">
                  <div>
                    <b>Select Match Overs</b>
                    <small>
                      Format: <b>{curOvers} Overs</b> · Max <b>{maxBowlOv} ov</b>/bowler · Powerplay: <b>1–{ppInfo.ppOvers} ov</b>
                    </small>
                  </div>
                  <span className={`oversLockPill ${liveMatch.oversConfirmed ? "locked" : ""}`}>
                    {liveMatch.oversConfirmed ? `🔒 Locked: ${curOvers} Ov` : "Pending Confirmation"}
                  </span>
                </div>

                {isHost && !liveMatch.oversConfirmed ? (
                  <div className="oversSetupActions">
                    <div className="oversPresetPills">
                      {MATCH_OVER_PRESETS.map((ov) => (
                        <button
                          type="button"
                          key={ov}
                          className={curOvers === ov ? "active" : ""}
                          onClick={() => {
                            setCustomOversInput(String(ov));
                            onMatchAction("setMatchOvers", { maxOvers: ov });
                          }}
                        >
                          {ov} Overs
                        </button>
                      ))}
                    </div>
                    <div className="customOversRow">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={customOversInput}
                        onChange={(e) => setCustomOversInput(e.target.value)}
                        onBlur={() => {
                          const v = Number(customOversInput);
                          if (v >= 1 && v <= 50 && v !== curOvers) onMatchAction("setMatchOvers", { maxOvers: v });
                        }}
                        aria-label="Custom match overs"
                      />
                      <button
                        type="button"
                        className="tournSecBtn"
                        onClick={() => onMatchAction("setMatchOvers", { maxOvers: Number(customOversInput) || curOvers })}
                      >
                        Set Custom
                      </button>
                      <button
                        type="button"
                        className="tournSecBtn"
                        onClick={() => {
                          setCustomOversInput("50");
                          onMatchAction("setMatchOvers", { maxOvers: 50 });
                        }}
                      >
                        ODI (50 Ov)
                      </button>
                      <button
                        type="button"
                        className="bidGreenBtn"
                        onClick={() => onMatchAction("confirmMatchOvers", { maxOvers: curOvers })}
                      >
                        <Check size={14} /> Confirm {curOvers} Overs
                      </button>
                    </div>

                    <div className="matchSettingsGrid">
                      <label className="settingSelectBox">
                        <small>Stadium</small>
                        <select
                          className="turnSelect"
                          value={liveMatch.stadium || "wankhede"}
                          onChange={(e) =>
                            onMatchAction("configureMatchSettings", { settings: { stadium: e.target.value } })
                          }
                        >
                          {STADIUMS.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="settingSelectBox">
                        <small>Pitch Condition</small>
                        <select
                          className="turnSelect"
                          value={liveMatch.pitchType || "balanced"}
                          onChange={(e) =>
                            onMatchAction("configureMatchSettings", { settings: { pitchType: e.target.value } })
                          }
                        >
                          {PITCH_TYPES.map((pt) => (
                            <option key={pt.id} value={pt.id}>
                              {pt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="settingSelectBox">
                        <small>Match Time</small>
                        <select
                          className="turnSelect"
                          value={liveMatch.dayNight || "night"}
                          onChange={(e) =>
                            onMatchAction("configureMatchSettings", { settings: { dayNight: e.target.value } })
                          }
                        >
                          <option value="night">Night Match (Floodlights)</option>
                          <option value="day">Day Match (Sunlight)</option>
                        </select>
                      </label>
                      <label className="settingSelectBox">
                        <small>Batting Difficulty</small>
                        <select
                          className="turnSelect"
                          value={liveMatch.difficulty || "pro"}
                          onChange={(e) =>
                            onMatchAction("configureMatchSettings", { settings: { difficulty: e.target.value } })
                          }
                        >
                          {Object.values(MATCH_DIFFICULTIES).map((df) => (
                            <option key={df.id} value={df.id}>
                              {df.label} (±{df.perfectMs}ms window)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="settingSelectBox">
                        <small>Toss Rule</small>
                        <select
                          className="turnSelect"
                          value={liveMatch.tossMode || "coin"}
                          onChange={(e) =>
                            onMatchAction("configureMatchSettings", { settings: { tossMode: e.target.value } })
                          }
                        >
                          <option value="coin">Coin Toss (Heads / Tails)</option>
                          <option value="direct">Direct Bat First ({TEAM_META[liveMatch.directBatFirst || liveMatch.teamA]?.code})</option>
                        </select>
                      </label>
                      {liveMatch.tossMode === "direct" && (
                        <label className="settingSelectBox">
                          <small>Bat First Team</small>
                          <select
                            className="turnSelect"
                            value={liveMatch.directBatFirst || liveMatch.teamA}
                            onChange={(e) =>
                              onMatchAction("configureMatchSettings", { settings: { directBatFirst: e.target.value } })
                            }
                          >
                            <option value={liveMatch.teamA}>{TEAM_META[liveMatch.teamA]?.short}</option>
                            <option value={liveMatch.teamB}>{TEAM_META[liveMatch.teamB]?.short}</option>
                          </select>
                        </label>
                      )}
                      <label className="settingSelectBox">
                        <small>Ball Speed Mode</small>
                        <select
                          className="turnSelect"
                          value={liveMatch.practiceMode ? "practice" : "match"}
                          onChange={(e) =>
                            onMatchAction("configureMatchSettings", {
                              settings: { practiceMode: e.target.value === "practice" }
                            })
                          }
                        >
                          <option value="match">Standard Playable Speed</option>
                          <option value="practice">Practice Mode (Extra Slow + Wide Timing)</option>
                        </select>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="emptyNote" style={{ marginTop: 6 }}>
                    {STADIUMS.find((s) => s.id === (liveMatch.stadium || "wankhede"))?.name} ·{" "}
                    {liveMatch.dayNight === "day" ? "Day Match" : "Night Match"} ·{" "}
                    {PITCH_TYPES.find((p) => p.id === (liveMatch.pitchType || "balanced"))?.label} ·{" "}
                    {MATCH_DIFFICULTIES[liveMatch.difficulty || "pro"]?.label} Difficulty
                  </div>
                )}
              </div>
            );
          })()}

          <div className="tournSubTabs">
            <button type="button" className={setupSide === "A" ? "active" : ""} onClick={() => setSetupSide("A")}>
              <Logo team={liveMatch.teamA} size={18} /> {TEAM_META[liveMatch.teamA]?.code}{" "}
              {liveMatch.setupA?.confirmed ? "✓" : `(${liveMatch.setupA?.xiIds?.length || 0}/${reqA})`}
            </button>
            <button type="button" className={setupSide === "B" ? "active" : ""} onClick={() => setSetupSide("B")}>
              <Logo team={liveMatch.teamB} size={18} /> {TEAM_META[liveMatch.teamB]?.code}{" "}
              {liveMatch.setupB?.confirmed ? "✓" : `(${liveMatch.setupB?.xiIds?.length || 0}/${reqB})`}
            </button>
          </div>

          <div className="xiToolbar">
            <div>
              <b>{TEAM_META[activeTeam]?.short || activeTeam}</b> · Auction Squad {pool.length} · Selected{" "}
              <b>{xiPlayers.length}/{reqXI}</b> · All {bowlCount} eligible to bat &amp; bowl
            </div>
            {canEditThisTeam && !setup?.confirmed && (
              <div className="xiToolBtns">
                <button type="button" className="tournSecBtn" onClick={() => onMatchAction("autoPickXI", { team: activeTeam })}>
                  <RefreshCw size={12} /> Auto-Pick Squad
                </button>
                <button
                  type="button"
                  className="bidGreenBtn"
                  disabled={xiPlayers.length !== reqXI || !setup?.wkId}
                  onClick={() => onMatchAction("confirmXI", { team: activeTeam })}
                >
                  <Check size={14} /> Confirm Playing Squad
                </button>
              </div>
            )}
          </div>

          {setup?.confirmed && (
            <div className="chaseBar" style={{ marginBottom: 10 }}>
              ✓ <b>{TEAM_META[activeTeam]?.short}</b> Playing XI locked in!{" "}
              {liveMatch.setupA?.confirmed && liveMatch.setupB?.confirmed
                ? !liveMatch.oversConfirmed
                  ? "Host: click Confirm Overs above to start the Coin Toss!"
                  : "Starting Coin Toss…"
                : "Waiting for opponent team to confirm."}
            </div>
          )}

          {!canEditThisTeam && !setup?.confirmed && (
            <div className="emptyNote" style={{ marginBottom: 8 }}>
              Viewing {TEAM_META[activeTeam]?.short} lineup (managed by their team owner).
            </div>
          )}

          <div className="xiPreviewGrid">
            <div className="xiCol">
              <div className="xiHead">
                <b>Playing Squad — Batting Order ({xiPlayers.length}/{reqXI})</b>
              </div>
              {xiPlayers.map((p, idx) => (
                <div className="xiEditRow" key={p.id}>
                  <div className="xiPlayerInfo">
                    <span className="xiPos">{idx + 1}</span>
                    <div>
                      <b>{p.name}</b>
                      <small>
                        {p.role} · Bat {p.batSkill} / Bowl {p.bowlSkill}
                      </small>
                    </div>
                  </div>
                  <div className="xiRowActions">
                    {canEditThisTeam && !setup?.confirmed && (
                      <>
                        <button
                          type="button"
                          className={`wkChip ${setup?.capId === p.id ? "active" : ""}`}
                          title="Set Captain"
                          onClick={() => onMatchAction("setCaptainRole", { team: activeTeam, playerId: p.id, roleType: "captain" })}
                        >
                          C
                        </button>
                        <button
                          type="button"
                          className={`wkChip ${setup?.vcId === p.id ? "active" : ""}`}
                          title="Set Vice-Captain"
                          onClick={() => onMatchAction("setCaptainRole", { team: activeTeam, playerId: p.id, roleType: "viceCaptain" })}
                        >
                          VC
                        </button>
                        <button
                          type="button"
                          className={`wkChip ${setup?.wkId === p.id ? "active" : ""}`}
                          title="Set Wicketkeeper"
                          onClick={() => onMatchAction("setWicketkeeper", { team: activeTeam, playerId: p.id })}
                        >
                          WK
                        </button>
                        <button
                          type="button"
                          className="orderBtn"
                          disabled={idx === 0}
                          onClick={() => onMatchAction("moveBatterOrder", { team: activeTeam, playerId: p.id, dir: -1 })}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          className="orderBtn"
                          disabled={idx === xiPlayers.length - 1}
                          onClick={() => onMatchAction("moveBatterOrder", { team: activeTeam, playerId: p.id, dir: 1 })}
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          className="remBtn"
                          onClick={() => onMatchAction("toggleXIPlayer", { team: activeTeam, playerId: p.id })}
                        >
                          −
                        </button>
                      </>
                    )}
                    {(!canEditThisTeam || setup?.confirmed) && setup?.wkId === p.id && <span className="wkChip active">WK</span>}
                  </div>
                </div>
              ))}
            </div>

            <div className="xiCol">
              <div className="xiHead">
                <b>Substitutes Bench ({benchPlayers.length})</b>
              </div>
              {benchPlayers.length === 0 ? (
                <div className="emptyNote">All squad players are in Playing XI.</div>
              ) : (
                benchPlayers.map((p) => (
                  <div className="xiEditRow" key={p.id}>
                    <div className="xiPlayerInfo">
                      <div>
                        <b>{p.name}</b>
                        <small>
                          {p.role} · Bat {p.batSkill} / Bowl {p.bowlSkill}
                        </small>
                      </div>
                    </div>
                    {canEditThisTeam && !setup?.confirmed && (
                      <button
                        type="button"
                        className="addSubBtn"
                        disabled={xiPlayers.length >= reqXI}
                        onClick={() => onMatchAction("toggleXIPlayer", { team: activeTeam, playerId: p.id })}
                      >
                        + Add
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Innings Break / Super Over Break
  if (liveMatch.phase === "inningsBreak" || liveMatch.phase === "superOverBreak") {
    const firstInn = liveMatch.phase === "superOverBreak" ? liveMatch.superOver?.innings1 : liveMatch.innings1;
    const target = liveMatch.phase === "superOverBreak" ? liveMatch.superOver?.target : liveMatch.target;
    return (
      <div className="matchPlayWrap">
        <div className="stadiumCard breakCard">
          <div className="matchStagePill">{liveMatch.phase === "superOverBreak" ? "SUPER OVER BREAK" : "INNINGS BREAK"}</div>
          <h3>
            {TEAM_META[firstInn.battingTeam]?.short}: {firstInn.runs}/{firstInn.wickets} ({ballsToOvers(firstInn.legalBalls)} ov)
            {firstInn.isAllOut ? " · ALL OUT!" : ""}
          </h3>
          {firstInn.endReason && <small style={{ color: "#fbbf24", fontWeight: 700 }}>{firstInn.endReason}</small>}
          <div className="targetCallout">
            {TEAM_META[firstInn.bowlingTeam]?.short} need <b>{target}</b> runs to win
          </div>
          {canJoinMatch ? (
            <button type="button" className="orangeCta" onClick={() => onMatchAction("startSecondInnings")}>
              <Play size={15} fill="currentColor" /> Start 2nd Innings Chase
            </button>
          ) : (
            <div className="emptyNote">Waiting for 2nd innings to begin…</div>
          )}
          <FullScorecardTables inn={firstInn} />
        </div>
      </div>
    );
  }

  // 4. Match Completed View
  if (liveMatch.phase === "completed") {
    return (
      <div className="matchPlayWrap">
        <div className="trophyCard matchResultHero">
          <div className="trophyLabel">
            <Trophy size={13} /> {liveMatch.label.toUpperCase()} RESULT · {liveMatch.maxOvers || 20} OVERS
          </div>
          <div className="trophyTeamRow">
            <Logo team={liveMatch.winner} size={42} />
            <div>
              <h3>{liveMatch.margin}</h3>
              <small>POTM: {liveMatch.pom}</small>
            </div>
          </div>
          {isHost ? (
            <button type="button" className="orangeCta" onClick={() => onMatchAction("closeMatchView")}>
              Continue to Tournament Bracket →
            </button>
          ) : (
            <div className="emptyNote" style={{ marginTop: 10 }}>
              Bracket updated! Waiting for host to continue…
            </div>
          )}
        </div>

        <div className="lobbyCard tabsCard">
          <div className="tournSubTabs threeCols">
            <button type="button" className={subTab === "inn1" ? "active" : ""} onClick={() => setSubTab("inn1")}>
              {TEAM_META[liveMatch.innings1?.battingTeam]?.code} Inn
            </button>
            <button type="button" className={subTab === "inn2" ? "active" : ""} onClick={() => setSubTab("inn2")}>
              {TEAM_META[liveMatch.innings2?.battingTeam]?.code} Inn
            </button>
            <button type="button" className={subTab === "commentary" ? "active" : ""} onClick={() => setSubTab("commentary")}>
              Summary
            </button>
          </div>
          <div className="tournTabBody">
            {subTab === "inn1" ? (
              <FullScorecardTables inn={liveMatch.innings1} />
            ) : subTab === "inn2" ? (
              <FullScorecardTables inn={liveMatch.innings2} />
            ) : (
              <div className="summaryBoth">
                <FullScorecardTables inn={liveMatch.innings1} />
                <FullScorecardTables inn={liveMatch.innings2} />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 5. Live Ball-by-Ball Gameplay
  if (!inn) return null;
  const maxBowlerOvers = getMaxBowlerOvers(inn.maxOvers, inn.bowlers.length);
  const maxBallsPerBowler = maxBowlerOvers * 6;
  const striker = inn.strikerIndex !== null ? inn.batters[inn.strikerIndex] : null;
  const nonStriker = inn.nonStrikerIndex !== null ? inn.batters[inn.nonStrikerIndex] : null;
  const currentBowler = inn.bowlers.find((b) => b.id === inn.currentBowlerId) || null;
  const activeTarget =
    liveMatch.phase === "innings2" ? liveMatch.target : liveMatch.phase === "superOver2" ? liveMatch.superOver?.target : null;
  const ballsRemaining = Math.max(0, inn.maxOvers * 6 - inn.legalBalls);
  const runsNeeded = activeTarget ? Math.max(0, activeTarget - inn.runs) : null;
  const rrr = runsNeeded !== null && ballsRemaining > 0 ? calcRunRate(runsNeeded, ballsRemaining) : "0.00";

  const canBatControl = canControlTeam(inn.battingTeam);
  const canBowlControl = canControlTeam(inn.bowlingTeam);
  const lastSixDeliveries = inn.commentary.slice(0, 6).reverse();

  const bowlTeamHasHuman = hasHumanOwner(inn.bowlingTeam);
  const batTeamHasHuman = hasHumanOwner(inn.battingTeam);
  const turn = inn.turnPhase;
  const isBowlingTurn = turn === "SELECT_BOWLER" || turn === "BOWLER_SELECT_DELIVERY";
  const isBattingTurn = turn === "SELECT_OPENERS" || turn === "NEED_NEXT_BATTER" || turn === "BATTER_SELECT_SHOT";
  const activeTurnTeam = isBowlingTurn ? inn.bowlingTeam : inn.battingTeam;
  const activeTurnIsAI = (isBowlingTurn && !bowlTeamHasHuman) || (isBattingTurn && !batTeamHasHuman);

  const otherBowlEligible = inn.bowlers.filter((b) => b.balls < maxBallsPerBowler).length > 1;
  const pendingDeliveryMeta = inn.pendingDelivery ? DELIVERY_OPTIONS.find((d) => d.id === inn.pendingDelivery.delivery) : null;

  // Squad & subs view variables for active tab
  const myMatchSide = myTeam === liveMatch.teamB ? "B" : "A";
  const activeSubTeam = myMatchSide === "B" ? liveMatch.teamB : liveMatch.teamA;
  const activeSubXI = myMatchSide === "B" ? liveMatch.xiB || [] : liveMatch.xiA || [];
  const activeSubBench = myMatchSide === "B" ? liveMatch.subsB || [] : liveMatch.subsA || [];
  const activeSubsUsed = myMatchSide === "B" ? liveMatch.subsUsedB || 0 : liveMatch.subsUsedA || 0;

  return (
    <div className="matchPlayWrap">
      <section className="stadiumCard">
        <div className="stadiumTop">
          <span className="matchStagePill">
            {isSuperOver ? "⚡ SUPER OVER" : `${liveMatch.label} · ${inn.maxOvers} OV`}
          </span>
          {inn.freeHit && <span className="freeHitPill">FREE HIT!</span>}
          <span className="crrPill">CRR {calcRunRate(inn.runs, inn.legalBalls)}</span>
        </div>

        <div className="scoreBanner">
          <div className="scoreTeamLeft">
            <Logo team={inn.battingTeam} size={38} />
            <div>
              <b>{TEAM_META[inn.battingTeam]?.short || inn.battingTeam}</b>
              <small>vs {TEAM_META[inn.bowlingTeam]?.code}</small>
            </div>
          </div>
          <div className="scoreBigRight">
            <b>
              {inn.runs}/{inn.wickets}
            </b>
            <small>
              {ballsToOvers(inn.legalBalls)} / {inn.maxOvers}.0 ov · {ballsRemaining}b left
            </small>
          </div>
        </div>

        {activeTarget !== null && (
          <div className="chaseBar">
            <span>
              Target: <b>{activeTarget}</b>
            </span>
            <span>
              Need <b>{runsNeeded}</b> off <b>{ballsRemaining}</b>b
            </span>
            <span>
              RRR: <b>{rrr}</b>
            </span>
          </div>
        )}

        <div className="thisOverRow">
          <small>LAST 6 BALLS:</small>
          <div className="ballPills">
            {lastSixDeliveries.length === 0 ? (
              <span className="ballEmpty">Match starting</span>
            ) : (
              lastSixDeliveries.map((c, i) => (
                <span
                  key={i}
                  className={`ballChip ${
                    c.badge === "W"
                      ? "w"
                      : c.badge === "4" || c.badge === "6"
                        ? "bound"
                        : c.badge.startsWith("WD") || c.badge.startsWith("NB")
                          ? "ext"
                          : ""
                  }`}
                >
                  {c.badge}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Interactive Field & Ball Trajectory Visualizer */}
        <PitchArena
          inn={inn}
          stadium={liveMatch.stadium || "wankhede"}
          dayNight={liveMatch.dayNight || "night"}
          difficulty={liveMatch.difficulty || "pro"}
          practiceMode={Boolean(liveMatch.practiceMode)}
          replayFrame={replayFrame}
          replaySlowMo={replaySlowMo}
          onReplayFinished={() => setReplayFrame(null)}
          camera={camera}
          onChangeCamera={(cam) => {
            setCamera(cam);
            if (cam !== "aerial") setFieldEditMode(false);
          }}
          fieldEditMode={fieldEditMode}
          selectedFieldSlot={selectedFieldSlot}
          onSelectFieldSlot={setSelectedFieldSlot}
          onDropFielder={(slot, angleDeg, distPct) =>
            onMatchAction("setFielderPosition", { slot, angleDeg, distPct })
          }
          canBowlControl={canBowlControl}
          canBatControl={canBatControl}
          selectedPitchSpot={{ pitchX, pitchY }}
          onPickPitchSpot={(nx, ny) => {
            setPitchX(nx);
            setPitchY(ny);
          }}
          selectedShotAngle={shotDirectionDeg}
          approachClockRef={approachClockRef}
          onApproachMiss={(seq) => {
            if (seq === inn.ballSeq && canBatControl && swungSeqRef.current !== seq) {
              swungSeqRef.current = seq;
              onMatchAction("submitShot", {
                shot: "missed_leave",
                shotDirectionDeg,
                timingOffsetMs: 950,
                ballDistanceM: -3.2,
                seq
              });
            }
          }}
        />

        {/* Fixed Swing Action Bar right below the pitch so ground + ball + swing button stay visible together */}
        {canSwingHere && (
          <div className="dockedSwingBar">
            <button type="button" className="swingBigBtn" onClick={() => triggerSwing()}>
              🏏 SWING BAT NOW! <small>({SHOT_OPTIONS.find((s) => s.id === shot)?.label || "Drive"} · or press SPACE)</small>
            </button>
          </div>
        )}

        {/* Replay & Highlights Bar (never touches scores or blocks play) */}
        {(inn.lastReplay || (inn.highlights && inn.highlights.length > 0)) && turn !== "BATTER_SELECT_SHOT" && turn !== "BALL_IN_PLAY" && (
          <div className="replayBar">
            {inn.lastReplay && (
              <>
                <button
                  type="button"
                  className="tournSecBtn"
                  onClick={() => {
                    setReplaySlowMo(false);
                    setReplayFrame(replayFrame ? null : inn.lastReplay);
                  }}
                >
                  {replayFrame ? "⏹ Stop Replay" : "🎬 Replay Last Ball"}
                </button>
                <button
                  type="button"
                  className="tournSecBtn"
                  onClick={() => {
                    setReplaySlowMo(true);
                    setReplayFrame(inn.lastReplay);
                  }}
                >
                  🐢 Slow-Mo (0.45x)
                </button>
              </>
            )}
            {(inn.highlights || []).slice(0, 4).map((hl) => (
              <button
                type="button"
                key={hl.seq}
                className={`hlChip ${hl.isWicket ? "wkt" : "bnd"}`}
                onClick={() => {
                  setReplaySlowMo(true);
                  setReplayFrame(hl);
                }}
              >
                {hl.over}: {hl.badge}
              </button>
            ))}
          </div>
        )}

        {/* Crease & Bowler Live Panels */}
        <div className="creaseGrid">
          {[
            { b: striker, onStrike: true, emptyLabel: turn === "NEED_NEXT_BATTER" ? "Selecting new batter…" : "Select Opener #1" },
            { b: nonStriker, onStrike: false, emptyLabel: "Select Opener #2" }
          ].map(({ b, onStrike, emptyLabel }, idx) => (
            <div className={`creaseBox ${onStrike ? "striker" : ""}`} key={idx}>
              {b ? (
                <>
                  <div className="creaseName">
                    <b>
                      {b.name} {onStrike && <span className="strikeStar">*</span>}
                    </b>
                    <small>SR {calcStrikeRate(b.runs, b.balls)}</small>
                  </div>
                  <div className="creaseNums">
                    <b>
                      {b.runs} <small>({b.balls})</small>
                    </b>
                    <span>
                      4s:{b.fours} · 6s:{b.sixes}
                    </span>
                  </div>
                </>
              ) : (
                <div className="creaseName">
                  <small>{emptyLabel}</small>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="bowlerStrip">
          <div>
            <small>CURRENT BOWLER</small>
            <b>{currentBowler ? currentBowler.name : "Selecting bowler…"}</b>
          </div>
          {currentBowler && (
            <div className="bowlerFigs">
              <span>
                {ballsToOvers(currentBowler.balls)}-{currentBowler.runs}-{currentBowler.wickets}
              </span>
              <small>Econ {calcEconomy(currentBowler.runs, currentBowler.balls)}</small>
            </div>
          )}
        </div>

        {/* TURN PHASE CONTROLS */}
        {turn === "SELECT_OPENERS" && (
          <div className="playControlsBox">
            <div className="turnHeader">
              <Users size={14} /> <b>Select Opening Batsmen ({TEAM_META[inn.battingTeam]?.short})</b>
            </div>
            {canBatControl ? (
              <>
                <div className="tacticRow">
                  <div className="tacticCol">
                    <small>Striker (#1)</small>
                    <select className="turnSelect" value={opener1} onChange={(e) => setOpener1(e.target.value)}>
                      {inn.batters.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.role} · Bat {b.batSkill})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="tacticCol">
                    <small>Non-Striker (#2)</small>
                    <select className="turnSelect" value={opener2} onChange={(e) => setOpener2(e.target.value)}>
                      {inn.batters.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.role} · Bat {b.batSkill})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="bidGreenBtn"
                  disabled={!opener1 || !opener2 || opener1 === opener2}
                  onClick={() => onMatchAction("confirmOpeners", { strikerId: opener1, nonStrikerId: opener2 })}
                >
                  🏏 Send Openers to Crease
                </button>
              </>
            ) : (
              <div className="emptyNote">Waiting for {TEAM_META[inn.battingTeam]?.short} owner to select openers…</div>
            )}
          </div>
        )}

        {turn === "NEED_NEXT_BATTER" && (
          <div className="playControlsBox">
            <div className="turnHeader">
              <Users size={14} /> <b>Wicket Fallen! Select Next Batsman ({TEAM_META[inn.battingTeam]?.short})</b>
            </div>
            {canBatControl ? (
              <div className="bowlerChips">
                {inn.batters
                  .filter((b) => !b.out && !b.batted)
                  .map((b) => (
                    <button
                      type="button"
                      key={b.id}
                      className="tournSecBtn"
                      onClick={() => onMatchAction("selectNextBatter", { batterId: b.id })}
                    >
                      {b.name} <small>({b.role.slice(0, 3)} · {b.batSkill})</small>
                    </button>
                  ))}
              </div>
            ) : (
              <div className="emptyNote">Waiting for {TEAM_META[inn.battingTeam]?.short} owner to send next batsman…</div>
            )}
          </div>
        )}

        {turn === "SELECT_BOWLER" && (
          <div className="playControlsBox">
            <div className="turnHeader">
              <Shield size={14} />{" "}
              <b>
                Select Bowler for Over #{Math.floor(inn.legalBalls / 6) + 1}/{inn.maxOvers} (Max {maxBowlerOvers} ov/bowler)
              </b>
            </div>
            {canBowlControl ? (
              <div className="bowlerGrid">
                {inn.bowlers.map((bw) => {
                  const maxed = bw.balls >= maxBallsPerBowler;
                  const consecutive = inn.lastOverBowlerId === bw.id && otherBowlEligible;
                  const disabled = maxed || consecutive;
                  const leftBalls = Math.max(0, maxBallsPerBowler - bw.balls);
                  return (
                    <button
                      type="button"
                      key={bw.id}
                      className={`bowlerCardBtn ${disabled ? "disabled" : ""}`}
                      disabled={disabled}
                      onClick={() => onMatchAction("setBowler", { bowlerId: bw.id })}
                    >
                      <b>{bw.name}</b>
                      <small>
                        {ballsToOvers(bw.balls)}-{bw.runs}-{bw.wickets} · Econ {calcEconomy(bw.runs, bw.balls)} · Left{" "}
                        {ballsToOvers(leftBalls)}
                      </small>
                      {maxed && <span className="capTag">Max {maxBowlerOvers} ov</span>}
                      {consecutive && !maxed && <span className="capTag">Prev over</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="emptyNote">Waiting for {TEAM_META[inn.bowlingTeam]?.short} owner to select next bowler…</div>
            )}
          </div>
        )}

        {turn === "BOWLER_SELECT_DELIVERY" && (
          <div className="playControlsBox">
            <div className="turnHeader">
              <Shield size={14} /> <b>Step 1 · Bowling Placement & Delivery ({TEAM_META[inn.bowlingTeam]?.short})</b>
              <span className="deliveryCueBadge">
                {describePitchTarget(pitchX, pitchY)} · {speedKmh} km/h
              </span>
            </div>
            {canBowlControl ? (
              <>
                <div className="lineRow">
                  <small>Bowling Line:</small>
                  <div className="linePills">
                    {BOWLING_LINES.map((ln) => (
                      <button
                        type="button"
                        key={ln.id}
                        className={Math.abs(pitchX - ln.pitchX) <= 0.11 ? "activeBowl" : ""}
                        onClick={() => setPitchX(ln.pitchX)}
                      >
                        {ln.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="tacticPills nineGrid">
                  {DELIVERY_OPTIONS.map((d) => (
                    <button
                      type="button"
                      key={d.id}
                      className={delivery === d.id ? "activeBowl" : ""}
                      onClick={() => handleSelectDelivery(d)}
                      title={d.desc}
                    >
                      <b>{d.label}</b>
                      <small>{d.desc}</small>
                    </button>
                  ))}
                </div>

                <div className="lineRow" style={{ marginTop: 6 }}>
                  <small>Speed Tier:</small>
                  <div className="linePills">
                    {SPEED_PRESETS.map((sp) => (
                      <button
                        type="button"
                        key={sp.id}
                        disabled={delivery === "spin" || delivery === "slower_ball"}
                        className={Math.abs(speedKmh - sp.speedKmh) <= 5 ? "activeBowl" : ""}
                        onClick={() => setSpeedKmh(sp.speedKmh)}
                        title={sp.desc}
                      >
                        {sp.label} ({sp.speedKmh})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bowlSlidersGrid">
                  <label className="sliderBox">
                    <span>
                      Speed: <b>{speedKmh} km/h</b>
                    </span>
                    <input
                      type="range"
                      min={delivery === "spin" ? 78 : delivery === "slower_ball" ? 105 : 108}
                      max={delivery === "spin" ? 105 : delivery === "slower_ball" ? 124 : 152}
                      value={speedKmh}
                      onChange={(e) => setSpeedKmh(Number(e.target.value))}
                    />
                  </label>
                  <label className="sliderBox">
                    <span>
                      Swing / Seam:{" "}
                      <b>{swingAmt > 0.12 ? "Out-Swing" : swingAmt < -0.12 ? "In-Swing" : "Straight"}</b> ({swingAmt.toFixed(2)})
                    </span>
                    <input
                      type="range"
                      min={-0.7}
                      max={0.7}
                      step={0.05}
                      value={swingAmt}
                      onChange={(e) => setSwingAmt(Number(e.target.value))}
                    />
                  </label>
                </div>

                <div className="ballActionsRow">
                  <button
                    type="button"
                    className="bidOrangeBtn"
                    onClick={() => {
                      setFieldEditMode(false);
                      onMatchAction("submitDelivery", {
                        delivery,
                        pitchX,
                        pitchY,
                        speedKmh,
                        swingAmt,
                        seq: inn.ballSeq
                      });
                    }}
                  >
                    🎯 Bowl ({DELIVERY_OPTIONS.find((d) => d.id === delivery)?.label} · {speedKmh} km/h)
                  </button>
                  <button
                    type="button"
                    className="tournSecBtn"
                    onClick={() => {
                      const nextEdit = !fieldEditMode;
                      setFieldEditMode(nextEdit);
                      if (nextEdit) setCamera("aerial");
                      setSubTab("fielding");
                    }}
                  >
                    {fieldEditMode ? "Done Editing Field" : "🛸 Edit Field"}
                  </button>
                  {inn.legalBalls % 6 === 0 && inn.bowlers.filter((b) => b.balls < maxBallsPerBowler).length > 1 && (
                    <button
                      type="button"
                      className="tournSecBtn"
                      onClick={() => {
                        const alt = inn.bowlers.find(
                          (b) => b.id !== currentBowler?.id && b.balls < maxBallsPerBowler && b.id !== inn.lastOverBowlerId
                        );
                        if (alt) onMatchAction("setBowler", { bowlerId: alt.id });
                      }}
                    >
                      Switch Bowler
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="emptyNote">
                Waiting for {TEAM_META[inn.bowlingTeam]?.short} bowler ({currentBowler?.name}) to place delivery on pitch map…
              </div>
            )}

            {canBatControl && (
              <div className="batterPreStanceBox">
                <div className="turnHeader" style={{ marginTop: 10 }}>
                  <Users size={13} /> <b>Batter Stance & Crease Position ({striker?.name || TEAM_META[inn.battingTeam]?.short})</b>
                </div>
                <div className="linePills" style={{ marginBottom: 8 }}>
                  {BATTING_STANCES.map((st) => (
                    <button
                      type="button"
                      key={st.id}
                      className={(inn.batterPosition?.stance || "balanced") === st.id ? "active" : ""}
                      onClick={() => onMatchAction("setBatterPosition", { stance: st.id })}
                      title={st.desc}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="lineRow">
                  <small>Crease Guard:</small>
                  <div className="linePills">
                    {[
                      { label: "Leg (-0.45)", val: -0.45 },
                      { label: "Middle (0)", val: 0 },
                      { label: "Off (+0.45)", val: 0.45 }
                    ].map((g) => (
                      <button
                        type="button"
                        key={g.label}
                        className={Math.abs((inn.batterPosition?.creaseX || 0) - g.val) <= 0.12 ? "active" : ""}
                        onClick={() => onMatchAction("setBatterPosition", { creaseX: g.val })}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="bowlSlidersGrid" style={{ marginTop: 6 }}>
                  <label className="sliderBox">
                    <span>
                      Crease Lateral Shift:{" "}
                      <b>
                        {(inn.batterPosition?.creaseX || 0) > 0.08
                          ? `Off +${Number(inn.batterPosition?.creaseX || 0).toFixed(2)}`
                          : (inn.batterPosition?.creaseX || 0) < -0.08
                            ? `Leg ${Number(inn.batterPosition?.creaseX || 0).toFixed(2)}`
                            : "Middle Guard (0.00)"}
                      </b>
                    </span>
                    <input
                      type="range"
                      min={-0.6}
                      max={0.6}
                      step={0.05}
                      value={inn.batterPosition?.creaseX || 0}
                      onChange={(e) => onMatchAction("setBatterPosition", { creaseX: Number(e.target.value) })}
                    />
                  </label>
                  <label className="sliderBox">
                    <span>
                      Pre-Set Shot & Aim:{" "}
                      <b>{SHOT_OPTIONS.find((s) => s.id === shot)?.label}</b> ({shotDirectionDeg > 0 ? `+${shotDirectionDeg}° Off` : `${shotDirectionDeg}° Leg`})
                    </span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                      {SHOT_OPTIONS.slice(0, 6).map((s) => (
                        <button
                          type="button"
                          key={s.id}
                          className={`miniShotChip ${shot === s.id ? "active" : ""}`}
                          onClick={() => handleSelectShot(s)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {turn === "BATTER_SELECT_SHOT" && (
          <div className="playControlsBox">
            <div className="turnHeader">
              <Flame size={14} /> <b>Step 2 · Observe Delivery & Swing Bat ({TEAM_META[inn.battingTeam]?.short})</b>
              {pendingDeliveryMeta && (
                <span className="deliveryCueBadge">
                  {inn.pendingDelivery?.speedKmh || 128} km/h · {pendingDeliveryMeta.label} · {inn.pendingDelivery?.pitchDesc || ""}
                </span>
              )}
            </div>
            {canBatControl ? (
              <>
                <div className="lineRow" style={{ marginBottom: 8 }}>
                  <small>Footwork:</small>
                  <div className="linePills">
                    {BATTING_STANCES.map((st) => (
                      <button
                        type="button"
                        key={st.id}
                        className={(inn.batterPosition?.stance || "balanced") === st.id ? "active" : ""}
                        onClick={() => onMatchAction("setBatterPosition", { stance: st.id })}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="tacticPills nineGrid">
                  {SHOT_OPTIONS.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      className={shot === s.id ? "active" : ""}
                      onClick={() => handleSelectShot(s)}
                      title={s.desc}
                    >
                      <b>{s.label}</b>
                      <small>{s.zone}</small>
                    </button>
                  ))}
                </div>

                <div className="bowlSlidersGrid">
                  <label className="sliderBox">
                    <span>
                      Shot Aim Direction: <b>{shotDirectionDeg > 0 ? `+${shotDirectionDeg}° Off` : shotDirectionDeg < 0 ? `${shotDirectionDeg}° Leg` : "0° Straight"}</b>
                    </span>
                    <input
                      type="range"
                      min={-140}
                      max={140}
                      step={4}
                      value={shotDirectionDeg}
                      onChange={(e) => setShotDirectionDeg(Number(e.target.value))}
                    />
                  </label>
                </div>
              </>
            ) : (
              <div className="emptyNote">
                {inn.pendingDelivery?.speedKmh || 136} km/h {pendingDeliveryMeta?.label} approaching! Waiting for{" "}
                {TEAM_META[inn.battingTeam]?.short} batter ({striker?.name}) to time the shot…
              </div>
            )}
          </div>
        )}

        {turn === "BALL_IN_PLAY" && (
          <div className="playControlsBox" style={{ textAlign: "center" }}>
            <div className="turnHeader" style={{ justifyContent: "center" }}>
              <b>Ball in play! Calculating outcome after delivery completes…</b>
            </div>
          </div>
        )}

        {/* AI control button only if active turn team has NO human player */}
        {activeTurnIsAI && turn !== "BALL_IN_PLAY" && isHost && (
          <div className="aiTurnBar">
            <small>{TEAM_META[activeTurnTeam]?.short} is AI-controlled on this turn:</small>
            <button type="button" className="tournSecBtn" onClick={() => onMatchAction("playAITurn")}>
              🤖 Play AI Turn ({TEAM_META[activeTurnTeam]?.code})
            </button>
          </div>
        )}
      </section>

      <section className="lobbyCard tabsCard">
        <div className="tournSubTabs fiveCols">
          <button type="button" className={subTab === "commentary" ? "active" : ""} onClick={() => setSubTab("commentary")}>
            Commentary
          </button>
          <button type="button" className={subTab === "scorecard" ? "active" : ""} onClick={() => setSubTab("scorecard")}>
            Scorecard
          </button>
          <button type="button" className={subTab === "fielding" ? "active" : ""} onClick={() => setSubTab("fielding")}>
            Fielding
          </button>
          <button type="button" className={subTab === "squad" ? "active" : ""} onClick={() => setSubTab("squad")}>
            Squad & Subs
          </button>
          <button type="button" className={subTab === "fow" ? "active" : ""} onClick={() => setSubTab("fow")}>
            FOW ({inn.fallOfWickets.length})
          </button>
        </div>

        <div className="tournTabBody">
          {subTab === "fielding" && (() => {
            const pp = getPowerplayLimits(inn.legalBalls, inn.maxOvers);
            const outCount = countOutsideFielders(inn.fielders);
            const bowlXI = inn.bowlingTeam === liveMatch.teamA ? liveMatch.xiA || [] : liveMatch.xiB || [];
            const fieldEligiblePlayers = bowlXI.filter((p) => p.id !== inn.wkId && p.id !== inn.currentBowlerId);
            const canEditField = canBowlControl && (turn === "BOWLER_SELECT_DELIVERY" || turn === "SELECT_BOWLER");
            return (
              <div className="fieldTabWrap">
                <div className="ppStatusBar">
                  <span>
                    <b>{pp.label}</b>
                  </span>
                  <span className={`ppBadge ${outCount > pp.maxOutside ? "warn" : ""}`}>
                    Outside Circle: <b>{outCount}/{pp.maxOutside}</b>
                  </span>
                </div>

                {(inn.fielders || []).length === 0 ? (
                  <div className="emptyNote">
                    2-player squad active (1 Bowler + 1 Keeper). Extra outfielders only appear when a team buys 3+ auction players.
                  </div>
                ) : canEditField ? (
                  <>
                    <div className="fieldPresetRow">
                      {Object.values(FIELD_PRESETS).map((pr) => {
                        const outsidePreset = pr.id === "death" ? 5 : pr.id === "balanced" ? 4 : pr.id === "powerplay" ? 2 : 1;
                        const blocked = outsidePreset > pp.maxOutside;
                        return (
                          <button
                            type="button"
                            key={pr.id}
                            className={`tournSecBtn ${inn.fieldPreset === pr.id ? "active" : ""}`}
                            disabled={blocked}
                            onClick={() => onMatchAction("applyFieldPreset", { presetId: pr.id })}
                          >
                            {pr.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="bidOrangeBtn"
                        onClick={() => {
                          setCamera("aerial");
                          setFieldEditMode(true);
                        }}
                      >
                        🛸 Drag on Field Map
                      </button>
                    </div>

                    <div className="fieldSlotsGrid">
                      {(inn.fielders || []).map((f) => (
                        <div
                          className={`fieldSlotCard ${selectedFieldSlot === f.slot ? "selected" : ""}`}
                          key={f.slot}
                          onClick={() => setSelectedFieldSlot(f.slot)}
                        >
                          <div className="fieldSlotHead">
                            <b>#{f.slot + 1} · {f.positionName}</b>
                            <small>{f.distPct > 0.62 ? "Boundary" : "Inside Ring"}</small>
                          </div>
                          <select
                            className="turnSelect"
                            value={FIELD_POSITIONS.some((fp) => fp.name === f.positionName) ? f.positionName : ""}
                            onChange={(e) => {
                              const pos = FIELD_POSITIONS.find((fp) => fp.name === e.target.value);
                              if (pos) {
                                onMatchAction("setFielderPosition", {
                                  slot: f.slot,
                                  angleDeg: pos.angleDeg,
                                  distPct: pos.distPct,
                                  positionName: pos.name
                                });
                              }
                            }}
                          >
                            {!FIELD_POSITIONS.some((fp) => fp.name === f.positionName) && (
                              <option value="">{f.positionName}</option>
                            )}
                            {FIELD_POSITIONS.map((fp) => (
                              <option key={fp.name} value={fp.name}>
                                {fp.name} ({fp.distPct > 0.62 ? "Out" : "In"})
                              </option>
                            ))}
                          </select>
                          <select
                            className="turnSelect"
                            value={f.playerId}
                            onChange={(e) =>
                              onMatchAction("assignFielderPlayer", { slot: f.slot, playerId: e.target.value })
                            }
                          >
                            {fieldEligiblePlayers.map((pl) => (
                              <option key={pl.id} value={pl.id}>
                                {pl.name} ({pl.role.slice(0, 3)})
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="fieldSlotsGrid">
                    {(inn.fielders || []).map((f) => (
                      <div className="fieldSlotCard" key={f.slot}>
                        <div className="fieldSlotHead">
                          <b>{f.positionName}</b>
                          <small>{f.distPct > 0.62 ? "Outside Circle" : "Inside Ring"}</small>
                        </div>
                        <small>{f.playerName}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {subTab === "commentary" && (
            <div className="commList">
              {inn.commentary.length === 0 ? (
                <div className="emptyNote">Ready for the first delivery!</div>
              ) : (
                inn.commentary.map((c, i) => (
                  <div className={`commRow ${c.isWicket ? "wkt" : c.isBoundary ? "bnd" : ""}`} key={i}>
                    <span className="commOver">{c.over}</span>
                    <span className={`ballChip ${c.isWicket ? "w" : c.isBoundary ? "bound" : ""}`}>{c.badge}</span>
                    <span className="commText">{c.text}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === "scorecard" && <FullScorecardTables inn={inn} />}

          {subTab === "squad" && (
            <div className="squadSubsTab">
              <div className="xiToolbar">
                <b>
                  {TEAM_META[activeSubTeam]?.short} Playing XI & Impact Sub ({activeSubsUsed}/{liveMatch.maxSubs || 1} used)
                </b>
              </div>
              {canControlTeam(activeSubTeam) && activeSubsUsed < (liveMatch.maxSubs || 1) && activeSubBench.length > 0 && (
                <div className="subSwapPanel">
                  <small>Impact Substitute: Select unused Playing XI player to replace, then choose bench player:</small>
                  <select className="turnSelect" value={subOutId} onChange={(e) => setSubOutId(e.target.value)}>
                    <option value="">-- Choose Outgoing XI Player --</option>
                    {activeSubXI.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="xiPreviewGrid">
                <div className="xiCol">
                  <div className="xiHead">
                    <b>Playing XI</b>
                  </div>
                  {activeSubXI.map((p, i) => (
                    <div className="xiRow" key={p.id}>
                      <span>
                        {i + 1}. {p.name}
                      </span>
                      <small>{p.role.slice(0, 3).toUpperCase()}</small>
                    </div>
                  ))}
                </div>
                <div className="xiCol">
                  <div className="xiHead">
                    <b>Substitutes ({activeSubBench.length})</b>
                  </div>
                  {activeSubBench.length === 0 ? (
                    <div className="emptyNote">No substitutes available.</div>
                  ) : (
                    activeSubBench.map((p) => (
                      <div className="xiRow" key={p.id}>
                        <span>{p.name}</span>
                        {subOutId && canControlTeam(activeSubTeam) && activeSubsUsed < (liveMatch.maxSubs || 1) ? (
                          <button
                            type="button"
                            className="addSubBtn"
                            onClick={() => {
                              onMatchAction("substitutePlayer", { team: activeSubTeam, outPlayerId: subOutId, inPlayerId: p.id });
                              setSubOutId("");
                            }}
                          >
                            Sub In
                          </button>
                        ) : (
                          <small>{p.role.slice(0, 3).toUpperCase()}</small>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === "fow" && (
            <div className="commList">
              {inn.fallOfWickets.length === 0 ? (
                <div className="emptyNote">No wickets fallen yet.</div>
              ) : (
                inn.fallOfWickets.map((f) => (
                  <div className="commRow wkt" key={f.wicketNo}>
                    <span className="commOver">{f.overs}</span>
                    <b>
                      {f.runs}-{f.wicketNo}
                    </b>
                    <span className="commText">
                      {f.batterName} ({f.bowlerName})
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
