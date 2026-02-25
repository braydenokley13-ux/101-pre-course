# BOW Sports Capital Zoom Game

A Next.js full-stack classroom game for Zoom where students in teams discover:

- Caps and contracts
- Money in motion / league as a business
- Analytics
- Draft strategy

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Run locally:

```bash
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000).

## Smoke Test

Run a full API flow check (create session, join, vote, tie-break, concept gate, teacher feed):

```bash
npm run test:smoke
```

## Teacher Flow

1. Go to `/teacher`.
2. Create a session with team count.
3. Share the join link and team codes with students.
4. Watch live progress on the teacher dashboard.
5. Track each student's votes, concept passes, and final submission in the Student Submission Tracker.
6. Export CSV from the dashboard.
7. Export the full vote log CSV from the dashboard.
8. Export the reteach report (`.txt`) for your follow-up lesson.
9. Archive session when done.
10. Delete session data manually when you are ready to remove it.

## Student Flow

1. Go to `/join`.
2. Enter `sessionId`, team code, and nickname.
3. Wait in `/lobby`.
4. Play missions in `/play`.
5. Complete concept checks in `/catalog` when unlocked.
6. Submit claim code in `/complete`.

## Notes

- Data is stored in `data/store.json` for this implementation.
- This keeps setup simple for demos and local runs.
- For large production usage on Vercel, swap storage to a managed database.
- Runtime storage config:
  - `BOW_STORE_MODE=memory` forces in-memory storage.
  - `BOW_STORE_FILE=/custom/path/store.json` sets a custom file path.
  - On Vercel, default file storage path is `/tmp/bow-sports-capital-store.json`.
