import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { submitCatalogCheck } from "@/lib/game";
import { ConceptId } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teamId?: string;
      studentId?: string;
      conceptId?: ConceptId;
      answers?: [string, string];
    };

    if (!body.sessionId || !body.teamId || !body.studentId || !body.conceptId || !body.answers) {
      return NextResponse.json(
        { error: "sessionId, teamId, studentId, conceptId, and answers are required." },
        { status: 400 }
      );
    }

    const result = await submitCatalogCheck({
      sessionId: body.sessionId,
      teamId: body.teamId,
      studentId: body.studentId,
      conceptId: body.conceptId,
      answers: body.answers
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to submit concept check.");
  }
}
