import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { joinTeam } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      teamCode?: string;
      nickname?: string;
    };

    if (!body.sessionId || !body.teamCode || !body.nickname) {
      return NextResponse.json({ error: "sessionId, teamCode, and nickname are required." }, { status: 400 });
    }

    const result = await joinTeam({
      sessionId: body.sessionId,
      teamCode: body.teamCode,
      nickname: body.nickname
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to join team.");
  }
}
