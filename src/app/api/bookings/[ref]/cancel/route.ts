import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { bookingReferenceSchema, formatZodError } from "@/lib/validation";
import { findBookingByReference, isDbUnavailableError } from "../../_helpers";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ ref: string }> },
): Promise<NextResponse> {
  const { ref } = await context.params;
  const parsedRef = bookingReferenceSchema.safeParse(ref);

  if (!parsedRef.success) {
    return NextResponse.json(
      { error: formatZodError(parsedRef.error) },
      { status: 400 },
    );
  }

  try {
    await query(
      `
      UPDATE bookings
      SET status = 'cancelled'
      WHERE booking_reference = $1
        AND status = 'confirmed'
      `,
      [parsedRef.data],
    );

    const booking = await findBookingByReference(parsedRef.data);
    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ booking }, { status: 200 });
  } catch (error) {
    if (isDbUnavailableError(error)) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Unable to complete request right now." },
      { status: 500 },
    );
  }
}
