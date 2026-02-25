"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { readStudentSession, StudentClientSession } from "@/lib/client";

type TeamStateResponse = {
  session: { title: string };
  team: {
    id: string;
    name: string;
    claimCode: string | null;
    badges: string[];
  };
};

type FinalizeResponse = {
  validated: boolean;
  claimCode: string | null;
};

export default function CompletePage(): JSX.Element {
  const router = useRouter();
  const [studentSession, setStudentSession] = useState<StudentClientSession | null>(null);
  const [teamState, setTeamState] = useState<TeamStateResponse | null>(null);
  const [claimCodeInput, setClaimCodeInput] = useState("");
  const [result, setResult] = useState<FinalizeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
          throw new Error("error" in payload ? payload.error : "Could not load completion data.");
        }

        if (!cancelled) {
          setTeamState(payload);
          if (payload.team.claimCode) {
            setClaimCodeInput(payload.team.claimCode);
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load completion data.");
        }
      }
    }

    void load();
  }, [studentSession]);

  async function submitCompletion(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!studentSession) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/submission/finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: studentSession.sessionId,
          teamId: studentSession.teamId,
          studentId: studentSession.studentId,
          claimCode: claimCodeInput
        })
      });

      const payload = (await response.json()) as FinalizeResponse | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Could not submit completion.");
      }

      setResult(payload);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit completion.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="grid">
      <div className="panel">
        <h2>Completion + Claim Code</h2>
        <p className="help">Each student submits the team claim code so the teacher can verify participation.</p>
      </div>

      <div className="panel">
        <h3>Team Status</h3>
        <p>
          Team: <strong>{studentSession?.teamName ?? "..."}</strong>
        </p>
        <div className="badge-row">
          {["CAP", "FLOW", "DATA", "DRAFT"].map((badge) => (
            <span key={badge} className={`badge ${teamState?.team.badges.includes(badge) ? "on" : ""}`}>
              {badge}
            </span>
          ))}
        </div>
        <p className="help">Claim code is available after all missions and concept gates are completed.</p>
      </div>

      <form className="panel stack" onSubmit={(event) => void submitCompletion(event)}>
        <div>
          <label htmlFor="claim-code">Claim Code</label>
          <input
            id="claim-code"
            className="mono"
            value={claimCodeInput}
            onChange={(event) => setClaimCodeInput(event.target.value.toUpperCase())}
            placeholder="TEAM-CAPFLOWDATADRAFT-07-42"
            required
          />
        </div>

        <div className="inline">
          <button type="submit" disabled={loading || !claimCodeInput}>
            {loading ? "Submitting..." : "Submit Completion"}
          </button>
          <button type="button" className="secondary" onClick={() => router.push("/lobby")}>
            Back to Lobby
          </button>
        </div>
      </form>

      {result ? (
        <div className="panel">
          <p className={result.validated ? "status-good" : "status-bad"}>
            {result.validated
              ? "Submission validated. Your teacher can see this now."
              : "Submission did not validate. Check your code and try again."}
          </p>
          {result.claimCode ? (
            <p>
              Expected code: <span className="mono">{result.claimCode}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? <div className="panel status-bad">{error}</div> : null}
    </section>
  );
}
