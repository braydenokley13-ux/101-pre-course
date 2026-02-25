import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { deleteSession } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teacherKey?: string;
    };

    if (!body.sessionId || !body.teacherKey) {
      return NextResponse.json({ error: "sessionId and teacherKey are required." }, { status: 400 });
    }

    const result = await deleteSession({
      sessionId: body.sessionId,
      teacherKey: body.teacherKey
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to delete session.");
  }
}
