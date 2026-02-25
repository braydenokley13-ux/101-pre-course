import { randomUUID } from "node:crypto";

import {
  ACTIVE_STUDENT_WINDOW_MS,
  CONCEPT_CATALOG,
  CONCEPT_ORDER,
  CONCEPT_TO_BADGE,
  INITIAL_TEAM_STATE,
  MISSIONS,
  STUCK_TEAM_WINDOW_MS
} from "@/lib/constants";
import { getStoreRuntimeInfo, readStore, withStore } from "@/lib/store";
import {
  BadgeId,
  CatalogAttemptRecord,
  ConceptId,
  DataStore,
  FinalSubmissionRecord,
  MissionDefinition,
  MissionOption,
  SessionRecord,
  StudentRecord,
  TeamGameState,
  TeamRecord,
  VoteRecord,
  VoteStatus
} from "@/lib/types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function nowIso(): string {
  return new Date().toISOString();
}

function randomCode(length: number): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    const index = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[index];
  }
  return code;
}

function clampPositive(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function normalizeNickname(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function requireSession(store: DataStore, sessionId: string): SessionRecord {
  const session = store.sessions.find((item) => item.id === sessionId);
  if (!session) {
    throw new Error("Session not found.");
  }
  return session;
}

function requireTeam(store: DataStore, sessionId: string, teamId: string): TeamRecord {
  const team = store.teams.find((item) => item.id === teamId && item.sessionId === sessionId);
  if (!team) {
    throw new Error("Team not found.");
  }
  return team;
}

function requireStudent(store: DataStore, sessionId: string, teamId: string, studentId: string): StudentRecord {
  const student = store.students.find(
    (item) => item.id === studentId && item.sessionId === sessionId && item.teamId === teamId
  );

  if (!student) {
    throw new Error("Student not found.");
  }

  return student;
}

function currentMissionFor(team: TeamRecord): MissionDefinition | null {
  return MISSIONS[team.missionIndex] ?? null;
}

function teamMembers(store: DataStore, sessionId: string, teamId: string): StudentRecord[] {
  return store.students
    .filter((student) => student.sessionId === sessionId && student.teamId === teamId)
    .sort((a, b) => a.nickname.localeCompare(b.nickname));
}

function activeMembers(members: StudentRecord[], currentTime: string): StudentRecord[] {
  const now = new Date(currentTime).getTime();
  const active = members.filter((student) => now - new Date(student.lastSeenAt).getTime() <= ACTIVE_STUDENT_WINDOW_MS);
  return active.length > 0 ? active : members;
}

function getVotesForCurrentRound(
  store: DataStore,
  sessionId: string,
  teamId: string,
  missionId: string,
  round: 0 | 1
): VoteRecord[] {
  return store.votes.filter(
    (vote) =>
      vote.sessionId === sessionId &&
      vote.teamId === teamId &&
      vote.missionId === missionId &&
      vote.round === round
  );
}

function buildVoteStatus(store: DataStore, team: TeamRecord, missionId: string, currentTime: string): VoteStatus {
  const members = teamMembers(store, team.sessionId, team.id);
  const active = activeMembers(members, currentTime);
  const votes = getVotesForCurrentRound(store, team.sessionId, team.id, missionId, team.voteRound);

  const tally: Record<string, number> = {};
  for (const vote of votes) {
    tally[vote.optionId] = (tally[vote.optionId] ?? 0) + 1;
  }

  const activeIds = active.map((student) => student.id);
  const votedIds = votes.map((vote) => vote.studentId).filter((id) => activeIds.includes(id));

  return {
    missionId,
    round: team.voteRound,
    activeStudentIds: activeIds,
    votedStudentIds: votedIds,
    allVoted: activeIds.length > 0 && votedIds.length === activeIds.length,
    tally,
    awaitingTieBreak: team.awaitingTieBreak
  };
}

function applyEffects(state: TeamGameState, option: MissionOption): TeamGameState {
  return {
    budget: clampPositive(state.budget + (option.effects.budget ?? 0)),
    cash: clampPositive(state.cash + (option.effects.cash ?? 0)),
    fans: clampPositive(state.fans + (option.effects.fans ?? 0)),
    wins: clampPositive(state.wins + (option.effects.wins ?? 0)),
    rosterSlots: clampPositive(state.rosterSlots + (option.effects.rosterSlots ?? 0)),
    draftPicks: clampPositive(state.draftPicks + (option.effects.draftPicks ?? 0)),
    sideQuestPoints: clampPositive(state.sideQuestPoints + (option.effects.sideQuestPoints ?? 0))
  };
}

function hasAllBadges(team: TeamRecord): boolean {
  return CONCEPT_ORDER.every((conceptId) => team.badges.includes(CONCEPT_TO_BADGE[conceptId]));
}

function generateClaimCode(team: TeamRecord, memberCount: number): string {
  const cleanTeam = team.name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "X");
  const badgePart = CONCEPT_ORDER.map((conceptId) => CONCEPT_TO_BADGE[conceptId]).join("");
  const winsPart = String(team.state.wins).padStart(2, "0");
  const checksumSeed = `${team.id}-${team.score}-${team.state.sideQuestPoints}-${memberCount}`;
  const checksumRaw = Array.from(checksumSeed).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 97;
  const checksum = String(checksumRaw).padStart(2, "0");

  return `${cleanTeam}-${badgePart}-${winsPart}-${checksum}`;
}

function ensureActiveSession(session: SessionRecord): void {
  if (session.status !== "active") {
    throw new Error("Session is archived.");
  }
}

function conceptPassCount(store: DataStore, teamId: string, memberIds: string[], conceptId: ConceptId): number {
  let count = 0;
  for (const memberId of memberIds) {
    const hasPass = store.catalogAttempts.some(
      (attempt) =>
        attempt.teamId === teamId &&
        attempt.studentId === memberId &&
        attempt.conceptId === conceptId &&
        attempt.passed
    );

    if (hasPass) {
      count += 1;
    }
  }

  return count;
}

export async function createSession(input: { title: string; teamCount: number }): Promise<{
  session: SessionRecord;
  teams: Array<Pick<TeamRecord, "id" | "name" | "joinCode">>;
}> {
  const title = input.title.trim() || "BOW Sports Capital Session";
  const teamCount = Math.min(12, Math.max(2, Number(input.teamCount) || 4));

  return withStore((store) => {
    const now = nowIso();
    const session: SessionRecord = {
      id: randomUUID(),
      title,
      teacherKey: randomCode(10),
      status: "active",
      createdAt: now,
      archivedAt: null
    };

    store.sessions.push(session);

    const teams: Array<Pick<TeamRecord, "id" | "name" | "joinCode">> = [];

    for (let index = 0; index < teamCount; index += 1) {
      let joinCode = randomCode(5);
      while (store.teams.some((team) => team.joinCode === joinCode)) {
        joinCode = randomCode(5);
      }

      const teamRecord: TeamRecord = {
        id: randomUUID(),
        sessionId: session.id,
        name: `Team ${String.fromCharCode(65 + index)}`,
        joinCode,
        missionIndex: 0,
        score: 0,
        claimCode: null,
        completedAt: null,
        badges: [],
        gateConceptId: null,
        voteRound: 0,
        awaitingTieBreak: false,
        state: { ...INITIAL_TEAM_STATE },
        lastProgressAt: now,
        createdAt: now,
        updatedAt: now
      };

      store.teams.push(teamRecord);
      teams.push({ id: teamRecord.id, name: teamRecord.name, joinCode: teamRecord.joinCode });
    }

    return { session, teams };
  });
}

export async function joinTeam(input: {
  sessionId: string;
  teamCode: string;
  nickname: string;
}): Promise<{
  sessionId: string;
  teamId: string;
  studentId: string;
  nickname: string;
  teamName: string;
  sessionTitle: string;
}> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    ensureActiveSession(session);

    const teamCode = input.teamCode.trim().toUpperCase();
    const nickname = normalizeNickname(input.nickname);

    if (!nickname) {
      throw new Error("Nickname is required.");
    }

    const team = store.teams.find((item) => item.sessionId === session.id && item.joinCode === teamCode);
    if (!team) {
      throw new Error("Team code is invalid.");
    }

    const now = nowIso();

    let student = store.students.find(
      (item) => item.sessionId === session.id && item.teamId === team.id && item.nickname.toLowerCase() === nickname.toLowerCase()
    );

    if (!student) {
      student = {
        id: randomUUID(),
        sessionId: session.id,
        teamId: team.id,
        nickname,
        joinedAt: now,
        lastSeenAt: now
      };
      store.students.push(student);
    } else {
      student.nickname = nickname;
      student.lastSeenAt = now;
    }

    team.updatedAt = now;

    return {
      sessionId: session.id,
      teamId: team.id,
      studentId: student.id,
      nickname: student.nickname,
      teamName: team.name,
      sessionTitle: session.title
    };
  });
}

