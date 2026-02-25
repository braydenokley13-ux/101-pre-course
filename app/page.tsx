import Link from "next/link";

export default function HomePage(): JSX.Element {
  return (
    <section className="grid">
      <div className="panel">
        <h2>Zoom Discovery Game</h2>
        <p>
          This app runs a full BOW Sports Capital intro game where students discover concepts while playing:
          caps and contracts, money in motion, analytics, and the draft.
        </p>
      </div>

      <div className="grid two">
        <div className="panel">
          <h3>Students</h3>
          <p className="help">Join with your team code and nickname, then play missions together.</p>
          <Link className="link-btn" href="/join">
            Go to Join
          </Link>
        </div>

        <div className="panel">
          <h3>Teacher</h3>
          <p className="help">Create a live class session, monitor teams, and export submissions as CSV.</p>
          <Link className="link-btn" href="/teacher">
            Open Teacher Dashboard
          </Link>
        </div>
      </div>
    </section>
  );
}
