import { TEAMS, TEAM_META } from "./players.js";
import {
  applyFieldPreset,
  applyTossDecision,
  assignFielderPlayer,
  autoPickTeamXI,
  clampMatchOvers,
  completeBallDelivery,
  configureMatchSettings,
  confirmMatchOvers,
  confirmOpeners,
  confirmTeamXI,
  createLiveMatch,
  flipTossCoin,
  getActiveInnings,
  moveBatterOrder,
  playFullMatchBallByBall,
  selectNextBatter,
  setActiveBowler,
  setBatterPosition,
  setCaptainRole,
  setFielderPosition,
  setMatchOvers,
  setWicketkeeper,
  startSecondInnings,
  stepAITurnOnce,
  submitBattingShot,
  submitBowlingDelivery,
  substituteMatchPlayer,
  toggleXIPlayer
} from "./cricketEngine.js";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getParticipatingTeams(room) {
  const active = new Set();
  for (const m of Object.values(room?.members || {})) {
    if (m?.team && TEAMS.includes(m.team)) active.add(m.team);
  }
  for (const t of TEAMS) {
    if ((room?.teams?.[t]?.squad?.length || 0) > 0) active.add(t);
  }
  return TEAMS.filter((t) => active.has(t));
}

function getRoundMeta(activeCount, matchCount) {
  if (activeCount === 2) return { stage: "final", name: "Grand Final" };
  if (activeCount === 3 || activeCount === 4) {
    return { stage: "semifinals", name: activeCount === 3 ? "Semi-Final (1 BYE to Final)" : "Semi-Finals" };
  }
  if (activeCount === 8) return { stage: "quarterfinals", name: "Quarter-Finals" };
  return { stage: "round1", name: `Opening Round (${matchCount} ${matchCount === 1 ? "Match" : "Matches"})` };
}

function makeMatch(matchNo, roundNo, roundName, label, teamA, teamB) {
  return {
    id: `m${matchNo}`,
    matchNo,
    roundNo,
    roundName,
    label,
    teamA,
    teamB,
    status: "scheduled",
    winner: null,
    loser: null,
    margin: "",
    pom: null,
    innings1: null,
    innings2: null,
    superOver: null
  };
}

function buildRoundMatches(teamsList, roundNo, startMatchNo) {
  const n = teamsList.length;
  const pow2 = 2 ** Math.floor(Math.log2(n));
  const numMatches = n === pow2 ? n / 2 : n - pow2;
  const playingCount = numMatches * 2;
  const { stage, name } = getRoundMeta(n, numMatches);
  const byes = teamsList.slice(playingCount);
  const matches = [];

  for (let i = 0; i < numMatches; i++) {
    const matchNo = startMatchNo + i;
    const label =
      stage === "final"
        ? "Grand Final"
        : numMatches === 1
          ? name
          : `${name.replace(/s$/, "")} ${i + 1}`;
    matches.push(makeMatch(matchNo, roundNo, name, label, teamsList[i * 2], teamsList[i * 2 + 1]));
  }

  return {
    stage,
    round: {
      roundNo,
      name,
      stage,
      byes,
      matches
    }
  };
}

function buildLeagueMatches(teamsList) {
  const matches = [];
  let matchNo = 1;
  for (let i = 0; i < teamsList.length; i++) {
    for (let j = i + 1; j < teamsList.length; j++) {
      matches.push(makeMatch(matchNo, 1, "League Stage", `Match ${matchNo}`, teamsList[i], teamsList[j]));
      matchNo++;
    }
  }
  return {
    stage: "league",
    round: { roundNo: 1, name: "League Stage", stage: "league", byes: [], matches }
  };
}

export function calcNrr(st) {
  if (!st || !st.ballsFor || !st.ballsBowled) return 0;
  const forRate = st.runsFor / (st.ballsFor / 6);
  const againstRate = st.runsAgainst / (st.ballsBowled / 6);
  return Number((forRate - againstRate).toFixed(3));
}

