import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { exportTeacherCsv } from "@/lib/game";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const teacherKey = searchParams.get("teacherKey");

    if (!sessionId || !teacherKey) {
      return NextResponse.json({ error: "sessionId and teacherKey are required." }, { status: 400 });
    }

    const csv = await exportTeacherCsv({ sessionId, teacherKey });

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bow-session-${sessionId}.csv"`
      }
    });
  } catch (error) {
    return errorResponse(error, "Unable to export CSV.");
  }
}
