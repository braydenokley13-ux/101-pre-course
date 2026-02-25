import { NextResponse } from "next/server";

export function errorResponse(error: unknown, fallbackMessage = "Unexpected error", status = 400): NextResponse {
  const message = error instanceof Error ? error.message : fallbackMessage;
  return NextResponse.json({ error: message }, { status });
}