export function sortStandings(teamStats = {}) {
  return Object.values(teamStats).sort(
    (a, b) => (b.pts || 0) - (a.pts || 0) || (b.nrr || 0) - (a.nrr || 0) || (b.won || 0) - (a.won || 0)
  );
}

export function getTournamentAwards(tourn) {
  const list = Object.values(tourn?.playerStats || {});
  if (!list.length) return {};
  const orangeCap = [...list].sort((a, b) => b.runs - a.runs || a.ballsFaced - b.ballsFaced)[0];
  const purpleCap = [...list].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0];
  const bestBatsman = [...list].sort((a, b) => b.runs + b.sixes * 2 - (a.runs + a.sixes * 2))[0];
  const bestBowler = [...list].sort((a, b) => b.wickets * 24 - b.runsConceded * 0.25 - (a.wickets * 24 - a.runsConceded * 0.25))[0];
  const bestFielder = [...list].sort((a, b) => b.catches + b.runOuts - (a.catches + a.runOuts))[0];
  return {
    orangeCap: orangeCap?.runs > 0 ? orangeCap : null,
    purpleCap: purpleCap?.wickets > 0 ? purpleCap : null,
    bestBatsman: bestBatsman?.runs > 0 ? bestBatsman : null,
    bestBowler: bestBowler?.wickets > 0 ? bestBowler : null,
    bestFielder: bestFielder && bestFielder.catches + bestFielder.runOuts > 0 ? bestFielder : null
  };
}

function aggregateMatchPlayerStats(prevStats = {}, completedMatch) {
  const next = { ...prevStats };
  const ensure = (id, name, team, role = "Player") => {
    if (!id) return null;
    if (!next[id]) {
      next[id] = {
        id,
        name,
        team,
        role,
        matches: 0,
        innings: 0,
        runs: 0,
        ballsFaced: 0,
        outs: 0,
        highestScore: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        ballsBowled: 0,
        runsConceded: 0,
        bestWickets: 0,
        bestRuns: 0,
        catches: 0,
        runOuts: 0,
        potmCount: 0
      };
    } else {
      next[id] = { ...next[id] };
    }
    return next[id];
  };

  const matchParticipants = new Set();
  for (const inn of [completedMatch.innings1, completedMatch.innings2].filter(Boolean)) {
    for (const b of inn.batters || []) {
      const st = ensure(b.id, b.name, inn.battingTeam, b.role);
      if (!st) continue;
      if (!matchParticipants.has(b.id)) {
        matchParticipants.add(b.id);
        st.matches += 1;
      }
      if (b.batted || b.balls > 0 || b.out) {
        st.innings += 1;
        st.runs += b.runs || 0;
        st.ballsFaced += b.balls || 0;
        if (b.out) st.outs += 1;
        if ((b.runs || 0) > st.highestScore) st.highestScore = b.runs || 0;
        st.fours += b.fours || 0;
        st.sixes += b.sixes || 0;
      }
    }
    for (const bw of inn.bowlers || []) {
      const st = ensure(bw.id, bw.name, inn.bowlingTeam, bw.role);
      if (!st) continue;
      if (!matchParticipants.has(bw.id)) {
        matchParticipants.add(bw.id);
        st.matches += 1;
      }
      if ((bw.balls || 0) > 0) {
        st.wickets += bw.wickets || 0;
        st.ballsBowled += bw.balls || 0;
        st.runsConceded += bw.runs || 0;
        if ((bw.wickets || 0) > st.bestWickets || ((bw.wickets || 0) === st.bestWickets && (bw.runs || 0) < st.bestRuns && bw.wickets > 0)) {
          st.bestWickets = bw.wickets || 0;
          st.bestRuns = bw.runs || 0;
        }
      }
    }
    for (const f of inn.fallOfWickets || []) {
      if (f.fielderName) {
        const matched = Object.values(next).find((x) => x.name === f.fielderName);
        if (matched) {
          if (f.dismissalKind === "run_out") matched.runOuts += 1;
          else if (f.dismissalKind === "caught") matched.catches += 1;
        }
      }
    }
  }
  return next;
}

