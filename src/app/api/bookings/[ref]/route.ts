import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import {
  bookingReferenceSchema,
  formatZodError,
  modifyBookingSchema,
} from "@/lib/validation";
import {
  ApiError,
  findBookingByReference,
  isDbUnavailableError,
  isPgUniqueViolation,
} from "../_helpers";

interface BookingLockRow {
  id: string;
  venue_id: string | null;
  equipment_id: string | null;
  event_date: string;
  quantity: number;
  guest_count: number | null;
  status: "confirmed" | "cancelled";
  notes: string | null;
}

interface VenueLockRow {
  id: string;
  capacity: number;
  price_per_day_centavos: number;
}

interface EquipmentLockRow {
  id: string;
  min_order_quantity: number;
  quantity_total: number;
  price_per_unit_centavos: number;
}

export async function GET(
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

export async function PATCH(
  request: NextRequest,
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsedBody = modifyBookingSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: formatZodError(parsedBody.error) },
      { status: 400 },
    );
  }

  const input = parsedBody.data;

  try {
    const booking = await withTransaction(async (client) => {
      const bookingResult = await client.query<BookingLockRow>(
        `
        SELECT
          id,
          venue_id,
          equipment_id,
          TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
          quantity,
          guest_count,
          status,
          notes
        FROM bookings
        WHERE booking_reference = $1
        FOR UPDATE
        `,
        [parsedRef.data],
      );

      const existing = bookingResult.rows[0];
      if (!existing) {
        throw new ApiError(404, "Booking not found.");
      }

      if (existing.status !== "confirmed") {
        throw new ApiError(409, "Only confirmed bookings can be modified.");
      }

      const nextEventDate = input.eventDate ?? existing.event_date;
      const nextNotes =
        input.notes !== undefined ? input.notes : existing.notes;

      if (existing.venue_id !== null) {
        const venueResult = await client.query<VenueLockRow>(
          `
          SELECT id, capacity, price_per_day_centavos
          FROM venues
          WHERE id = $1
          FOR UPDATE
          `,
          [existing.venue_id],
        );

        const venue = venueResult.rows[0];
        if (!venue) {
          throw new ApiError(404, "Listing not found.");
        }

        if (input.guestCount === null) {
          throw new ApiError(
            400,
            "Guest count is required for venue bookings.",
          );
        }

        const nextGuestCount = input.guestCount ?? existing.guest_count ?? 1;
        if (nextGuestCount > venue.capacity) {
          throw new ApiError(
            400,
            `Guest count cannot exceed venue capacity of ${venue.capacity}.`,
          );
        }

        if (nextEventDate !== existing.event_date) {
          const conflictResult = await client.query(
            `
            SELECT 1
            FROM bookings
            WHERE venue_id = $1
              AND event_date = $2::date
              AND status = 'confirmed'
              AND id <> $3
            LIMIT 1
            `,
            [existing.venue_id, nextEventDate, existing.id],
          );

          if (conflictResult.rowCount && conflictResult.rowCount > 0) {
            throw new ApiError(
              409,
              "This venue is already booked on the selected date.",
            );
          }
        }

        const subtotalCentavos = venue.price_per_day_centavos;
        const commissionCentavos = Math.round(subtotalCentavos * 0.1);
        const totalCentavos = subtotalCentavos + commissionCentavos;

        await client.query(
          `
          UPDATE bookings
          SET
            event_date = $1::date,
            guest_count = $2,
            notes = $3,
            subtotal_centavos = $4,
            commission_centavos = $5,
            total_centavos = $6
          WHERE id = $7
          `,
          [
            nextEventDate,
            nextGuestCount,
            nextNotes,
            subtotalCentavos,
            commissionCentavos,
            totalCentavos,
            existing.id,
          ],
        );
      } else if (existing.equipment_id !== null) {
        const equipmentResult = await client.query<EquipmentLockRow>(
          `
          SELECT id, min_order_quantity, quantity_total, price_per_unit_centavos
          FROM equipment_items
          WHERE id = $1
          FOR UPDATE
          `,
          [existing.equipment_id],
        );

        const equipment = equipmentResult.rows[0];
        if (!equipment) {
          throw new ApiError(404, "Listing not found.");
        }

        const nextQuantity = input.quantity ?? existing.quantity;
        if (nextQuantity < equipment.min_order_quantity) {
          throw new ApiError(
            400,
            `Minimum order quantity is ${equipment.min_order_quantity}.`,
          );
        }

        const reservedResult = await client.query<{ reserved_qty: number }>(
          `
          SELECT COALESCE(SUM(quantity), 0)::integer AS reserved_qty
          FROM bookings
          WHERE equipment_id = $1
            AND event_date = $2::date
            AND status = 'confirmed'
            AND id <> $3
          `,
          [existing.equipment_id, nextEventDate, existing.id],
        );

        const reservedQty = reservedResult.rows[0]?.reserved_qty ?? 0;
        const availableQty = Math.max(
          0,
          equipment.quantity_total - reservedQty,
        );

        if (nextQuantity > availableQty) {
          throw new ApiError(
            409,
            `Only ${availableQty} unit(s) available on ${nextEventDate}.`,
          );
        }

        const subtotalCentavos =
          equipment.price_per_unit_centavos * nextQuantity;
        const commissionCentavos = Math.round(subtotalCentavos * 0.1);
        const totalCentavos = subtotalCentavos + commissionCentavos;

        await client.query(
          `
          UPDATE bookings
          SET
            event_date = $1::date,
            quantity = $2,
            notes = $3,
            subtotal_centavos = $4,
            commission_centavos = $5,
            total_centavos = $6
          WHERE id = $7
          `,
          [
            nextEventDate,
            nextQuantity,
            nextNotes,
            subtotalCentavos,
            commissionCentavos,
            totalCentavos,
            existing.id,
          ],
        );
      }

      const updated = await findBookingByReference(parsedRef.data, client);
      if (!updated) {
        throw new Error("Updated booking could not be loaded.");
      }

      return updated;
    });

    return NextResponse.json({ booking }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    if (
      isPgUniqueViolation(error) &&
      error.constraint === "idx_bookings_venue_date_confirmed"
    ) {
      return NextResponse.json(
        { error: "This venue is already booked on the selected date." },
        { status: 409 },
      );
    }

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
