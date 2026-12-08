import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(): Promise<NextResponse> {
  try {
    await query("SELECT 1");
    return NextResponse.json({ ok: true, db: "connected" }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false, db: "unreachable" }, { status: 503 });
  }
}