export function createTournament(room, format = "knockout") {
  const participating = shuffle(getParticipatingTeams(room));
  const cleanFormat = format === "league_playoffs" && participating.length >= 3 ? "league_playoffs" : "knockout";
  const teamStats = Object.fromEntries(
    participating.map((t) => [t, { team: t, played: 0, won: 0, lost: 0, pts: 0, runsFor: 0, ballsFor: 0, runsAgainst: 0, ballsBowled: 0, nrr: 0 }])
  );

  if (participating.length === 0) {
    return {
      format: cleanFormat,
      stage: "completed",
      autoRun: false,
      createdAt: Date.now(),
      participatingTeams: [],
      eliminatedTeams: [],
      teamStats: {},
      playerStats: {},
      rounds: [],
      liveMatch: null,
      lastMatch: null,
      champion: null,
      runnerUp: null,
      playerOfTournament: null,
      note: "No participating teams found."
    };
  }

  if (participating.length === 1) {
    const sole = participating[0];
    return {
      format: cleanFormat,
      stage: "completed",
      autoRun: false,
      createdAt: Date.now(),
      participatingTeams: participating,
      eliminatedTeams: [],
      teamStats,
      playerStats: {},
      rounds: [],
      liveMatch: null,
      lastMatch: null,
      champion: sole,
      runnerUp: null,
      playerOfTournament: room.teams?.[sole]?.squad?.[0]?.name || null,
      note: `Only ${TEAM_META[sole]?.short || sole} participated — declared Tournament Champion automatically.`
    };
  }

  const { stage, round } =
    cleanFormat === "league_playoffs" ? buildLeagueMatches(participating) : buildRoundMatches(participating, 1, 1);

  return {
    format: cleanFormat,
    stage,
    autoRun: false,
    createdAt: Date.now(),
    participatingTeams: participating,
    eliminatedTeams: [],
    teamStats,
    playerStats: {},
    rounds: [round],
    liveMatch: null,
    lastMatch: null,
    champion: null,
    runnerUp: null,
    playerOfTournament: null,
    note: ""
  };
}

export function getNextScheduledMatch(tourn) {
  for (const r of tourn?.rounds || []) {
    const m = (r.matches || []).find((x) => x.status === "scheduled");
    if (m) return m;
  }
  return null;
}

