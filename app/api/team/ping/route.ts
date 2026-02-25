import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { pingStudent } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teamId?: string;
      studentId?: string;
    };

    if (!body.sessionId || !body.teamId || !body.studentId) {
      return NextResponse.json({ error: "sessionId, teamId, and studentId are required." }, { status: 400 });
    }

    const result = await pingStudent({
      sessionId: body.sessionId,
      teamId: body.teamId,
      studentId: body.studentId
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to update student presence.");
  }
}
