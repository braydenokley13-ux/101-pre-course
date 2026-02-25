"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { writeStudentSession } from "@/lib/client";

type JoinResponse = {
  sessionId: string;
  teamId: string;
  studentId: string;
  nickname: string;
  teamName: string;
  sessionTitle: string;
};

export default function JoinPage(): JSX.Element {
  const router = useRouter();

  const [sessionId, setSessionId] = useState("");
  const [teamCode, setTeamCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("sessionId");
    if (fromUrl) {
      setSessionId(fromUrl);
    }
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/team/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          teamCode,
          nickname
        })
      });

      const payload = (await response.json()) as JoinResponse | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "Could not join team.");
      }

      writeStudentSession(payload);
      router.push("/lobby");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not join team.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="grid">
      <div className="panel">
        <h2>Join Your Team</h2>
        <p className="help">
          Type the session ID and your 5-character team code from your teacher. Every student uses their own
          nickname.
        </p>
      </div>

      <form className="panel stack" onSubmit={onSubmit}>
        <div>
          <label htmlFor="session-id">Session ID</label>
          <input
            id="session-id"
            value={sessionId}
            onChange={(event) => setSessionId(event.target.value)}
            placeholder="Paste session ID"
            required
          />
        </div>

        <div>
          <label htmlFor="team-code">Team Code</label>
          <input
            id="team-code"
            value={teamCode}
            onChange={(event) => setTeamCode(event.target.value.toUpperCase())}
            placeholder="Example: A7B4D"
            maxLength={5}
            required
          />
        </div>

        <div>
          <label htmlFor="nickname">Nickname</label>
          <input
            id="nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="How your team knows you"
            required
          />
        </div>

        {error ? <p className="status-bad">{error}</p> : null}

        <div className="inline">
          <button type="submit" disabled={loading}>
            {loading ? "Joining..." : "Join Team"}
          </button>
        </div>
      </form>
    </section>
  );
}