export async function pingStudent(input: {
  sessionId: string;
  teamId: string;
  studentId: string;
}): Promise<{ ok: true }> {
  return withStore((store) => {
    requireSession(store, input.sessionId);
    requireTeam(store, input.sessionId, input.teamId);
    const student = requireStudent(store, input.sessionId, input.teamId, input.studentId);
    student.lastSeenAt = nowIso();
    return { ok: true };
  });
}

export async function getTeamState(input: {
  sessionId: string;
  teamId: string;
  studentId?: string;
}): Promise<{
  session: Pick<SessionRecord, "id" | "title" | "status">;
  team: Omit<TeamRecord, "joinCode">;
  members: Array<Pick<StudentRecord, "id" | "nickname" | "lastSeenAt">>;
  currentMission: MissionDefinition | null;
  voteStatus: VoteStatus | null;
  gateConcept: {
    id: ConceptId;
    title: string;
    teamPassedCount: number;
    teamMemberCount: number;
  } | null;
  completedMissionIds: string[];
}> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    const team = requireTeam(store, input.sessionId, input.teamId);

    if (input.studentId) {
      const student = requireStudent(store, input.sessionId, input.teamId, input.studentId);
      student.lastSeenAt = nowIso();
    }

    const members = teamMembers(store, session.id, team.id);
    const mission = currentMissionFor(team);
    const voteStatus = mission ? buildVoteStatus(store, team, mission.id, nowIso()) : null;

    let gateConcept: {
      id: ConceptId;
      title: string;
      teamPassedCount: number;
      teamMemberCount: number;
    } | null = null;

    if (team.gateConceptId) {
      const memberIds = members.map((member) => member.id);
      gateConcept = {
        id: team.gateConceptId,
        title: CONCEPT_CATALOG[team.gateConceptId].title,
        teamPassedCount: conceptPassCount(store, team.id, memberIds, team.gateConceptId),
        teamMemberCount: memberIds.length
      };
    }

    const completedMissionIds = store.missionProgress
      .filter((progress) => progress.sessionId === session.id && progress.teamId === team.id)
      .map((progress) => progress.missionId);

    const { joinCode: _joinCode, ...safeTeam } = team;

    return {
      session: { id: session.id, title: session.title, status: session.status },
      team: safeTeam,
      members: members.map((member) => ({ id: member.id, nickname: member.nickname, lastSeenAt: member.lastSeenAt })),
      currentMission: mission,
      voteStatus,
      gateConcept,
      completedMissionIds
    };
  });
}

