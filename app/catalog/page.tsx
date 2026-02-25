"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { CONCEPT_CATALOG } from "@/lib/constants";
import { readStudentSession, StudentClientSession } from "@/lib/client";

type TeamStateResponse = {
  team: {
    gateConceptId: keyof typeof CONCEPT_CATALOG | null;
    claimCode: string | null;
  };
  gateConcept: {
    id: keyof typeof CONCEPT_CATALOG;
    title: string;
    teamPassedCount: number;
    teamMemberCount: number;
  } | null;
};

type CheckResponse = {
  passed: boolean;
  score: number;
  firstScore: number;
  bestScore: number;
  misconceptionTags: string[];
  teamGateCleared: boolean;
  badgeUnlocked: string | null;
};

export default function CatalogPage(): JSX.Element {
  const router = useRouter();
  const [studentSession, setStudentSession] = useState<StudentClientSession | null>(null);
  const [teamState, setTeamState] = useState<TeamStateResponse | null>(null);
  const [answers, setAnswers] = useState<[string, string]>(["", ""]);
  const [result, setResult] = useState<CheckResponse | null>(null);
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
          throw new Error("error" in payload ? payload.error : "Could not load concept gate.");
        }

        if (!cancelled) {
          setTeamState(payload);
          if (!payload.gateConcept && payload.team.claimCode) {
            router.replace("/complete");
          } else if (!payload.gateConcept) {
            router.replace("/play");
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load concept gate.");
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
  }, [studentSession, router]);

  const concept = useMemo(() => {
    if (!teamState?.gateConcept) {
      return null;
    }

    return CONCEPT_CATALOG[teamState.gateConcept.id];
  }, [teamState]);

  async function submitCheck(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!studentSession || !teamState?.gateConcept) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/catalog/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: studentSession.sessionId,
          teamId: studentSession.teamId,
          studentId: studentSession.studentId,
          conceptId: teamState.gateConcept.id,
          answers
        })
      });

      const payload = (await response.json()) as CheckResponse | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Could not submit concept check.");
      }

      setResult(payload);

      if (payload.teamGateCleared) {
        window.setTimeout(() => {
          router.push("/play");
        }, 600);
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit concept check.");
    } finally {
      setLoading(false);
    }
  }

  if (!concept || !teamState?.gateConcept) {
    return (
      <section className="panel">
        <p>Loading concept catalog...</p>
      </section>
    );
  }

  return (
    <section className="grid">
      <div className="panel">
        <h2>Concept Unlock: {concept.title}</h2>
        <p className="help">
          Read this short concept card, then answer two questions to unlock your team&apos;s next mission.
        </p>
      </div>

      <div className="panel stack">
        <p>
          <strong>Definition:</strong> {concept.definition}
        </p>
        <p>
          <strong>Why it mattered in your game:</strong> {concept.missionConnection}
        </p>
        <p>
          <strong>Example:</strong> {concept.example}
        </p>
        <p className="status-warn">
          Team progress: {teamState.gateConcept.teamPassedCount}/{teamState.gateConcept.teamMemberCount} members passed
          this concept.
        </p>
      </div>

      <form className="panel stack" onSubmit={(event) => void submitCheck(event)}>
        {concept.questions.map((question, questionIndex) => (
          <div key={question.id}>
            <p>
              <strong>
                Question {questionIndex + 1}: {question.prompt}
              </strong>
            </p>
            <div className="stack">
              {question.choices.map((choice) => (
                <label key={choice.id} className="inline">
                  <input
                    type="radio"
                    name={question.id}
                    checked={answers[questionIndex] === choice.id}
                    onChange={() =>
                      setAnswers((previous) => {
                        const next = [...previous] as [string, string];
                        next[questionIndex] = choice.id;
                        return next;
                      })
                    }
                  />
                  <span>{choice.text}</span>
                </label>
              ))}
            </div>
          </div>
        ))}

        <div className="inline">
          <button type="submit" disabled={loading || !answers[0] || !answers[1]}>
            {loading ? "Submitting..." : "Submit 2-Question Check"}
          </button>
          <button type="button" className="secondary" onClick={() => router.push("/lobby")}>
            Back to Lobby
          </button>
        </div>
      </form>

      {result ? (
        <div className="panel">
          <p className={result.passed ? "status-good" : "status-warn"}>
            Score: {result.score}/2 (First: {result.firstScore}/2, Best: {result.bestScore}/2)
          </p>
          {result.badgeUnlocked ? <p className="status-good">Badge unlocked for team: {result.badgeUnlocked}</p> : null}
          {!result.passed ? <p>Retry allowed. Discuss with your team and try again.</p> : null}
          {result.misconceptionTags.length > 0 ? (
            <p className="help">Misconception tags recorded: {result.misconceptionTags.join(", ")}</p>
          ) : null}
          {result.teamGateCleared ? <p className="status-good">Team gate cleared. Returning to missions.</p> : null}
        </div>
      ) : null}

      {error ? <div className="panel status-bad">{error}</div> : null}
    </section>
  );
}
