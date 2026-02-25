import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { recordVote } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teamId?: string;
      studentId?: string;
      optionId?: string;
    };

    if (!body.sessionId || !body.teamId || !body.studentId || !body.optionId) {
      return NextResponse.json(
        { error: "sessionId, teamId, studentId, and optionId are required." },
        { status: 400 }
      );
    }

    const result = await recordVote({
      sessionId: body.sessionId,
      teamId: body.teamId,
      studentId: body.studentId,
      optionId: body.optionId
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to submit vote.");
  }
}