export async function recordVote(input: {
  sessionId: string;
  teamId: string;
  studentId: string;
  optionId: string;
}): Promise<{
  voteStatus: VoteStatus;
}> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    ensureActiveSession(session);

    const team = requireTeam(store, input.sessionId, input.teamId);
    const student = requireStudent(store, input.sessionId, input.teamId, input.studentId);

    if (team.gateConceptId) {
      throw new Error("This team is waiting on a concept check.");
    }

    const mission = currentMissionFor(team);
    if (!mission) {
      throw new Error("All missions are complete.");
    }

    const selectedOption = mission.decisions.find((option) => option.id === input.optionId);
    if (!selectedOption) {
      throw new Error("Invalid option for this mission.");
    }

    const now = nowIso();
    student.lastSeenAt = now;

    const existingVote = store.votes.find(
      (vote) =>
        vote.sessionId === session.id &&
        vote.teamId === team.id &&
        vote.studentId === student.id &&
        vote.missionId === mission.id &&
        vote.round === team.voteRound
    );

    if (existingVote) {
      existingVote.optionId = selectedOption.id;
      existingVote.createdAt = now;
    } else {
      store.votes.push({
        id: randomUUID(),
        sessionId: session.id,
        teamId: team.id,
        studentId: student.id,
        missionId: mission.id,
        round: team.voteRound,
        optionId: selectedOption.id,
        createdAt: now
      });
    }

    team.updatedAt = now;

    return {
      voteStatus: buildVoteStatus(store, team, mission.id, now)
    };
  });
}

