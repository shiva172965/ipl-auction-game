import React, { useMemo, useState } from "react";
import { Award, Calendar, Check, History, List, Pause, Play, Sparkles, Trophy, Tv, Users, X, Zap } from "lucide-react";
import { PLAYERS, TEAMS, TEAM_META } from "./players";
import { createTournament, getTournamentAwards, sortStandings } from "./tournament";
import { ballsToOvers, calcEconomy, calcStrikeRate, getMaxBowlerOvers, MATCH_OVER_PRESETS, STADIUMS } from "./cricketEngine";
import MatchPlayView from "./MatchPlayView";

function TeamLogo({ team, size = 28 }) {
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

function MatchScorecard({ match }) {
  if (!match) return null;
  const i1 = match.innings1;
  const i2 = match.innings2;
  const isCompleted = match.status === "completed";

  return (
    <div className="scorecardCard">
      <div className="scorecardHead">
        <span className="stageChip">
          Match {match.matchNo} · {match.label} ({match.maxOvers || 20} Ov)
        </span>
        {isCompleted ? <span className="doneChip">FINAL</span> : <span className="schedChip">UPCOMING</span>}
      </div>

      {isCompleted && i1 && i2 ? (
        <>
          <div className="inningsRow">
            <div className={`innTeam ${match.winner === i1.team ? "win" : ""}`}>
              <TeamLogo team={i1.team} size={32} />
              <div>
                <b>{TEAM_META[i1.team]?.short || i1.team}</b>
                <small>1st Innings</small>
              </div>
              <div className="innScore">
                <b>
                  {i1.runs}/{i1.wickets}
                </b>
                <small>({i1.overs} ov)</small>
              </div>
            </div>

            <div className={`innTeam ${match.winner === i2.team ? "win" : ""}`}>
              <TeamLogo team={i2.team} size={32} />
              <div>
                <b>{TEAM_META[i2.team]?.short || i2.team}</b>
                <small>2nd Innings</small>
              </div>
              <div className="innScore">
                <b>
                  {i2.runs}/{i2.wickets}
                </b>
                <small>({i2.overs} ov)</small>
              </div>
            </div>
          </div>

          <div className="marginBar">
            <Trophy size={13} /> <b>{match.margin}</b>
            {match.pom && <span className="pomTag">POTM: {match.pom}</span>}
          </div>

          <div className="performersGrid">
            {[i1, i2].map((inn, idx) => {
              const bats = inn.topBatters || [...(inn.batters || [])].filter((b) => b.balls > 0 || b.runs > 0).sort((a, b) => b.runs - a.runs).slice(0, 2);
              const bowls = inn.topBowlers || [...(inn.bowlers || [])].filter((b) => b.balls > 0).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs).slice(0, 2);
              const oversStr = inn.overs || ballsToOvers(inn.legalBalls || 0);
              return (
                <div className="perfCol" key={idx}>
                  <div className="perfTitle">
                    {TEAM_META[inn.team || inn.battingTeam]?.code} ({oversStr} ov)
                  </div>
                  {bats.map((b, bi) => (
                    <div className="perfRow" key={`b-${bi}`}>
                      <span>{b.name}</span>
                      <b>
                        {b.runs} ({b.balls}) · {calcStrikeRate(b.runs, b.balls)}
                      </b>
                    </div>
                  ))}
                  {bowls.map((bw, wi) => (
                    <div className="perfRow bowl" key={`w-${wi}`}>
                      <span>{bw.name}</span>
                      <b>
                        {bw.wickets}/{bw.runs} ({bw.balls ? calcEconomy(bw.runs, bw.balls) : "-"})
                      </b>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="upcomingVs">
          <div className="vsSide">
            <TeamLogo team={match.teamA} size={38} />
            <b>{TEAM_META[match.teamA]?.short || match.teamA}</b>
          </div>
          <span className="vsPill">VS</span>
          <div className="vsSide">
            <TeamLogo team={match.teamB} size={38} />
            <b>{TEAM_META[match.teamB]?.short || match.teamB}</b>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TournamentView({ room, isHost, myTeam, onStep, onMatchAction, onShowSquads, onLeave }) {
  const tournament = useMemo(() => room.tournament || createTournament(room), [room]);
  const [tab, setTab] = useState("bracket");
  const [inspectedMatch, setInspectedMatch] = useState(null);
  const [profilePlayer, setProfilePlayer] = useState(null);
  const rounds = tournament.rounds || [];
  const allMatches = useMemo(() => rounds.flatMap((r) => r.matches || []), [rounds]);
  const elimSet = useMemo(() => new Set(tournament.eliminatedTeams || []), [tournament.eliminatedTeams]);
  const participating = tournament.participatingTeams?.length ? tournament.participatingTeams : TEAMS;
  const nextScheduledInit = allMatches.find((m) => m.status === "scheduled");
  const [pickTeamA, setPickTeamA] = useState(() => nextScheduledInit?.teamA || participating[0] || TEAMS[0]);
  const [pickTeamB, setPickTeamB] = useState(
    () => nextScheduledInit?.teamB || participating.find((t) => t !== (nextScheduledInit?.teamA || participating[0])) || TEAMS[1]
  );

  if (tournament.liveMatch) {
    return (
      <div className="tournWrap">
        <MatchPlayView
          liveMatch={tournament.liveMatch}
          roomMembers={room.members}
          isHost={isHost}
          myTeam={myTeam}
          onMatchAction={onMatchAction}
        />
      </div>
    );
  }

  const completedCount = allMatches.filter((m) => m.status === "completed").length;
  const totalEstimatedMatches = Math.max(1, (tournament.participatingTeams?.length || 1) - 1);
  const nextScheduled = allMatches.find((m) => m.status === "scheduled");
  const activeScorecard = inspectedMatch || tournament.lastMatch || nextScheduled;
  const champMeta = tournament.champion ? TEAM_META[tournament.champion] : null;
  const finalMatch = rounds[rounds.length - 1]?.stage === "final" ? rounds[rounds.length - 1]?.matches?.[0] : null;

  return (
    <div className="tournWrap">
      <div className="tournHeaderCard">
        <div className="tournHeadTop">
          <div>
            <div className="tournEyebrow">
              {tournament.stage === "completed"
                ? "TOURNAMENT COMPLETED"
                : `${tournament.participatingTeams.length} TEAMS · AUTO KNOCKOUT (${completedCount}/${totalEstimatedMatches})`}
            </div>
            <h2 className="tournTitle">IPL Knockout Championship</h2>
          </div>
          <button type="button" className="miniSquadBtn" onClick={onShowSquads}>
            Auction Squads
          </button>
        </div>

        <div className="tournProgressBar">
          <i
            style={{
              width: `${
                tournament.stage === "completed"
                  ? 100
                  : Math.round((completedCount / totalEstimatedMatches) * 100)
              }%`
            }}
          />
        </div>

        {tournament.stage === "completed" && (
          <div className="postAuctionMatchPicker" style={{ marginTop: 10 }}>
            <div className="pickerHeadRow">
              <b>🏏 Play Post-Auction Cricket Match</b>
              <small>Pick any two teams to open Playing XI &amp; ball-by-ball gameplay</small>
            </div>
            <div className="matchTeamPickGrid">
              <label className="pickerCol">
                <small>Team 1</small>
                <select
                  className="turnSelect"
                  disabled={!isHost}
                  value={pickTeamA}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPickTeamA(val);
                    if (val === pickTeamB) setPickTeamB(TEAMS.find((t) => t !== val) || TEAMS[0]);
                  }}
                >
                  {TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {TEAM_META[t]?.short || t} ({room.teams?.[t]?.squad?.length || 0} auction players)
                    </option>
                  ))}
                </select>
              </label>
              <span className="vsSmall">VS</span>
              <label className="pickerCol">
                <small>Team 2</small>
                <select
                  className="turnSelect"
                  disabled={!isHost}
                  value={pickTeamB}
                  onChange={(e) => setPickTeamB(e.target.value)}
                >
                  {TEAMS.filter((t) => t !== pickTeamA).map((t) => (
                    <option key={t} value={t}>
                      {TEAM_META[t]?.short || t} ({room.teams?.[t]?.squad?.length || 0} auction players)
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {isHost ? (
              <button
                type="button"
                className="tournPlayBtn"
                style={{ marginTop: 8, width: "100%", justifyContent: "center" }}
                onClick={() => {
                  setInspectedMatch(null);
                  onMatchAction("startMatch", {
                    teamA: pickTeamA,
                    teamB: pickTeamB,
                    maxOvers: tournament.defaultOvers || 20
                  });
                }}
              >
                <Play size={13} fill="currentColor" /> Play Cricket ({TEAM_META[pickTeamA]?.code} vs {TEAM_META[pickTeamB]?.code})
              </button>
            ) : (
              <div className="emptyNote" style={{ marginTop: 6 }}>
                Waiting for host to launch Play Cricket…
              </div>
            )}
          </div>
        )}

        {tournament.stage !== "completed" && (
          <>
            {completedCount === 0 && tournament.participatingTeams.length >= 3 && (
              <div className="oversSelectBar">
                <small>Tournament Format:</small>
                <div className="oversPresetPills">
                  <button
                    type="button"
                    className={(tournament.format || "knockout") === "knockout" ? "active" : ""}
                    disabled={!isHost}
                    onClick={() => onMatchAction("setTournamentFormat", { format: "knockout" })}
                  >
                    Knockout Bracket
                  </button>
                  <button
                    type="button"
                    className={tournament.format === "league_playoffs" ? "active" : ""}
                    disabled={!isHost}
                    onClick={() => onMatchAction("setTournamentFormat", { format: "league_playoffs" })}
                  >
                    League + Playoffs (Q1/Elim/Final)
                  </button>
                </div>
              </div>
            )}

            <div className="oversSelectBar">
              <small>Select Match Overs:</small>
              <div className="oversPresetPills">
                {MATCH_OVER_PRESETS.map((ov) => (
                  <button
                    type="button"
                    key={ov}
                    className={(tournament.defaultOvers || 20) === ov ? "active" : ""}
                    disabled={!isHost}
                    onClick={() => onMatchAction("setTournamentOvers", { maxOvers: ov })}
                  >
                    {ov} Ov
                  </button>
                ))}
              </div>
              <span className="oversRuleNote">
                Max {getMaxBowlerOvers(tournament.defaultOvers || 20)} ov/bowler
              </span>
            </div>

            {participating.length >= 2 && (
              <div className="postAuctionMatchPicker">
                <div className="pickerHeadRow">
                  <b>🏏 Auction Completed! Select Teams for Live Cricket Match</b>
                  <small>Next step opens Playing XI &amp; Player Selection without reload</small>
                </div>
                <div className="matchTeamPickGrid">
                  <label className="pickerCol">
                    <small>Team 1 (Home)</small>
                    <select
                      className="turnSelect"
                      disabled={!isHost}
                      value={pickTeamA}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPickTeamA(val);
                        if (val === pickTeamB) {
                          const alt = participating.find((t) => t !== val) || TEAMS.find((t) => t !== val);
                          if (alt) setPickTeamB(alt);
                        }
                      }}
                    >
                      {participating.map((t) => (
                        <option key={t} value={t}>
                          {TEAM_META[t]?.short || t} ({room.teams?.[t]?.squad?.length || 0} auction players)
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="vsSmall">VS</span>
                  <label className="pickerCol">
                    <small>Team 2 (Away)</small>
                    <select
                      className="turnSelect"
                      disabled={!isHost}
                      value={pickTeamB}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPickTeamB(val);
                        if (val === pickTeamA) {
                          const alt = participating.find((t) => t !== val) || TEAMS.find((t) => t !== val);
                          if (alt) setPickTeamA(alt);
                        }
                      }}
                    >
                      {TEAMS.filter((t) => participating.includes(t) || t === pickTeamB).map((t) => (
                        <option key={t} value={t} disabled={t === pickTeamA}>
                          {TEAM_META[t]?.short || t} ({room.teams?.[t]?.squad?.length || 0} auction players)
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

            <div className="tournControls">
              {isHost ? (
                <>
                  <button
                    type="button"
                    className="tournPlayBtn"
                    onClick={() => {
                      setInspectedMatch(null);
                      const validTeams = pickTeamA && pickTeamB && pickTeamA !== pickTeamB;
                      onMatchAction("startMatch", {
                        ...(validTeams ? { teamA: pickTeamA, teamB: pickTeamB } : {}),
                        maxOvers: tournament.defaultOvers || 20
                      });
                    }}
                  >
                    <Play size={13} fill="currentColor" /> Play Cricket ({TEAM_META[pickTeamA]?.code || "A"} vs{" "}
                    {TEAM_META[pickTeamB]?.code || "B"} · {tournament.defaultOvers || 20} Ov)
                  </button>
                  <button
                    type="button"
                    className="tournSecBtn"
                    onClick={() => {
                      setInspectedMatch(null);
                      onStep("next");
                    }}
                  >
                    Quick Sim
                  </button>
                  <button
                    type="button"
                    className="tournSecBtn"
                    onClick={() => onStep("toggleAuto")}
                    title="Pause/Resume automatic progression"
                  >
                    {tournament.autoRun ? <Pause size={13} /> : <Play size={13} />}
                    {tournament.autoRun ? "Auto: ON" : "Auto: OFF"}
                  </button>
                  <button
                    type="button"
                    className="tournSecBtn"
                    onClick={() => {
                      setInspectedMatch(null);
                      onStep("all");
                    }}
                  >
                    <Zap size={13} /> Sim All
                  </button>
                </>
              ) : (
                <div className="tournWaitNote">
                  {tournament.autoRun
                    ? "Tournament running automatically — next match in ~3s…"
                    : `Format: ${tournament.defaultOvers || 20} Overs · Waiting for host to start next match…`}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {tournament.champion && champMeta && (
        <section className="trophyCard">
          <div className="trophyGlow">
            <Trophy size={36} />
          </div>
          <div className="trophyLabel">
            <Sparkles size={13} /> TOURNAMENT CHAMPION
          </div>
          <div className="trophyTeamRow">
            <TeamLogo team={tournament.champion} size={46} />
            <div>
              <h3>{tournament.champion}</h3>
              <small>{champMeta.slogan}</small>
            </div>
          </div>
          {tournament.note ? (
            <div className="trophyMargin">{tournament.note}</div>
          ) : (
            finalMatch?.margin && <div className="trophyMargin">Grand Final: {finalMatch.margin}</div>
          )}
          <div className="trophySubGrid">
            <div>
              <small>RUNNER-UP</small>
              <b>{tournament.runnerUp ? TEAM_META[tournament.runnerUp]?.short || tournament.runnerUp : "—"}</b>
            </div>
            <div>
              <small>FINAL POTM</small>
              <b>{tournament.playerOfTournament || "—"}</b>
            </div>
          </div>
        </section>
      )}

      {tournament.note && !tournament.champion && (
        <div className="lobbyCard">
          <div className="emptyNote">{tournament.note}</div>
        </div>
      )}

      <section className="lobbyCard tabsCard tournTabsCard">
        <div className="tournSubTabs fiveCols">
          <button type="button" className={tab === "bracket" ? "active" : ""} onClick={() => setTab("bracket")}>
            <Trophy size={13} /> {tournament.format === "league_playoffs" ? "Fixtures" : "Bracket"}
          </button>
          <button type="button" className={tab === "points" ? "active" : ""} onClick={() => setTab("points")}>
            <List size={13} /> Points
          </button>
          <button type="button" className={tab === "awards" ? "active" : ""} onClick={() => setTab("awards")}>
            <Award size={13} /> Awards
          </button>
          <button type="button" className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}>
            <History size={13} /> History
          </button>
          <button type="button" className={tab === "teams" ? "active" : ""} onClick={() => setTab("teams")}>
            <Users size={13} /> Teams
          </button>
        </div>

        {tab === "bracket" && (
          <div className="tournTabBody">
            {rounds.length === 0 ? (
              <div className="emptyNote">No knockout matches required.</div>
            ) : (
              <div className="roundsStack">
                {rounds.map((r) => (
                  <div className="roundGroupCard" key={r.roundNo}>
                    <div className="roundGroupHead">
                      <b>
                        Round {r.roundNo} · {r.name}
                      </b>
                      {r.byes?.length > 0 && <span className="byeHeadChip">{r.byes.length} BYE</span>}
                    </div>

                    {r.byes?.length > 0 && (
                      <div className="byesStrip">
                        <small>AUTO BYE → NEXT ROUND:</small>
                        <div className="byesList">
                          {r.byes.map((t) => (
                            <span className="byePill" key={t}>
                              <TeamLogo team={t} size={18} />
                              <b>{TEAM_META[t]?.code}</b>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="bracketGrid">
                      {r.matches.map((m) => {
                        const done = m.status === "completed";
                        const scA = done && m.innings1 ? (m.innings1.team === m.teamA ? m.innings1 : m.innings2) : null;
                        const scB = done && m.innings1 ? (m.innings1.team === m.teamB ? m.innings1 : m.innings2) : null;
                        return (
                          <button
                            type="button"
                            key={m.id}
                            className={`bracketNode ${done ? "done" : "ready"} ${r.stage === "final" ? "grandFinal" : ""}`}
                            onClick={() => {
                              if (done) {
                                setInspectedMatch(m);
                                setTab("overview");
                              } else if (isHost) {
                                onMatchAction("startMatch", { matchId: m.id, maxOvers: tournament.defaultOvers || 20 });
                              }
                            }}
                          >
                            <div className="bracketTitle">
                              <span>
                                Match {m.matchNo} · {m.label}
                              </span>
                              {done ? <Check size={12} /> : <Calendar size={12} />}
                            </div>
                            <div className={`bracketTeam ${m.winner === m.teamA ? "winner" : m.loser === m.teamA ? "eliminated" : ""}`}>
                              <TeamLogo team={m.teamA} size={22} />
                              <span>{TEAM_META[m.teamA]?.short || m.teamA}</span>
                              {scA && (
                                <b>
                                  {scA.runs}/{scA.wickets}
                                </b>
                              )}
                            </div>
                            <div className={`bracketTeam ${m.winner === m.teamB ? "winner" : m.loser === m.teamB ? "eliminated" : ""}`}>
                              <TeamLogo team={m.teamB} size={22} />
                              <span>{TEAM_META[m.teamB]?.short || m.teamB}</span>
                              {scB && (
                                <b>
                                  {scB.runs}/{scB.wickets}
                                </b>
                              )}
                            </div>
                            {done && <small className="bracketMargin">{m.margin}</small>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "points" && (() => {
          const table = sortStandings(tournament.teamStats);
          return (
            <div className="tournTabBody">
              <div className="ptsTableWrap">
                <table className="ptsTable">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Team</th>
                      <th>P</th>
                      <th>W</th>
                      <th>L</th>
                      <th>Pts</th>
                      <th>NRR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((row, idx) => {
                      const qual = idx < (table.length >= 4 ? 4 : 2);
                      return (
                        <tr key={row.team} className={qual ? "qualRow" : ""}>
                          <td>{idx + 1}</td>
                          <td>
                            <div className="tblTeam">
                              <TeamLogo team={row.team} size={20} />
                              <b>{TEAM_META[row.team]?.code || row.team}</b>
                              {qual && <span className="qTag">Q</span>}
                            </div>
                          </td>
                          <td>{row.played || 0}</td>
                          <td>{row.won || 0}</td>
                          <td>{row.lost || 0}</td>
                          <td className="ptsCol">{row.pts ?? (row.won || 0) * 2}</td>
                          <td>{Number(row.nrr || 0) >= 0 ? `+${Number(row.nrr || 0).toFixed(3)}` : Number(row.nrr || 0).toFixed(3)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {tab === "awards" && (() => {
          const awards = getTournamentAwards(tournament);
          const allPlayerStats = Object.values(tournament.playerStats || {}).sort(
            (a, b) => b.runs + b.wickets * 20 - (a.runs + a.wickets * 20)
          );
          return (
            <div className="tournTabBody">
              <div className="awardsCardsGrid">
                <div className="awardCard orange">
                  <small>🧢 ORANGE CAP</small>
                  <b>{awards.orangeCap ? `${awards.orangeCap.name} (${awards.orangeCap.runs} runs)` : "No runs yet"}</b>
                </div>
                <div className="awardCard purple">
                  <small>🧢 PURPLE CAP</small>
                  <b>{awards.purpleCap ? `${awards.purpleCap.name} (${awards.purpleCap.wickets} wkts)` : "No wickets yet"}</b>
                </div>
                <div className="awardCard">
                  <small>🏏 BEST BATSMAN</small>
                  <b>{awards.bestBatsman ? `${awards.bestBatsman.name} (${awards.bestBatsman.runs} · 6s:${awards.bestBatsman.sixes})` : "—"}</b>
                </div>
                <div className="awardCard">
                  <small>🎯 BEST BOWLER</small>
                  <b>{awards.bestBowler ? `${awards.bestBowler.name} (${awards.bestBowler.wickets}w/${awards.bestBowler.runsConceded}r)` : "—"}</b>
                </div>
                <div className="awardCard">
                  <small>🧤 BEST FIELDER</small>
                  <b>{awards.bestFielder ? `${awards.bestFielder.name} (${awards.bestFielder.catches}c, ${awards.bestFielder.runOuts}ro)` : "—"}</b>
                </div>
              </div>

              <div className="fullCardHead" style={{ marginTop: 12 }}>
                <b>Player Leaderboard & Profiles (click a player)</b>
              </div>
              {allPlayerStats.length === 0 ? (
                <div className="emptyNote">Play a match to populate tournament career stats.</div>
              ) : (
                <div className="ptsTableWrap">
                  <table className="ptsTable scTable">
                    <thead>
                      <tr>
                        <th>Player</th>
                        <th>M</th>
                        <th>R</th>
                        <th>HS</th>
                        <th>W</th>
                        <th>Best</th>
                        <th>C/RO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allPlayerStats.slice(0, 30).map((st) => (
                        <tr
                          key={st.id}
                          style={{ cursor: "pointer" }}
                          onClick={() => {
                            const base = PLAYERS.find((p) => p.id === st.id) || {};
                            setProfilePlayer({ ...base, ...st });
                          }}
                        >
                          <td>
                            <b>{st.name}</b>
                            <small className="dismissTxt">{TEAM_META[st.team]?.code}</small>
                          </td>
                          <td>{st.matches}</td>
                          <td className="ptsCol">{st.runs}</td>
                          <td>{st.highestScore}</td>
                          <td className="ptsCol">{st.wickets}</td>
                          <td>{st.bestWickets > 0 ? `${st.bestWickets}/${st.bestRuns}` : "—"}</td>
                          <td>{st.catches + st.runOuts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

        {tab === "overview" && (
          <div className="tournTabBody">
            {inspectedMatch && (
              <div className="inspectNotice">
                <span>
                  Viewing Match {inspectedMatch.matchNo} ({inspectedMatch.label})
                </span>
                <button type="button" onClick={() => setInspectedMatch(null)}>
                  Back to Latest
                </button>
              </div>
            )}
            <MatchScorecard match={activeScorecard} />
            {allMatches.filter((m) => m.status === "completed").length > 0 && (
              <div className="historyListBox">
                <div className="fullCardHead" style={{ marginTop: 12 }}>
                  <b>Completed Match History</b>
                </div>
                {allMatches
                  .filter((m) => m.status === "completed")
                  .reverse()
                  .map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      className="historyRowBtn"
                      onClick={() => setInspectedMatch(m)}
                    >
                      <div>
                        <b>
                          Match {m.matchNo} · {m.label} ({m.maxOvers || 20} Ov)
                        </b>
                        <small>
                          {STADIUMS.find((s) => s.id === m.stadium)?.name || "Cricket Stadium"} ·{" "}
                          {m.dayNight === "day" ? "Day" : "Night"} · POTM: {m.pom || "—"}
                        </small>
                      </div>
                      <span className="historyMargin">{m.margin}</span>
                    </button>
                  ))}
              </div>
            )}
            {nextScheduled && activeScorecard?.id !== nextScheduled.id && (
              <div className="nextMatchStrip">
                <small>NEXT UP · {nextScheduled.label}</small>
                <div className="nextMatchTeams">
                  <TeamLogo team={nextScheduled.teamA} size={22} />
                  <b>{TEAM_META[nextScheduled.teamA]?.code}</b>
                  <span>vs</span>
                  <TeamLogo team={nextScheduled.teamB} size={22} />
                  <b>{TEAM_META[nextScheduled.teamB]?.code}</b>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "teams" && (
          <div className="tournTabBody">
            <div className="tournTeamsList">
              {tournament.participatingTeams.map((t) => {
                const st = tournament.teamStats?.[t] || { played: 0, won: 0, lost: 0 };
                const isChamp = tournament.champion === t;
                const isElim = elimSet.has(t);
                const statusText = isChamp ? "CHAMPION" : isElim ? "ELIMINATED" : "ACTIVE";
                return (
                  <div className={`tournTeamRow ${t === myTeam ? "mine" : ""} ${isElim ? "elimRow" : ""}`} key={t}>
                    <TeamLogo team={t} size={28} />
                    <div className="tournTeamMeta">
                      <b>
                        {TEAM_META[t]?.short || t} {t === myTeam && <em>YOU</em>}
                      </b>
                      <small>
                        Played: {st.played} · Won: {st.won} · Lost: {st.lost}
                      </small>
                    </div>
                    <span className={`statusBadge ${isChamp ? "champ" : isElim ? "elim" : "alive"}`}>{statusText}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <button type="button" className="browseBtn" onClick={onLeave}>
        <span>Leave Room</span>
      </button>

      {profilePlayer && (
        <div className="modalBackdrop" onClick={() => setProfilePlayer(null)}>
          <div className="modalCard" onClick={(e) => e.stopPropagation()}>
            <div className="modalHead">
              <b>{profilePlayer.name} — Player Profile</b>
              <button type="button" className="iconBtn sm" onClick={() => setProfilePlayer(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="profileBody">
              <div className="profileMetaRow">
                <span>Role: <b>{profilePlayer.role}</b></span>
                <span>Country: <b>{profilePlayer.country || "India"}</b></span>
              </div>
              <div className="profileMetaRow">
                <span>Batting: <b>{profilePlayer.batStyle || "Right-hand bat"}</b></span>
                <span>Bowling: <b>{profilePlayer.bowlStyle || "Right-arm medium"}</b></span>
              </div>
              <div className="profileStatsGrid">
                <div><small>Matches</small><b>{profilePlayer.matches || 0}</b></div>
                <div><small>Runs</small><b>{profilePlayer.runs || 0}</b></div>
                <div><small>High Score</small><b>{profilePlayer.highestScore || 0}</b></div>
                <div><small>Average</small><b>{profilePlayer.outs ? (profilePlayer.runs / profilePlayer.outs).toFixed(1) : profilePlayer.runs || "0.0"}</b></div>
                <div><small>Strike Rate</small><b>{calcStrikeRate(profilePlayer.runs, profilePlayer.ballsFaced)}</b></div>
                <div><small>4s / 6s</small><b>{profilePlayer.fours || 0} / {profilePlayer.sixes || 0}</b></div>
                <div><small>Wickets</small><b>{profilePlayer.wickets || 0}</b></div>
                <div><small>Economy</small><b>{calcEconomy(profilePlayer.runsConceded, profilePlayer.ballsBowled)}</b></div>
                <div><small>Catches / RO</small><b>{(profilePlayer.catches || 0) + (profilePlayer.runOuts || 0)}</b></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
