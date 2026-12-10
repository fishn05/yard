import { NextResponse } from "next/server";
function retired() {
  return NextResponse.json(
    {
      error:
        "This endpoint has been replaced. Use the authenticated request and quote flow at /api/yard.",
    },
    { status: 410 },
  );
}
export const GET = retired;
export const POST = retired;
export const PATCH = retired;
export const DELETE = retired;
