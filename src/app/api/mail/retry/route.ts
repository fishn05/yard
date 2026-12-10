import type { NextRequest} from "next/server";
import { NextResponse } from "next/server";
import { flushMail } from "@/lib/yard-mail";

export async function POST(request: NextRequest) {
  if (
    !process.env.MAIL_WORKER_SECRET ||
    request.headers.get("authorization") !== "Bearer " + process.env.MAIL_WORKER_SECRET
  ) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  await flushMail();
  return NextResponse.json({ ok: true });
}