export async function resolveMission(input: {
  sessionId: string;
  teamId: string;
}): Promise<{
  status: "waiting" | "tie-break" | "resolved";
  message: string;
  missionId: string;
  chosenOptionId?: string;
  requiresCatalog?: boolean;
  unlockedConceptId?: ConceptId;
  claimCode?: string | null;
}> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    ensureActiveSession(session);

    const team = requireTeam(store, input.sessionId, input.teamId);

    if (team.gateConceptId) {
      throw new Error("Concept check is required before the next mission.");
    }

    const mission = currentMissionFor(team);
    if (!mission) {
      throw new Error("All missions are already complete.");
    }

    const now = nowIso();
    const voteStatus = buildVoteStatus(store, team, mission.id, now);

    if (!voteStatus.allVoted) {
      return {
        status: "waiting",
        missionId: mission.id,
        message: "Waiting for all active students to vote."
      };
    }

    const tallyEntries = Object.entries(voteStatus.tally).sort((a, b) => b[1] - a[1]);

    if (tallyEntries.length === 0) {
      return {
        status: "waiting",
        missionId: mission.id,
        message: "No votes available yet."
      };
    }

    const topVotes = tallyEntries[0][1];
    const topOptions = tallyEntries.filter((entry) => entry[1] === topVotes).map((entry) => entry[0]);

    let chosenOptionId = topOptions[0];
    let tieBreakUsed = false;

    if (topOptions.length > 1) {
      if (team.voteRound === 0) {
        team.awaitingTieBreak = true;
        team.voteRound = 1;
        team.updatedAt = now;

        return {
          status: "tie-break",
          missionId: mission.id,
          message: "Tie detected. Run one tie-break vote round now."
        };
      }

      tieBreakUsed = true;
      chosenOptionId = mission.decisions[0].id;
    }

    const chosenOption = mission.decisions.find((option) => option.id === chosenOptionId);
    if (!chosenOption) {
      throw new Error("Resolved option not found.");
    }

    team.state = applyEffects(team.state, chosenOption);
    team.score = clampPositive(team.score + (chosenOption.effects.scoreDelta ?? 0));

    store.missionProgress.push({
      id: randomUUID(),
      sessionId: session.id,
      teamId: team.id,
      missionId: mission.id,
      optionId: chosenOption.id,
      outcome: chosenOption.feedback,
      tieBreakUsed,
      stateJson: { ...team.state },
      completedAt: now
    });

    team.missionIndex += 1;
    team.awaitingTieBreak = false;
    team.voteRound = 0;
    team.lastProgressAt = now;
    team.updatedAt = now;

    if (mission.unlockConcept) {
      team.gateConceptId = mission.unlockConcept;
    }

    if (team.missionIndex >= MISSIONS.length && !team.gateConceptId && hasAllBadges(team) && !team.claimCode) {
      const memberCount = teamMembers(store, session.id, team.id).length;
      team.claimCode = generateClaimCode(team, memberCount);
      team.completedAt = now;
    }

    return {
      status: "resolved",
      missionId: mission.id,
      message: chosenOption.feedback,
      chosenOptionId,
      requiresCatalog: Boolean(mission.unlockConcept),
      unlockedConceptId: mission.unlockConcept,
      claimCode: team.claimCode
    };
  });
}