export function commitCompletedMatch(tourn, completedMatch, keepLive = false) {
  if (!tourn) return tourn;
  const playerStats = aggregateMatchPlayerStats(tourn.playerStats || {}, completedMatch);
  const liveAfter = keepLive ? { ...completedMatch, status: "completed" } : null;

  if (completedMatch.exhibition || tourn.stage === "completed") {
    return {
      ...tourn,
      playerStats,
      liveMatch: liveAfter,
      lastMatch: { ...completedMatch, status: "completed" }
    };
  }

  const rounds = tourn.rounds.map((r) => ({ ...r, matches: [...r.matches] }));
  const currentRound = rounds[rounds.length - 1];
  if (!currentRound) return tourn;

  const idx = currentRound.matches.findIndex((m) => m.id === completedMatch.id);
  if (idx === -1) {
    return {
      ...tourn,
      playerStats,
      liveMatch: liveAfter,
      lastMatch: { ...completedMatch, status: "completed" }
    };
  }
  if (currentRound.matches[idx].status === "completed") {
    return keepLive ? tourn : { ...tourn, liveMatch: null };
  }

  currentRound.matches[idx] = { ...completedMatch, status: "completed" };

  const teamStats = { ...tourn.teamStats };
  if (teamStats[completedMatch.winner]) {
    const w = teamStats[completedMatch.winner];
    teamStats[completedMatch.winner] = { ...w, played: w.played + 1, won: w.won + 1, pts: (w.pts || 0) + 2 };
  }
  if (teamStats[completedMatch.loser]) {
    const l = teamStats[completedMatch.loser];
    teamStats[completedMatch.loser] = { ...l, played: l.played + 1, lost: l.lost + 1 };
  }

  // Update NRR accumulators (ICC rule: full quota balls used if bowled out)
  const i1 = completedMatch.innings1;
  const i2 = completedMatch.innings2;
  if (i1 && i2) {
    const maxB1 = (i1.maxOvers || completedMatch.maxOvers || 20) * 6;
    const maxB2 = (i2.maxOvers || completedMatch.maxOvers || 20) * 6;
    const b1 = i1.wickets >= (i1.maxWickets || 10) ? maxB1 : i1.legalBalls || 0;
    const b2 = i2.wickets >= (i2.maxWickets || 10) ? maxB2 : i2.legalBalls || 0;
    if (teamStats[i1.battingTeam]) {
      const s = { ...teamStats[i1.battingTeam] };
      s.runsFor = (s.runsFor || 0) + (i1.runs || 0);
      s.ballsFor = (s.ballsFor || 0) + b1;
      s.runsAgainst = (s.runsAgainst || 0) + (i2.runs || 0);
      s.ballsBowled = (s.ballsBowled || 0) + b2;
      s.nrr = calcNrr(s);
      teamStats[i1.battingTeam] = s;
    }
    if (teamStats[i2.battingTeam]) {
      const s = { ...teamStats[i2.battingTeam] };
      s.runsFor = (s.runsFor || 0) + (i2.runs || 0);
      s.ballsFor = (s.ballsFor || 0) + b2;
      s.runsAgainst = (s.runsAgainst || 0) + (i1.runs || 0);
      s.ballsBowled = (s.ballsBowled || 0) + b1;
      s.nrr = calcNrr(s);
      teamStats[i2.battingTeam] = s;
    }
  }

  const isLeague = currentRound.stage === "league";
  let eliminatedTeams =
    isLeague || currentRound.stage === "qualifier1"
      ? [...(tourn.eliminatedTeams || [])]
      : [...(tourn.eliminatedTeams || []), completedMatch.loser];

  const allRoundDone = currentRound.matches.every((m) => m.status === "completed");

  if (!allRoundDone) {
    return {
      ...tourn,
      rounds,
      teamStats,
      playerStats,
      eliminatedTeams,
      liveMatch: liveAfter,
      lastMatch: currentRound.matches[idx]
    };
  }

  const totalMatchesSoFar = rounds.reduce((s, r) => s + r.matches.length, 0);

  // League -> Playoffs progression!
  if (isLeague) {
    const sorted = sortStandings(teamStats).map((s) => s.team);
    if (sorted.length >= 4) {
      const top4 = sorted.slice(0, 4);
      eliminatedTeams = sorted.slice(4);
      const nextRound = {
        roundNo: rounds.length + 1,
        name: "Playoffs (Q1 & Eliminator)",
        stage: "qualifier1",
        byes: [],
        matches: [
          makeMatch(totalMatchesSoFar + 1, rounds.length + 1, "Playoffs", "Qualifier 1 (#1 vs #2)", top4[0], top4[1]),
          makeMatch(totalMatchesSoFar + 2, rounds.length + 1, "Playoffs", "Eliminator (#3 vs #4)", top4[2], top4[3])
        ]
      };
      return {
        ...tourn,
        stage: "playoffs",
        rounds: [...rounds, nextRound],
        teamStats,
        playerStats,
        eliminatedTeams,
        liveMatch: liveAfter,
        lastMatch: currentRound.matches[idx]
      };
    }
    const top2 = sorted.slice(0, 2);
    eliminatedTeams = sorted.slice(2);
    const { stage: nextStage, round: nextRound } = buildRoundMatches(top2, rounds.length + 1, totalMatchesSoFar + 1);
    return {
      ...tourn,
      stage: nextStage,
      rounds: [...rounds, nextRound],
      teamStats,
      playerStats,
      eliminatedTeams,
      liveMatch: liveAfter,
      lastMatch: currentRound.matches[idx]
    };
  }

  // Q1 & Eliminator -> Qualifier 2
  if (currentRound.stage === "qualifier1") {
    const q1 = currentRound.matches[0];
    const elim = currentRound.matches[1];
    eliminatedTeams = Array.from(new Set([...eliminatedTeams, elim.loser]));
    const nextRound = {
      roundNo: rounds.length + 1,
      name: "Qualifier 2",
      stage: "qualifier2",
      byes: [q1.winner],
      matches: [makeMatch(totalMatchesSoFar + 1, rounds.length + 1, "Qualifier 2", "Qualifier 2", q1.loser, elim.winner)]
    };
    return {
      ...tourn,
      stage: "qualifier2",
      rounds: [...rounds, nextRound],
      teamStats,
      playerStats,
      eliminatedTeams,
      liveMatch: liveAfter,
      lastMatch: currentRound.matches[idx]
    };
  }

  // Qualifier 2 -> Grand Final
  if (currentRound.stage === "qualifier2") {
    const q2 = currentRound.matches[0];
    const finalists = [...currentRound.byes, q2.winner];
    const { stage: nextStage, round: nextRound } = buildRoundMatches(finalists, rounds.length + 1, totalMatchesSoFar + 1);
    return {
      ...tourn,
      stage: nextStage,
      rounds: [...rounds, nextRound],
      teamStats,
      playerStats,
      eliminatedTeams,
      liveMatch: liveAfter,
      lastMatch: currentRound.matches[idx]
    };
  }

  const advancing = [...currentRound.byes, ...currentRound.matches.map((m) => m.winner)];
  if (advancing.length <= 1) {
    return {
      ...tourn,
      stage: "completed",
      autoRun: false,
      rounds,
      teamStats,
      playerStats,
      eliminatedTeams,
      liveMatch: liveAfter,
      lastMatch: currentRound.matches[idx],
      champion: advancing[0] || completedMatch.winner,
      runnerUp: completedMatch.loser,
      playerOfTournament: completedMatch.pom
    };
  }

  const { stage: nextStage, round: nextRound } = buildRoundMatches(advancing, rounds.length + 1, totalMatchesSoFar + 1);

  return {
    ...tourn,
    stage: nextStage,
    rounds: [...rounds, nextRound],
    teamStats,
    playerStats,
    eliminatedTeams,
    liveMatch: liveAfter,
    lastMatch: currentRound.matches[idx]
  };
}

