"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { clearTeacherSession, readTeacherSession, writeTeacherSession } from "@/lib/client";

type CreateSessionResponse = {
  session: {
    id: string;
    title: string;
    teacherKey: string;
  };
  teams: Array<{ id: string; name: string; joinCode: string }>;
};

type FeedResponse = {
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
    badges: string[];
    gateConceptId: string | null;
    voteStatus:
      | {
          activeStudentIds: string[];
          votedStudentIds: string[];
          round: 0 | 1;
          awaitingTieBreak: boolean;
        }
      | null;
    checkPassRates: Record<string, { passed: number; total: number; percent: number }>;
    claimCode: string | null;
    finalSubmissions: { validated: number; total: number };
    students: Array<{
      id: string;
      nickname: string;
      lastSeenAt: string;
      voteCount: number;
      conceptPasses: Record<"cap" | "flow" | "data" | "draft", boolean>;
      submissionValidated: boolean;
      submissionTime: string | null;
    }>;
    stuck: boolean;
    lastProgressAt: string;
  }>;
  conceptDifficulty: Array<{
    conceptId: string;
    title: string;
    firstPassRate: number;
    avgAttemptsPerStudent: number;
  }>;
  topMisconceptions: Array<{ tag: string; count: number }>;
};

export default function TeacherPage(): JSX.Element {
  const router = useRouter();

  const [title, setTitle] = useState("BOW Sports Capital Zoom Intro");
  const [teamCount, setTeamCount] = useState(4);

  const [sessionId, setSessionId] = useState("");
  const [teacherKey, setTeacherKey] = useState("");

  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const querySessionId = params.get("sessionId");
    const queryTeacherKey = params.get("teacherKey");

    if (querySessionId && queryTeacherKey) {
      setSessionId(querySessionId);
      setTeacherKey(queryTeacherKey);
      writeTeacherSession({ sessionId: querySessionId, teacherKey: queryTeacherKey });
      return;
    }

    const saved = readTeacherSession();
    if (saved) {
      setSessionId(saved.sessionId);
      setTeacherKey(saved.teacherKey);
    }
  }, []);

  useEffect(() => {
    if (!sessionId || !teacherKey) {
      return;
    }

    let cancelled = false;

    async function loadFeed(): Promise<void> {
      try {
        const query = new URLSearchParams({ sessionId, teacherKey });
        const response = await fetch(`/api/teacher/feed?${query.toString()}`);
        const payload = (await response.json()) as FeedResponse | { error: string };

        if (!response.ok || "error" in payload) {
          throw new Error("error" in payload ? payload.error : "Could not load feed.");
        }

        if (!cancelled) {
          setFeed(payload);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Could not load feed.");
        }
      }
    }

    void loadFeed();
    const timer = window.setInterval(() => {
      void loadFeed();
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionId, teacherKey]);

  async function createNewSession(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/session/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, teamCount })
      });

      const payload = (await response.json()) as CreateSessionResponse | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Could not create session.");
      }

      const nextSessionId = payload.session.id;
      const nextTeacherKey = payload.session.teacherKey;

      setSessionId(nextSessionId);
      setTeacherKey(nextTeacherKey);
      writeTeacherSession({ sessionId: nextSessionId, teacherKey: nextTeacherKey });
      router.replace(`/teacher?sessionId=${nextSessionId}&teacherKey=${nextTeacherKey}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create session.");
    } finally {
      setLoading(false);
    }
  }

  async function archiveCurrentSession(): Promise<void> {
    if (!sessionId || !teacherKey) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/teacher/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, teacherKey })
      });

      const payload = (await response.json()) as { archived?: true; error?: string };
      if (!response.ok || payload.error) {
        throw new Error(payload.error ?? "Could not archive session.");
      }
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Could not archive session.");
    } finally {
      setLoading(false);
    }
  }

  async function deleteCurrentSession(): Promise<void> {
    if (!sessionId || !teacherKey) {
      return;
    }

    if (typeof window !== "undefined") {
      const confirmed = window.confirm(
        "Delete this session and all related student/team data? This cannot be undone."
      );
      if (!confirmed) {
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/teacher/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, teacherKey })
      });

      const payload = (await response.json()) as { deleted?: true; error?: string };
      if (!response.ok || payload.error) {
        throw new Error(payload.error ?? "Could not delete session.");
      }

      setFeed(null);
      setSessionId("");
      setTeacherKey("");
      clearTeacherSession();
      router.replace("/teacher");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete session.");
    } finally {
      setLoading(false);
    }
  }

  const joinLink = useMemo(() => {
    if (!sessionId || typeof window === "undefined") {
      return "";
    }

    return `${window.location.origin}/join?sessionId=${sessionId}`;
  }, [sessionId]);

  return (
    <section className="grid">
      <div className="panel">
        <h2>Teacher Dashboard</h2>
        <p className="help">
          Create a class session, share the join link, monitor live team progress every 5 seconds, and export all
          submissions.
        </p>
      </div>

      <form className="panel grid two" onSubmit={(event) => void createNewSession(event)}>
        <div>
          <label htmlFor="session-title">Session title</label>
          <input
            id="session-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="BOW Sports Capital Intro"
            required
          />
        </div>

        <div>
          <label htmlFor="team-count">Team count</label>
          <select id="team-count" value={teamCount} onChange={(event) => setTeamCount(Number(event.target.value))}>
            {[2, 3, 4, 5, 6, 7].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </div>

        <div className="inline">
          <button type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create Session"}
          </button>
        </div>
      </form>

      {sessionId && teacherKey ? (
        <div className="panel stack">
          <h3>Live Session Controls</h3>
          <p>
            Session ID: <span className="mono">{sessionId}</span>
          </p>
          <p>
            Teacher Key: <span className="mono">{teacherKey}</span>
          </p>
          <p>
            Student join link: {" "}
            <a className="mono" href={joinLink}>
              {joinLink}
            </a>
          </p>

          <div className="inline">
            <a className="link-btn" href={`/api/teacher/export.csv?sessionId=${sessionId}&teacherKey=${teacherKey}`}>
              Export CSV
            </a>
            <a className="link-btn" href={`/api/teacher/votes.csv?sessionId=${sessionId}&teacherKey=${teacherKey}`}>
              Export Vote Log CSV
            </a>
            <a className="link-btn" href={`/api/teacher/report.txt?sessionId=${sessionId}&teacherKey=${teacherKey}`}>
              Export Reteach Report
            </a>
            <button type="button" className="warning" onClick={() => void archiveCurrentSession()} disabled={loading}>
              Archive Session
            </button>
            <button type="button" className="warning" onClick={() => void deleteCurrentSession()} disabled={loading}>
              Delete Session Data
            </button>
          </div>
        </div>
      ) : null}

      {feed ? (
        <>
          <div className="panel grid three">
            <div>
              <small className="help">Session</small>
              <p>
                <strong>{feed.session.title}</strong>
              </p>
              <p>Status: {feed.session.status}</p>
            </div>
            <div>
              <small className="help">Teams</small>
              <p>
                <strong>{feed.session.teamCount}</strong>
              </p>
            </div>
            <div>
              <small className="help">Students</small>
              <p>
                <strong>{feed.session.studentCount}</strong>
              </p>
            </div>
            <div>
              <small className="help">Storage Mode</small>
              <p>
                <strong>{feed.session.storage.mode}</strong>
              </p>
              {feed.session.storage.reason ? (
                <p className="help">Reason: {feed.session.storage.reason}</p>
              ) : (
                <p className="help">Path: {feed.session.storage.storeFilePath}</p>
              )}
            </div>
          </div>

          <div className="panel">
            <h3>Team Monitoring</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Team</th>
                    <th>Join Code</th>
                    <th>Mission</th>
                    <th>Vote Status</th>
                    <th>Checks</th>
                    <th>Claim</th>
                    <th>Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {feed.teams.map((team) => (
                    <tr key={team.id}>
                      <td>
                        <strong>{team.name}</strong>
                        <br />
                        Score: {team.score}
                        <div className="badge-row">
                          {["CAP", "FLOW", "DATA", "DRAFT"].map((badge) => (
                            <span key={badge} className={`badge ${team.badges.includes(badge) ? "on" : ""}`}>
                              {badge}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="mono">{team.joinCode}</td>
                      <td>
                        {team.missionTitle}
                        <br />
                        Step {Math.min(team.missionIndex + 1, 8)}
                      </td>
                      <td>
                        {team.voteStatus ? (
                          <>
                            {team.voteStatus.votedStudentIds.length}/{team.voteStatus.activeStudentIds.length} voted
                            <br />
                            {team.voteStatus.round === 0 ? "Main" : "Tie-break"}
                            {team.voteStatus.awaitingTieBreak ? " (active)" : ""}
                          </>
                        ) : (
                          "No live vote"
                        )}
                      </td>
                      <td>
                        {Object.entries(team.checkPassRates).map(([concept, value]) => (
                          <div key={concept}>
                            {concept.toUpperCase()}: {value.passed}/{value.total} ({value.percent}%)
                          </div>
                        ))}
                      </td>
                      <td>
                        {team.claimCode ? <span className="status-good mono">{team.claimCode}</span> : "Not ready"}
                        <br />
                        Submissions: {team.finalSubmissions.validated}/{team.finalSubmissions.total}
                      </td>
                      <td>
                        {team.gateConceptId ? <div className="status-warn">Gate: {team.gateConceptId}</div> : null}
                        {team.stuck ? <div className="status-bad">Stuck over 3 min</div> : null}
                        <small className="help">Updated {new Date(team.lastProgressAt).toLocaleTimeString()}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h3>Student Submission Tracker</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Team</th>
                    <th>Student</th>
                    <th>Votes</th>
                    <th>Concept Passes</th>
                    <th>Final Submission</th>
                    <th>Last Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {feed.teams.flatMap((team) =>
                    team.students.map((student) => (
                      <tr key={`${team.id}-${student.id}`}>
                        <td>{team.name}</td>
                        <td>{student.nickname}</td>
                        <td>{student.voteCount}</td>
                        <td>
                          {["cap", "flow", "data", "draft"].map((conceptKey) => (
                            <span
                              key={`${student.id}-${conceptKey}`}
                              className={`badge ${student.conceptPasses[conceptKey as "cap" | "flow" | "data" | "draft"] ? "on" : ""}`}
                            >
                              {conceptKey.toUpperCase()}
                            </span>
                          ))}
                        </td>
                        <td>
                          {student.submissionValidated ? (
                            <span className="status-good">Validated</span>
                          ) : (
                            <span className="status-warn">Pending</span>
                          )}
                          <br />
                          <small className="help">
                            {student.submissionTime ? new Date(student.submissionTime).toLocaleTimeString() : "No submission yet"}
                          </small>
                        </td>
                        <td>{new Date(student.lastSeenAt).toLocaleTimeString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid two">
            <div className="panel">
              <h3>Concept Difficulty (for reteach)</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Concept</th>
                      <th>First Pass Rate</th>
                      <th>Avg Attempts / Student</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feed.conceptDifficulty.map((item) => (
                      <tr key={item.conceptId}>
                        <td>{item.title}</td>
                        <td>{item.firstPassRate}%</td>
                        <td>{item.avgAttemptsPerStudent}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel">
              <h3>Top Misconceptions</h3>
              {feed.topMisconceptions.length === 0 ? (
                <p className="help">No misconception tags yet.</p>
              ) : (
                <ul>
                  {feed.topMisconceptions.map((item) => (
                    <li key={item.tag}>
                      <span className="mono">{item.tag}</span> ({item.count})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="panel">
          <p>No active session loaded yet. Create one above.</p>
        </div>
      )}

      {error ? <div className="panel status-bad">{error}</div> : null}
    </section>
  );
}
