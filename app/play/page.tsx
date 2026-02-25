"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { readStudentSession, StudentClientSession } from "@/lib/client";

type Mission = {
  id: string;
  title: string;
  introText: string;
  dataPanel: Record<string, string>;
  decisions: Array<{ id: string; label: string; feedback: string }>;
};

type TeamStateResponse = {
  session: { id: string; title: string; status: string };
  team: {
    id: string;
    missionIndex: number;
    score: number;
    badges: string[];
    gateConceptId: string | null;
    claimCode: string | null;
  };
  members: Array<{ id: string; nickname: string }>;
  currentMission: Mission | null;
  voteStatus:
    | {
        round: 0 | 1;
        allVoted: boolean;
        activeStudentIds: string[];
        votedStudentIds: string[];
        tally: Record<string, number>;
        awaitingTieBreak: boolean;
      }
    | null;
  gateConcept: { id: string; title: string } | null;
  completedMissionIds: string[];
};

type ResolveResponse = {
  status: "waiting" | "tie-break" | "resolved";
  message: string;
  missionId: string;
  chosenOptionId?: string;
  requiresCatalog?: boolean;
};

export default function PlayPage(): JSX.Element {
  const router = useRouter();
  const [studentSession, setStudentSession] = useState<StudentClientSession | null>(null);
  const [teamState, setTeamState] = useState<TeamStateResponse | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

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
          throw new Error("error" in payload ? payload.error : "Could not load mission state.");
        }

        if (!cancelled) {
          setTeamState(payload);

          if (payload.gateConcept) {
            setInfo("Your team unlocked a concept check. Complete it before the next mission.");
          }

          if (payload.team.claimCode) {
            setInfo("All missions and concept gates are complete. Submit your claim code now.");
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load mission state.");
        }
      }
    }

    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [studentSession]);

  const myHasVoted = useMemo(() => {
    if (!teamState || !studentSession || !teamState.voteStatus) {
      return false;
    }
    return teamState.voteStatus.votedStudentIds.includes(studentSession.studentId);
  }, [teamState, studentSession]);

  async function submitVote(optionId: string): Promise<void> {
    if (!studentSession) {
      return;
    }

    setActionBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: studentSession.sessionId,
          teamId: studentSession.teamId,
          studentId: studentSession.studentId,
          optionId
        })
      });

      const payload = (await response.json()) as { voteStatus?: TeamStateResponse["voteStatus"]; error?: string };

      if (!response.ok || payload.error) {
        throw new Error(payload.error ?? "Vote failed.");
      }

      setSelectedOption(optionId);
      setInfo("Vote recorded. Wait until every active teammate votes.");
    } catch (voteError) {
      setError(voteError instanceof Error ? voteError.message : "Vote failed.");
    } finally {
      setActionBusy(false);
    }
  }

  async function resolveMissionNow(): Promise<void> {
    if (!studentSession) {
      return;
    }

    setActionBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/mission/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: studentSession.sessionId,
          teamId: studentSession.teamId
        })
      });

      const payload = (await response.json()) as ResolveResponse | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Could not resolve mission.");
      }

      setSelectedOption(null);
      setInfo(payload.message);

      if (payload.status === "resolved" && payload.requiresCatalog) {
        window.setTimeout(() => {
          router.push("/catalog");
        }, 500);
      }
    } catch (resolveError) {
      setError(resolveError instanceof Error ? resolveError.message : "Could not resolve mission.");
    } finally {
      setActionBusy(false);
    }
  }

  if (!studentSession) {
    return (
      <section className="panel">
        <p>Loading your session...</p>
      </section>
    );
  }

  return (
    <section className="grid">
      <div className="panel">
        <h2>Mission Play</h2>
        <p className="help">
          Everyone in your team votes. When all active members vote, resolve the mission to see the consequence.
        </p>
      </div>

      {teamState?.team.claimCode ? (
        <div className="panel inline">
          <p className="status-good">Your team has a claim code ready.</p>
          <button onClick={() => router.push("/complete")}>Go to Completion</button>
        </div>
      ) : null}

      {teamState?.gateConcept ? (
        <div className="panel inline">
          <p className="status-warn">Concept check unlocked: {teamState.gateConcept.title}</p>
          <button onClick={() => router.push("/catalog")}>Open Concept Catalog</button>
        </div>
      ) : null}

      {teamState?.currentMission ? (
        <div className="panel stack">
          <h3>
            Mission {teamState.team.missionIndex + 1}: {teamState.currentMission.title}
          </h3>
          <p>{teamState.currentMission.introText}</p>

          <div className="grid three">
            {Object.entries(teamState.currentMission.dataPanel).map(([label, value]) => (
              <div className="panel" key={label}>
                <small className="help">{label}</small>
                <p>
                  <strong>{value}</strong>
                </p>
              </div>
            ))}
          </div>

          <div className="grid two">
            {teamState.currentMission.decisions.map((option) => {
              const selected = selectedOption === option.id;
              const count = teamState.voteStatus?.tally?.[option.id] ?? 0;

              return (
                <button
                  key={option.id}
                  className={`choice-btn ${selected ? "selected" : ""}`}
                  type="button"
                  onClick={() => void submitVote(option.id)}
                  disabled={actionBusy || Boolean(teamState.gateConcept)}
                >
                  <strong>{option.label}</strong>
                  <p className="help">Votes: {count}</p>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="panel">
          <p>All missions are complete.</p>
        </div>
      )}

      {teamState?.voteStatus ? (
        <div className="panel stack">
          <h3>Vote Tracker</h3>
          <p>
            Round: {teamState.voteStatus.round === 0 ? "Main vote" : "Tie-break vote"}
            {teamState.voteStatus.awaitingTieBreak ? " (Tie-break required)" : ""}
          </p>
          <p>
            Votes in: {teamState.voteStatus.votedStudentIds.length}/{teamState.voteStatus.activeStudentIds.length}
          </p>
          <p>{myHasVoted ? "You voted." : "You still need to vote."}</p>

          <div className="inline">
            <button type="button" onClick={() => void resolveMissionNow()} disabled={!teamState.voteStatus.allVoted || actionBusy}>
              Resolve Mission
            </button>
            <button type="button" className="secondary" onClick={() => router.push("/lobby")}>
              Back to Lobby
            </button>
          </div>
        </div>
      ) : null}

      <div className="panel">
        <h3>Team Badges</h3>
        <div className="badge-row">
          {["CAP", "FLOW", "DATA", "DRAFT"].map((badge) => (
            <span key={badge} className={`badge ${teamState?.team.badges.includes(badge) ? "on" : ""}`}>
              {badge}
            </span>
          ))}
        </div>
      </div>

      {info ? <div className="panel status-good">{info}</div> : null}
      {error ? <div className="panel status-bad">{error}</div> : null}
    </section>
  );
}