export function teamHasHumanOwner(room, team) {
  return Object.values(room?.members || {}).some((m) => m?.team === team);
}

function assertTeamControl(room, uid, team, actionDesc) {
  const isHost = room?.hostId === uid;
  const userTeam = room?.members?.[uid]?.team;
  if (teamHasHumanOwner(room, team)) {
    if (userTeam !== team) {
      throw new Error(`Only ${TEAM_META[team]?.short || team} owner can ${actionDesc}.`);
    }
    return;
  }
  if (!isHost) {
    throw new Error(`Only host can ${actionDesc} for AI team.`);
  }
}

export function handleMatchAction(room, action) {
  let tourn = room.tournament || createTournament(room);
  const isHost = room.hostId === action.uid;
  const userTeam = room.members?.[action.uid]?.team;

  if (action.subType === "setTournamentFormat") {
    if (!isHost) throw new Error("Only host can change tournament format.");
    const anyPlayed = (tourn.rounds || []).some((r) => (r.matches || []).some((m) => m.status === "completed"));
    if (anyPlayed || tourn.liveMatch) throw new Error("Tournament format cannot be changed after matches have started.");
    const nextT = createTournament(room, action.format === "league_playoffs" ? "league_playoffs" : "knockout");
    return { ...nextT, defaultOvers: tourn.defaultOvers || 20 };
  }

  if (action.subType === "setTournamentOvers") {
    if (!isHost) throw new Error("Only host can configure match overs.");
    return { ...tourn, defaultOvers: clampMatchOvers(action.maxOvers) };
  }

  if (action.subType === "startMatch") {
    if (!isHost) throw new Error("Only host can start a match.");
    const overs = clampMatchOvers(action.maxOvers ?? tourn.defaultOvers ?? 20);
    const allSched = tourn.rounds.flatMap((r) => r.matches).filter((m) => m.status === "scheduled");
    let target = action.matchId ? allSched.find((m) => m.id === action.matchId) : null;

    if (!target && action.teamA && action.teamB) {
      if (action.teamA === action.teamB) throw new Error("Select two different teams to play.");
      if (!TEAMS.includes(action.teamA) || !TEAMS.includes(action.teamB)) {
        throw new Error("Invalid team selection.");
      }
      const matchedSched = allSched.find(
        (m) =>
          (m.teamA === action.teamA && m.teamB === action.teamB) ||
          (m.teamA === action.teamB && m.teamB === action.teamA)
      );
      target =
        matchedSched || {
          id: `h2h-${Date.now()}`,
          matchNo: 99,
          roundNo: 1,
          roundName: "Post-Auction Clash",
          label: "Post-Auction Head-to-Head",
          teamA: action.teamA,
          teamB: action.teamB,
          status: "scheduled",
          exhibition: true,
          winner: null,
          loser: null,
          margin: "",
          pom: null,
          innings1: null,
          innings2: null,
          superOver: null
        };
    }

    if (!target) {
      if (tourn.stage === "completed") throw new Error("Tournament already completed. Select two teams for a Head-to-Head match.");
      target = getNextScheduledMatch(tourn);
    }
    if (!target) throw new Error("No scheduled matches remaining.");
    return { ...tourn, autoRun: false, defaultOvers: overs, liveMatch: createLiveMatch(target, room, overs) };
  }

  if (action.subType === "closeMatchView") {
    if (!isHost) throw new Error("Only host can close the match view.");
    return { ...tourn, liveMatch: null };
  }

  const live = tourn.liveMatch;
  if (!live) throw new Error("No live match active.");
  const canJoinMatch = isHost || userTeam === live.teamA || userTeam === live.teamB;
  if (!canJoinMatch) throw new Error("Only playing teams or host can control the match.");

  if (action.subType === "configureMatchSettings") {
    if (!isHost) throw new Error("Only host can configure match settings.");
    return { ...tourn, liveMatch: configureMatchSettings(live, action.settings || {}) };
  }

  if (action.subType === "setMatchOvers") {
    if (!isHost) throw new Error("Only host can change match overs.");
    return { ...tourn, liveMatch: setMatchOvers(live, action.maxOvers) };
  }

  if (action.subType === "confirmMatchOvers") {
    if (!isHost) throw new Error("Only host can confirm match overs.");
    return { ...tourn, liveMatch: confirmMatchOvers(live, action.maxOvers ?? null) };
  }

  if (action.subType === "tossFlip") {
    return { ...tourn, liveMatch: flipTossCoin(live, action.call || "Heads") };
  }

  if (action.subType === "tossDecision") {
    assertTeamControl(room, action.uid, live.tossWinner || live.teamA, "choose Bat or Bowl");
    return { ...tourn, liveMatch: applyTossDecision(live, action.choice === "bowl" ? "bowl" : "bat") };
  }

  if (action.subType === "toggleXIPlayer") {
    assertTeamControl(room, action.uid, action.team, "edit Playing XI");
    return { ...tourn, liveMatch: toggleXIPlayer(live, action.team, action.playerId) };
  }

  if (action.subType === "moveBatterOrder") {
    assertTeamControl(room, action.uid, action.team, "arrange batting order");
    return { ...tourn, liveMatch: moveBatterOrder(live, action.team, action.playerId, action.dir) };
  }

  if (action.subType === "setWicketkeeper") {
    assertTeamControl(room, action.uid, action.team, "select wicketkeeper");
    return { ...tourn, liveMatch: setWicketkeeper(live, action.team, action.playerId) };
  }

  if (action.subType === "setCaptainRole") {
    assertTeamControl(room, action.uid, action.team, "assign Captain or Vice-Captain");
    return { ...tourn, liveMatch: setCaptainRole(live, action.team, action.playerId, action.roleType || "captain") };
  }

  if (action.subType === "autoPickXI") {
    assertTeamControl(room, action.uid, action.team, "auto-pick Playing XI");
    return { ...tourn, liveMatch: autoPickTeamXI(live, action.team) };
  }

  if (action.subType === "confirmXI") {
    assertTeamControl(room, action.uid, action.team, "confirm Playing XI");
    return { ...tourn, liveMatch: confirmTeamXI(live, action.team) };
  }

  if (action.subType === "startSecondInnings") {
    return { ...tourn, liveMatch: startSecondInnings(live) };
  }

  if (action.subType === "substitutePlayer") {
    assertTeamControl(room, action.uid, action.team, "make substitutions");
    return { ...tourn, liveMatch: substituteMatchPlayer(live, action.team, action.outPlayerId, action.inPlayerId) };
  }

  const inn = getActiveInnings(live);
  if (!inn) throw new Error("No active innings in this phase.");

  if (action.subType === "confirmOpeners") {
    assertTeamControl(room, action.uid, inn.battingTeam, "select opening batsmen");
    return { ...tourn, liveMatch: confirmOpeners(live, action.strikerId, action.nonStrikerId) };
  }

  if (action.subType === "selectNextBatter") {
    assertTeamControl(room, action.uid, inn.battingTeam, "select next batsman");
    return { ...tourn, liveMatch: selectNextBatter(live, action.batterId) };
  }

  if (action.subType === "setBowler") {
    assertTeamControl(room, action.uid, inn.bowlingTeam, "select bowler");
    return { ...tourn, liveMatch: setActiveBowler(live, action.bowlerId) };
  }

  if (action.subType === "setBatterPosition") {
    assertTeamControl(room, action.uid, inn.battingTeam, "adjust batter stance and crease position");
    return {
      ...tourn,
      liveMatch: setBatterPosition(live, {
        stance: action.stance,
        creaseX: action.creaseX,
        preferredShot: action.preferredShot,
        preferredDir: action.preferredDir
      })
    };
  }

  if (action.subType === "setFielderPosition") {
    assertTeamControl(room, action.uid, inn.bowlingTeam, "adjust fielding placement");
    return { ...tourn, liveMatch: setFielderPosition(live, action.slot, action.angleDeg, action.distPct, action.positionName || null) };
  }

  if (action.subType === "assignFielderPlayer") {
    assertTeamControl(room, action.uid, inn.bowlingTeam, "assign fielder player");
    return { ...tourn, liveMatch: assignFielderPlayer(live, action.slot, action.playerId) };
  }

  if (action.subType === "applyFieldPreset") {
    assertTeamControl(room, action.uid, inn.bowlingTeam, "change fielding strategy");
    return { ...tourn, liveMatch: applyFieldPreset(live, action.presetId) };
  }

  if (action.subType === "submitDelivery") {
    assertTeamControl(room, action.uid, inn.bowlingTeam, "select bowling delivery");
    return {
      ...tourn,
      liveMatch: submitBowlingDelivery(live, {
        delivery: action.delivery,
        pitchX: action.pitchX,
        pitchY: action.pitchY,
        speedKmh: action.speedKmh,
        swingAmt: action.swingAmt,
        seq: action.seq
      })
    };
  }

  if (action.subType === "submitShot") {
    assertTeamControl(room, action.uid, inn.battingTeam, "select batting shot");
    return {
      ...tourn,
      liveMatch: submitBattingShot(live, {
        shot: action.shot,
        shotDirectionDeg: action.shotDirectionDeg,
        timingOffsetMs: action.timingOffsetMs,
        ballDistanceM: action.ballDistanceM,
        seq: action.seq
      })
    };
  }

  if (action.subType === "completeBall") {
    const nextLive = completeBallDelivery(live, action.seq);
    if (nextLive.phase === "completed" && live.phase !== "completed") {
      return commitCompletedMatch(tourn, nextLive, true);
    }
    return { ...tourn, liveMatch: nextLive };
  }

  if (action.subType === "playAITurn") {
    const activeTeam =
      inn.turnPhase === "SELECT_BOWLER" || inn.turnPhase === "BOWLER_SELECT_DELIVERY"
        ? inn.bowlingTeam
        : inn.battingTeam;
    if (teamHasHumanOwner(room, activeTeam)) {
      throw new Error(`Cannot auto-play ${TEAM_META[activeTeam]?.short || activeTeam}: controlled by a human player.`);
    }
    const nextLive = stepAITurnOnce(live);
    if (nextLive.phase === "completed") {
      return commitCompletedMatch(tourn, nextLive, true);
    }
    return { ...tourn, liveMatch: nextLive };
  }

  throw new Error("Unknown match action.");
}

