import type { NextRequest } from "next/server";
import { after, NextResponse } from "next/server";
import { flushMail } from "@/lib/yard-mail";
import { commandSchema } from "@/lib/yard-model";
import { execute, getSnapshot, sessionToken, YardError } from "@/lib/yard-service";

export async function GET() {
  try {
    return NextResponse.json(await getSnapshot(await sessionToken()), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    // oxlint-disable-next-line no-console -- Server-side diagnostics contain no request payloads.
    console.error(
      "Yard data unavailable",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      { error: "Yard is temporarily unavailable. Please try again." },
      { status: 503 },
    );
  }
}
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || (origin !== request.nextUrl.origin && origin !== process.env.APP_URL)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const parsed = commandSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 },
      );
    }
    const result = await execute(parsed.data, await sessionToken());
    after(flushMail);
    const { session, clearSession, ...payload } = result;
    const response = NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
    if (session) {
      response.cookies.set("yard_session", session, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 86_400,
      });
    }
    if (clearSession) {
      response.cookies.delete("yard_session");
    }
    return response;
  } catch (error) {
    if (error instanceof YardError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    // oxlint-disable-next-line no-console -- Server-side diagnostics contain no request payloads.
    console.error("Yard action failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Unable to save right now. Please try again." },
      { status: 503 },
    );
  }
}