export async function submitCatalogCheck(input: {
  sessionId: string;
  teamId: string;
  studentId: string;
  conceptId: ConceptId;
  answers: [string, string];
}): Promise<{
  passed: boolean;
  score: number;
  firstScore: number;
  bestScore: number;
  misconceptionTags: string[];
  teamGateCleared: boolean;
  badgeUnlocked: BadgeId | null;
}> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    ensureActiveSession(session);

    const team = requireTeam(store, input.sessionId, input.teamId);
    const student = requireStudent(store, input.sessionId, input.teamId, input.studentId);

    if (team.gateConceptId !== input.conceptId) {
      throw new Error("This concept is not currently required for your team.");
    }

    const concept = CONCEPT_CATALOG[input.conceptId];
    if (!concept) {
      throw new Error("Concept not found.");
    }

    const [a1, a2] = input.answers;
    if (!a1 || !a2) {
      throw new Error("Two answers are required.");
    }

    const selectedAnswers = [a1, a2];
    let score = 0;
    const misconceptionTags: string[] = [];

    concept.questions.forEach((question, index) => {
      const selectedChoice = question.choices.find((choice) => choice.id === selectedAnswers[index]);
      if (!selectedChoice) {
        return;
      }

      if (selectedChoice.id === question.correctChoiceId) {
        score += 1;
      } else if (selectedChoice.misconceptionTag) {
        misconceptionTags.push(selectedChoice.misconceptionTag);
      }
    });

    const passed = score === 2;
    const now = nowIso();

    const attempt: CatalogAttemptRecord = {
      id: randomUUID(),
      sessionId: session.id,
      teamId: team.id,
      studentId: student.id,
      conceptId: input.conceptId,
      q1: a1,
      q2: a2,
      passed,
      score,
      misconceptionTags,
      createdAt: now
    };

    store.catalogAttempts.push(attempt);
    student.lastSeenAt = now;

    const studentAttempts = store.catalogAttempts.filter(
      (record) =>
        record.sessionId === session.id &&
        record.teamId === team.id &&
        record.studentId === student.id &&
        record.conceptId === input.conceptId
    );

    const firstScore = studentAttempts[0]?.score ?? score;
    const bestScore = Math.max(...studentAttempts.map((record) => record.score));

    let badgeUnlocked: BadgeId | null = null;

    if (passed) {
      const members = teamMembers(store, session.id, team.id);
      const everyonePassed = members.every((member) =>
        store.catalogAttempts.some(
          (record) =>
            record.sessionId === session.id &&
            record.teamId === team.id &&
            record.studentId === member.id &&
            record.conceptId === input.conceptId &&
            record.passed
        )
      );

      if (everyonePassed && team.gateConceptId === input.conceptId) {
        team.gateConceptId = null;
        badgeUnlocked = CONCEPT_TO_BADGE[input.conceptId];
        if (!team.badges.includes(badgeUnlocked)) {
          team.badges.push(badgeUnlocked);
        }

        team.lastProgressAt = now;
        team.updatedAt = now;

        if (team.missionIndex >= MISSIONS.length && hasAllBadges(team) && !team.claimCode) {
          team.claimCode = generateClaimCode(team, members.length);
          team.completedAt = now;
        }
      }
    }

    return {
      passed,
      score,
      firstScore,
      bestScore,
      misconceptionTags,
      teamGateCleared: team.gateConceptId === null,
      badgeUnlocked
    };
  });
}

