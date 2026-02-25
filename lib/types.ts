export type SessionStatus = "active" | "archived";

export type ConceptId = "cap" | "flow" | "data" | "draft";

export type BadgeId = "CAP" | "FLOW" | "DATA" | "DRAFT";

export interface TeamGameState {
  budget: number;
  cash: number;
  fans: number;
  wins: number;
  rosterSlots: number;
  draftPicks: number;
  sideQuestPoints: number;
}

export interface SessionRecord {
  id: string;
  title: string;
  teacherKey: string;
  status: SessionStatus;
  createdAt: string;
  archivedAt: string | null;
}

export interface TeamRecord {
  id: string;
  sessionId: string;
  name: string;
  joinCode: string;
  missionIndex: number;
  score: number;
  claimCode: string | null;
  completedAt: string | null;
  badges: BadgeId[];
  gateConceptId: ConceptId | null;
  voteRound: 0 | 1;
  awaitingTieBreak: boolean;
  state: TeamGameState;
  lastProgressAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentRecord {
  id: string;
  sessionId: string;
  teamId: string;
  nickname: string;
  joinedAt: string;
  lastSeenAt: string;
}

export interface VoteRecord {
  id: string;
  sessionId: string;
  teamId: string;
  studentId: string;
  missionId: string;
  round: 0 | 1;
  optionId: string;
  createdAt: string;
}

export interface MissionProgressRecord {
  id: string;
  sessionId: string;
  teamId: string;
  missionId: string;
  optionId: string;
  outcome: string;
  tieBreakUsed: boolean;
  stateJson: TeamGameState;
  completedAt: string;
}

export interface CatalogAttemptRecord {
  id: string;
  sessionId: string;
  teamId: string;
  studentId: string;
  conceptId: ConceptId;
  q1: string;
  q2: string;
  passed: boolean;
  score: number;
  misconceptionTags: string[];
  createdAt: string;
}

export interface FinalSubmissionRecord {
  id: string;
  sessionId: string;
  teamId: string;
  studentId: string;
  claimCode: string;
  validated: boolean;
  submittedAt: string;
}

export interface DataStore {
  sessions: SessionRecord[];
  teams: TeamRecord[];
  students: StudentRecord[];
  votes: VoteRecord[];
  missionProgress: MissionProgressRecord[];
  catalogAttempts: CatalogAttemptRecord[];
  finalSubmissions: FinalSubmissionRecord[];
}

export interface MissionOption {
  id: string;
  label: string;
  feedback: string;
  effects: Partial<TeamGameState> & {
    scoreDelta?: number;
  };
}

export interface MissionDefinition {
  id: string;
  title: string;
  introText: string;
  dataPanel: Record<string, string>;
  decisions: MissionOption[];
  unlockConcept?: ConceptId;
}

export interface CatalogChoice {
  id: string;
  text: string;
  misconceptionTag?: string;
}

export interface CatalogQuestion {
  id: string;
  prompt: string;
  choices: CatalogChoice[];
  correctChoiceId: string;
}

export interface ConceptCatalogEntry {
  id: ConceptId;
  title: string;
  definition: string;
  missionConnection: string;
  example: string;
  questions: [CatalogQuestion, CatalogQuestion];
}

export interface VoteStatus {
  missionId: string;
  round: 0 | 1;
  activeStudentIds: string[];
  votedStudentIds: string[];
  allVoted: boolean;
  tally: Record<string, number>;
  awaitingTieBreak: boolean;
}
