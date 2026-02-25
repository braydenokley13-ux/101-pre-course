import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api";
import { createSession } from "@/lib/game";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as { title?: string; teamCount?: number };
    const result = await createSession({
      title: body.title ?? "BOW Sports Capital Session",
      teamCount: body.teamCount ?? 4
    });

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Unable to create session.");
  }
}
