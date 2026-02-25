"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { readStudentSession, StudentClientSession } from "@/lib/client";

type TeamStateResponse = {
  session: { id: string; title: string; status: string };
  team: {
    id: string;
    name: string;
    missionIndex: number;
    score: number;
    badges: string[];
    gateConceptId: string | null;
    claimCode: string | null;
    completedAt: string | null;
  };
  members: Array<{ id: string; nickname: string; lastSeenAt: string }>;
  currentMission: { id: string; title: string } | null;
  voteStatus:
    | {
        round: 0 | 1;
        allVoted: boolean;
        activeStudentIds: string[];
        votedStudentIds: string[];
        awaitingTieBreak: boolean;
      }
    | null;
  gateConcept: {
    id: string;
    title: string;
    teamPassedCount: number;
    teamMemberCount: number;
  } | null;
  completedMissionIds: string[];
};

export default function LobbyPage(): JSX.Element {
  const router = useRouter();
  const [studentSession, setStudentSession] = useState<StudentClientSession | null>(null);
  const [teamState, setTeamState] = useState<TeamStateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const session = readStudentSession();
    if (!session) {
      router.replace("/join");
      return;
    }

    setStudentSession(session);
  }, [router]);

  useEffect(() => {
    if (!studentSession) {
      return;
    }

    const currentSession = studentSession;
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const query = new URLSearchParams({
          sessionId: currentSession.sessionId,
          teamId: currentSession.teamId,
          studentId: currentSession.studentId
        });

        const response = await fetch(`/api/team/state?${query.toString()}`);
        const payload = (await response.json()) as TeamStateResponse | { error: string };

        if (!response.ok || "error" in payload) {
          throw new Error("error" in payload ? payload.error : "Could not load team state.");
        }

        if (!cancelled) {
          setTeamState(payload);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load team state.");
        }
      }
    }

    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [studentSession]);

  const nextAction = useMemo(() => {
    if (!teamState) {
      return { href: "/play", label: "Loading...", disabled: true };
    }

    if (teamState.team.claimCode) {
      return { href: "/complete", label: "Go to Completion", disabled: false };
    }

    if (teamState.gateConcept) {
      return { href: "/catalog", label: "Open Concept Check", disabled: false };
    }

    return { href: "/play", label: "Open Mission", disabled: false };
  }, [teamState]);

  return (
    <section className="grid">
      <div className="panel">
        <h2>Team Lobby</h2>
        <p className="help">
          Wait for teammates to join, then continue to the mission screen. Your team moves forward after everyone
          participates.
        </p>
      </div>

      {studentSession ? (
        <div className="panel">
          <h3>Signed In As</h3>
          <p>
            <strong>{studentSession.nickname}</strong> in <strong>{studentSession.teamName}</strong>
          </p>
          <p className="help mono">Session: {studentSession.sessionId}</p>
        </div>
      ) : null}

      {error ? <div className="panel status-bad">{error}</div> : null}

      {teamState ? (
        <>
          <div className="panel grid two">
            <div>
              <h3>Progress</h3>
              <p>
                Mission: <strong>{teamState.currentMission?.title ?? "All missions complete"}</strong>
              </p>
              <p>Completed missions: {teamState.completedMissionIds.length}/8</p>
              <p>Team score: {teamState.team.score}</p>
              <div className="badge-row">
                {["CAP", "FLOW", "DATA", "DRAFT"].map((badge) => (
                  <span key={badge} className={`badge ${teamState.team.badges.includes(badge) ? "on" : ""}`}>
                    {badge}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h3>Voting Status</h3>
              {teamState.voteStatus ? (
                <>
                  <p>
                    Round: {teamState.voteStatus.round === 0 ? "Main vote" : "Tie-break vote"}
                    {teamState.voteStatus.awaitingTieBreak ? " (Tie-break active)" : ""}
                  </p>
                  <p>
                    Votes in: {teamState.voteStatus.votedStudentIds.length}/{teamState.voteStatus.activeStudentIds.length}
                  </p>
                </>
              ) : (
                <p>No active vote right now.</p>
              )}

              {teamState.gateConcept ? (
                <p className="status-warn">
                  Concept gate: {teamState.gateConcept.title} ({teamState.gateConcept.teamPassedCount}/
                  {teamState.gateConcept.teamMemberCount} passed)
                </p>
              ) : null}
            </div>
          </div>

          <div className="panel">
            <h3>Team Members</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nickname</th>
                    <th>Last Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {teamState.members.map((member) => (
                    <tr key={member.id}>
                      <td>{member.nickname}</td>
                      <td>{new Date(member.lastSeenAt).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel inline">
            <button onClick={() => router.push(nextAction.href)} disabled={nextAction.disabled}>
              {nextAction.label}
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
