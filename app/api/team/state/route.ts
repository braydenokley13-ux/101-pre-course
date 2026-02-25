import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { getTeamState } from "@/lib/game";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");
    const teamId = searchParams.get("teamId");
    const studentId = searchParams.get("studentId") ?? undefined;

    if (!sessionId || !teamId) {
      return NextResponse.json({ error: "sessionId and teamId are required." }, { status: 400 });
    }

    const result = await getTeamState({ sessionId, teamId, studentId });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to load team state.");
  }
}
