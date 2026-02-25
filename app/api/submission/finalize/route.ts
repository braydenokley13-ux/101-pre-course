import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { finalizeSubmission } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teamId?: string;
      studentId?: string;
      claimCode?: string;
    };

    if (!body.sessionId || !body.teamId || !body.studentId || !body.claimCode) {
      return NextResponse.json(
        { error: "sessionId, teamId, studentId, and claimCode are required." },
        { status: 400 }
      );
    }

    const result = await finalizeSubmission({
      sessionId: body.sessionId,
      teamId: body.teamId,
      studentId: body.studentId,
      claimCode: body.claimCode
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to finalize submission.");
  }
}
