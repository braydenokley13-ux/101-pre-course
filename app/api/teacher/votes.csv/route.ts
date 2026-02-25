import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { exportTeacherVotesCsv } from "@/lib/game";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const teacherKey = searchParams.get("teacherKey");

    if (!sessionId || !teacherKey) {
      return NextResponse.json({ error: "sessionId and teacherKey are required." }, { status: 400 });
    }

    const csv = await exportTeacherVotesCsv({ sessionId, teacherKey });

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bow-vote-log-${sessionId}.csv"`
      }
    });
  } catch (error) {
    return errorResponse(error, "Unable to export vote log CSV.");
  }
}
