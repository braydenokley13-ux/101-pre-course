import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { resolveMission } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teamId?: string;
    };

    if (!body.sessionId || !body.teamId) {
      return NextResponse.json({ error: "sessionId and teamId are required." }, { status: 400 });
    }

    const result = await resolveMission({
      sessionId: body.sessionId,
      teamId: body.teamId
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to resolve mission.");
  }
}