export function advanceTournament(room, mode = "next") {
  let tourn = room.tournament || createTournament(room);
  if (mode === "toggleAuto") {
    if (tourn.stage === "completed") return tourn;
    return { ...tourn, autoRun: !tourn.autoRun };
  }
  if (tourn.stage === "completed") return tourn;

  if (mode === "all") {
    let guard = 0;
    while (tourn.stage !== "completed" && guard < 100) {
      const nextM = tourn.liveMatch && tourn.liveMatch.status !== "completed" ? tourn.liveMatch : getNextScheduledMatch(tourn);
      if (!nextM) break;
      const done = playFullMatchBallByBall(nextM, room, tourn.defaultOvers || 20);
      tourn = commitCompletedMatch(tourn, done);
      guard++;
    }
    return tourn;
  }

  const nextM = getNextScheduledMatch(tourn);
  if (!nextM) return tourn;
  const done = playFullMatchBallByBall(nextM, room, tourn.defaultOvers || 20);
  return commitCompletedMatch(tourn, done);
}

export function createDirectCricketTournament(room, opponentTeam = null, maxOvers = null) {
  const memberTeams = [];
  for (const m of Object.values(room?.members || {})) {
    if (m?.team && TEAMS.includes(m.team) && !memberTeams.includes(m.team)) {
      memberTeams.push(m.team);
    }
  }
  if (memberTeams.length === 0) {
    throw new Error("At least one player must select an IPL team before starting Play Cricket.");
  }
  if (opponentTeam && TEAMS.includes(opponentTeam) && !memberTeams.includes(opponentTeam)) {
    memberTeams.push(opponentTeam);
  }
  if (memberTeams.length < 2) {
    throw new Error("Select a second IPL team (or join with a friend) to start the match.");
  }

  const overs = clampMatchOvers(maxOvers ?? room?.settings?.directOvers ?? 5);
  const teamA = memberTeams[0];
  const teamB = memberTeams[1];
  const directRoom = {
    ...room,
    teams: Object.fromEntries(
      TEAMS.map((t) => [t, room?.teams?.[t] || { budget: 150, squad: [] }])
    )
  };
  const baseTourn = createTournament(
    { ...directRoom, members: Object.fromEntries(memberTeams.map((t, i) => [`p${i}`, { team: t }])) },
    memberTeams.length === 2 ? "knockout" : "knockout"
  );
  const firstMatch = getNextScheduledMatch(baseTourn) || makeMatch(1, 1, "Grand Final", "Grand Final", teamA, teamB);
  const liveMatch = createLiveMatch(firstMatch, directRoom, overs);
  return {
    ...baseTourn,
    defaultOvers: overs,
    liveMatch
  };
}
