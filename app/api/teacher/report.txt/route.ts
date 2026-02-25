import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { exportTeacherReteachReport } from "@/lib/game";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const teacherKey = searchParams.get("teacherKey");

    if (!sessionId || !teacherKey) {
      return NextResponse.json({ error: "sessionId and teacherKey are required." }, { status: 400 });
    }

    const reportText = await exportTeacherReteachReport({ sessionId, teacherKey });

    return new NextResponse(reportText, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="bow-reteach-${sessionId}.txt"`
      }
    });
  } catch (error) {
    return errorResponse(error, "Unable to export reteach report.");
  }
}
