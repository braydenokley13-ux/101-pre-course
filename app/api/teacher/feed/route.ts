import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { getTeacherFeed } from "@/lib/game";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const teacherKey = searchParams.get("teacherKey");

    if (!sessionId || !teacherKey) {
      return NextResponse.json({ error: "sessionId and teacherKey are required." }, { status: 400 });
    }

    const result = await getTeacherFeed({ sessionId, teacherKey });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to load teacher feed.");
  }
}