export async function finalizeSubmission(input: {
  sessionId: string;
  teamId: string;
  studentId: string;
  claimCode: string;
}): Promise<{ validated: boolean; claimCode: string | null }> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    const team = requireTeam(store, input.sessionId, input.teamId);
    requireStudent(store, input.sessionId, input.teamId, input.studentId);

    const expectedClaimCode = team.claimCode;
    const submitted = input.claimCode.trim().toUpperCase();
    const validated = Boolean(expectedClaimCode) && submitted === expectedClaimCode;

    const now = nowIso();

    const existing = store.finalSubmissions.find(
      (record) =>
        record.sessionId === session.id &&
        record.teamId === team.id &&
        record.studentId === input.studentId
    );

    const payload: FinalSubmissionRecord = {
      id: existing?.id ?? randomUUID(),
      sessionId: session.id,
      teamId: team.id,
      studentId: input.studentId,
      claimCode: submitted,
      validated,
      submittedAt: now
    };

    if (existing) {
      Object.assign(existing, payload);
    } else {
      store.finalSubmissions.push(payload);
    }

    if (validated && !team.completedAt) {
      team.completedAt = now;
      team.updatedAt = now;
    }

    return {
      validated,
      claimCode: expectedClaimCode
    };
  });
}

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }

  const stringValue = String(value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

export async function getTeacherFeed(input: { sessionId: string; teacherKey: string }): Promise<{
  session: {
    id: string;
    title: string;
    status: string;
    createdAt: string;
    teamCount: number;
    studentCount: number;
    storage: {
      mode: "file" | "memory";
      storeFilePath: string;
      reason: string | null;
    };
  };
  teams: Array<{
    id: string;
    name: string;
    joinCode: string;
    missionIndex: number;
    missionTitle: string;
    score: number;
    badges: BadgeId[];
    gateConceptId: ConceptId | null;
    voteStatus: VoteStatus | null;
    checkPassRates: Record<ConceptId, { passed: number; total: number; percent: number }>;
    claimCode: string | null;
    finalSubmissions: { validated: number; total: number };
    students: Array<{
      id: string;
      nickname: string;
      lastSeenAt: string;
      voteCount: number;
      conceptPasses: Record<ConceptId, boolean>;
      submissionValidated: boolean;
      submissionTime: string | null;
    }>;
    stuck: boolean;
    lastProgressAt: string;
  }>;
  conceptDifficulty: Array<{
    conceptId: ConceptId;
    title: string;
    firstPassRate: number;
    avgAttemptsPerStudent: number;
  }>;
  topMisconceptions: Array<{ tag: string; count: number }>;
}> {
  const store = await readStore();
  const session = requireSession(store, input.sessionId);

  if (session.teacherKey !== input.teacherKey) {
    throw new Error("Teacher key is invalid.");
  }

  const now = nowIso();
  const teams = store.teams
    .filter((team) => team.sessionId === session.id)
    .sort((a, b) => a.name.localeCompare(b.name));

  const studentsInSession = store.students.filter((student) => student.sessionId === session.id);

  const teamCards = teams.map((team) => {
    const mission = currentMissionFor(team);
    const members = teamMembers(store, session.id, team.id);
    const memberIds = members.map((member) => member.id);

    const checkPassRates = CONCEPT_ORDER.reduce(
      (accumulator, conceptId) => {
        const passed = conceptPassCount(store, team.id, memberIds, conceptId);
        const total = memberIds.length;
        accumulator[conceptId] = {
          passed,
          total,
          percent: total === 0 ? 0 : Math.round((passed / total) * 100)
        };
        return accumulator;
      },
      {} as Record<ConceptId, { passed: number; total: number; percent: number }>
    );

    const finalSubmissions = store.finalSubmissions.filter(
      (submission) => submission.sessionId === session.id && submission.teamId === team.id
    );

    const voteStatus = mission ? buildVoteStatus(store, team, mission.id, now) : null;
    const studentRows = members.map((member) => {
      const voteCount = store.votes.filter(
        (vote) => vote.sessionId === session.id && vote.teamId === team.id && vote.studentId === member.id
      ).length;

      const conceptPasses = CONCEPT_ORDER.reduce(
        (accumulator, conceptId) => {
          accumulator[conceptId] = store.catalogAttempts.some(
            (attempt) =>
              attempt.sessionId === session.id &&
              attempt.teamId === team.id &&
              attempt.studentId === member.id &&
              attempt.conceptId === conceptId &&
              attempt.passed
          );
          return accumulator;
        },
        {} as Record<ConceptId, boolean>
      );

      const submission = finalSubmissions.find((entry) => entry.studentId === member.id);

      return {
        id: member.id,
        nickname: member.nickname,
        lastSeenAt: member.lastSeenAt,
        voteCount,
        conceptPasses,
        submissionValidated: Boolean(submission?.validated),
        submissionTime: submission?.submittedAt ?? null
      };
    });

    return {
      id: team.id,
      name: team.name,
      joinCode: team.joinCode,
      missionIndex: team.missionIndex,
      missionTitle: mission?.title ?? "Completed",
      score: team.score,
      badges: team.badges,
      gateConceptId: team.gateConceptId,
      voteStatus,
      checkPassRates,
      claimCode: team.claimCode,
      finalSubmissions: {
        validated: finalSubmissions.filter((submission) => submission.validated).length,
        total: members.length
      },
      students: studentRows,
      stuck:
        !team.completedAt &&
        new Date(now).getTime() - new Date(team.lastProgressAt).getTime() > STUCK_TEAM_WINDOW_MS,
      lastProgressAt: team.lastProgressAt
    };
  });

  const conceptDifficulty = CONCEPT_ORDER.map((conceptId) => {
    const attempts = store.catalogAttempts.filter(
      (attempt) => attempt.sessionId === session.id && attempt.conceptId === conceptId
    );

    const firstAttemptByStudent = new Map<string, CatalogAttemptRecord>();
    for (const attempt of attempts) {
      const existing = firstAttemptByStudent.get(attempt.studentId);
      if (!existing || attempt.createdAt < existing.createdAt) {
        firstAttemptByStudent.set(attempt.studentId, attempt);
      }
    }

    const firstAttempts = Array.from(firstAttemptByStudent.values());
    const firstPassCount = firstAttempts.filter((attempt) => attempt.passed).length;
    const firstPassRate = firstAttempts.length === 0 ? 0 : Math.round((firstPassCount / firstAttempts.length) * 100);
    const avgAttemptsPerStudent =
      studentsInSession.length === 0 ? 0 : Number((attempts.length / studentsInSession.length).toFixed(2));

    return {
      conceptId,
      title: CONCEPT_CATALOG[conceptId].title,
      firstPassRate,
      avgAttemptsPerStudent
    };
  });

  const misconceptionCounts = new Map<string, number>();
  for (const attempt of store.catalogAttempts.filter((item) => item.sessionId === session.id)) {
    for (const tag of attempt.misconceptionTags) {
      misconceptionCounts.set(tag, (misconceptionCounts.get(tag) ?? 0) + 1);
    }
  }

  const topMisconceptions = Array.from(misconceptionCounts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    session: {
      id: session.id,
      title: session.title,
      status: session.status,
      createdAt: session.createdAt,
      teamCount: teamCards.length,
      studentCount: studentsInSession.length,
      storage: getStoreRuntimeInfo()
    },
    teams: teamCards,
    conceptDifficulty,
    topMisconceptions
  };
}

export async function exportTeacherReteachReport(input: { sessionId: string; teacherKey: string }): Promise<string> {
  const feed = await getTeacherFeed(input);

  const lines: string[] = [];
  lines.push("BOW SPORTS CAPITAL RETEACH REPORT");
  lines.push("================================");
  lines.push(`Session: ${feed.session.title}`);
  lines.push(`Session ID: ${feed.session.id}`);
  lines.push(`Status: ${feed.session.status}`);
  lines.push(`Created: ${feed.session.createdAt}`);
  lines.push(`Teams: ${feed.session.teamCount}`);
  lines.push(`Students: ${feed.session.studentCount}`);
  lines.push("");
  lines.push("Storage Runtime");
  lines.push("---------------");
  lines.push(`Mode: ${feed.session.storage.mode}`);
  lines.push(`Path: ${feed.session.storage.storeFilePath}`);
  if (feed.session.storage.reason) {
    lines.push(`Fallback Reason: ${feed.session.storage.reason}`);
  }
  lines.push("");
  lines.push("Concept Difficulty");
  lines.push("------------------");
  for (const concept of feed.conceptDifficulty) {
    lines.push(
      `${concept.title}: first-pass ${concept.firstPassRate}% | avg attempts/student ${concept.avgAttemptsPerStudent}`
    );
  }
  lines.push("");
  lines.push("Top Misconceptions");
  lines.push("------------------");
  if (feed.topMisconceptions.length === 0) {
    lines.push("No misconception tags captured yet.");
  } else {
    for (const item of feed.topMisconceptions) {
      lines.push(`${item.tag}: ${item.count}`);
    }
  }
  lines.push("");
  lines.push("Team Summary");
  lines.push("------------");
  for (const team of feed.teams) {
    const submissionRate =
      team.finalSubmissions.total === 0
        ? "0/0"
        : `${team.finalSubmissions.validated}/${team.finalSubmissions.total}`;
    lines.push(
      `${team.name}: mission ${Math.min(team.missionIndex + 1, 8)} (${team.missionTitle}), score ${team.score}, badges [${team.badges.join(", ")}], submissions ${submissionRate}`
    );
    if (team.gateConceptId) {
      lines.push(`  - Gate active: ${team.gateConceptId}`);
    }
    if (team.stuck) {
      lines.push("  - Flag: Team appears stuck (no progress > 3 minutes)");
    }
  }

  return lines.join("\n");
}

export async function exportTeacherCsv(input: { sessionId: string; teacherKey: string }): Promise<string> {
  const store = await readStore();
  const session = requireSession(store, input.sessionId);

  if (session.teacherKey !== input.teacherKey) {
    throw new Error("Teacher key is invalid.");
  }

  const teams = store.teams.filter((team) => team.sessionId === session.id).sort((a, b) => a.name.localeCompare(b.name));

  const header = [
    "session_id",
    "session_title",
    "team_name",
    "student_nickname",
    "missions_completed",
    "team_score",
    "team_badges",
    "team_claim_code",
    "student_vote_count",
    "concept_attempts_cap",
    "concept_attempts_flow",
    "concept_attempts_data",
    "concept_attempts_draft",
    "concept_best_cap",
    "concept_best_flow",
    "concept_best_data",
    "concept_best_draft",
    "misconceptions",
    "submission_validated",
    "submission_time"
  ];

  const rows: string[] = [header.map(csvEscape).join(",")];

  for (const team of teams) {
    const members = teamMembers(store, session.id, team.id);

    for (const member of members) {
      const votes = store.votes.filter(
        (vote) => vote.sessionId === session.id && vote.teamId === team.id && vote.studentId === member.id
      );

      const attemptsByConcept = CONCEPT_ORDER.reduce(
        (accumulator, conceptId) => {
          accumulator[conceptId] = store.catalogAttempts.filter(
            (attempt) =>
              attempt.sessionId === session.id &&
              attempt.teamId === team.id &&
              attempt.studentId === member.id &&
              attempt.conceptId === conceptId
          );
          return accumulator;
        },
        {} as Record<ConceptId, CatalogAttemptRecord[]>
      );

      const misconceptions = Object.values(attemptsByConcept)
        .flat()
        .flatMap((attempt) => attempt.misconceptionTags)
        .join("|");

      const submission = store.finalSubmissions.find(
        (record) => record.sessionId === session.id && record.teamId === team.id && record.studentId === member.id
      );

      const row = [
        session.id,
        session.title,
        team.name,
        member.nickname,
        team.missionIndex,
        team.score,
        team.badges.join("|"),
        team.claimCode,
        votes.length,
        attemptsByConcept.cap.length,
        attemptsByConcept.flow.length,
        attemptsByConcept.data.length,
        attemptsByConcept.draft.length,
        Math.max(0, ...attemptsByConcept.cap.map((attempt) => attempt.score)),
        Math.max(0, ...attemptsByConcept.flow.map((attempt) => attempt.score)),
        Math.max(0, ...attemptsByConcept.data.map((attempt) => attempt.score)),
        Math.max(0, ...attemptsByConcept.draft.map((attempt) => attempt.score)),
        misconceptions,
        submission?.validated ? "yes" : "no",
        submission?.submittedAt ?? ""
      ];

      rows.push(row.map(csvEscape).join(","));
    }
  }

  return rows.join("\n");
}

export async function exportTeacherVotesCsv(input: { sessionId: string; teacherKey: string }): Promise<string> {
  const store = await readStore();
  const session = requireSession(store, input.sessionId);

  if (session.teacherKey !== input.teacherKey) {
    throw new Error("Teacher key is invalid.");
  }

  const rows: string[] = [];
  rows.push(
    [
      "session_id",
      "session_title",
      "team_name",
      "student_nickname",
      "mission_id",
      "vote_round",
      "option_id",
      "created_at"
    ]
      .map(csvEscape)
      .join(",")
  );

  for (const vote of store.votes
    .filter((entry) => entry.sessionId === session.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const team = store.teams.find((entry) => entry.id === vote.teamId);
    const student = store.students.find((entry) => entry.id === vote.studentId);

    rows.push(
      [
        session.id,
        session.title,
        team?.name ?? vote.teamId,
        student?.nickname ?? vote.studentId,
        vote.missionId,
        vote.round,
        vote.optionId,
        vote.createdAt
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  return rows.join("\n");
}

export async function archiveSession(input: { sessionId: string; teacherKey: string }): Promise<{ archived: true }> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    if (session.teacherKey !== input.teacherKey) {
      throw new Error("Teacher key is invalid.");
    }

    session.status = "archived";
    session.archivedAt = nowIso();

    return { archived: true };
  });
}

export async function deleteSession(input: { sessionId: string; teacherKey: string }): Promise<{ deleted: true }> {
  return withStore((store) => {
    const session = requireSession(store, input.sessionId);
    if (session.teacherKey !== input.teacherKey) {
      throw new Error("Teacher key is invalid.");
    }

    const keepSessionId = input.sessionId;

    store.sessions = store.sessions.filter((entry) => entry.id !== keepSessionId);
    store.teams = store.teams.filter((entry) => entry.sessionId !== keepSessionId);
    store.students = store.students.filter((entry) => entry.sessionId !== keepSessionId);
    store.votes = store.votes.filter((entry) => entry.sessionId !== keepSessionId);
    store.missionProgress = store.missionProgress.filter((entry) => entry.sessionId !== keepSessionId);
    store.catalogAttempts = store.catalogAttempts.filter((entry) => entry.sessionId !== keepSessionId);
    store.finalSubmissions = store.finalSubmissions.filter((entry) => entry.sessionId !== keepSessionId);

    return { deleted: true };
  });
}
