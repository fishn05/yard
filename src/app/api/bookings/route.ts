import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import {
  bookingsQuerySchema,
  createBookingSchema,
  formatZodError,
  searchParamsToRecord,
} from "@/lib/validation";
import {
  ApiError,
  findBookingByReference,
  generateBookingReference,
  isDbUnavailableError,
  isPgUniqueViolation,
  listBookingsByStatus,
} from "./_helpers";

interface VenueLockRow {
  id: string;
  capacity: number;
  price_per_day_centavos: number;
  is_paused: boolean;
  blocked_dates: Array<string>;
}

interface EquipmentLockRow {
  id: string;
  min_order_quantity: number;
  quantity_total: number;
  price_per_unit_centavos: number;
  service_cities: Array<string>;
  is_paused: boolean;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = bookingsQuerySchema.safeParse(
    searchParamsToRecord(request.nextUrl.searchParams),
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const bookings = await listBookingsByStatus(parsed.data.status);
    return NextResponse.json({ bookings }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to complete request right now." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = createBookingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const booking = await withTransaction(async (client) => {
      const reference = generateBookingReference(input.eventDate);

      if (input.listingType === "venue") {
        const venueResult = await client.query<VenueLockRow>(
          `
          SELECT id, capacity, price_per_day_centavos, is_paused, blocked_dates
          FROM venues
          WHERE id = $1
          FOR UPDATE
          `,
          [input.listingId],
        );

        const venue = venueResult.rows[0];
        if (!venue) {
          throw new ApiError(404, "Listing not found.");
        }

        if (venue.is_paused) {
          throw new ApiError(
            409,
            "This venue is currently paused by the host.",
          );
        }

        if (venue.blocked_dates.includes(input.eventDate)) {
          throw new ApiError(
            409,
            "This venue is blocked by the host on the selected date.",
          );
        }

        if (input.guestCount > venue.capacity) {
          throw new ApiError(
            400,
            `Guest count cannot exceed venue capacity of ${venue.capacity}.`,
          );
        }

        const existingResult = await client.query(
          `
          SELECT 1
          FROM bookings
          WHERE venue_id = $1
            AND event_date = $2::date
            AND status = 'confirmed'
          LIMIT 1
          `,
          [input.listingId, input.eventDate],
        );

        if (existingResult.rowCount && existingResult.rowCount > 0) {
          throw new ApiError(
            409,
            "This venue is already booked on the selected date.",
          );
        }

        const subtotalCentavos = venue.price_per_day_centavos;
        const commissionCentavos = Math.round(subtotalCentavos * 0.1);
        const totalCentavos = subtotalCentavos + commissionCentavos;

        await client.query(
          `
          INSERT INTO bookings (
            booking_reference,
            venue_id,
            equipment_id,
            event_date,
            quantity,
            guest_count,
            delivery_city,
            status,
            organizer_name,
            organizer_company,
            organizer_email,
            organizer_phone,
            notes,
            subtotal_centavos,
            commission_centavos,
            total_centavos
          )
          VALUES (
            $1, $2, NULL, $3::date, 1, $4, NULL, 'confirmed',
            $5, $6, $7, $8, $9, $10, $11, $12
          )
          `,
          [
            reference,
            input.listingId,
            input.eventDate,
            input.guestCount,
            input.organizerName,
            input.organizerCompany,
            input.organizerEmail,
            input.organizerPhone,
            input.notes,
            subtotalCentavos,
            commissionCentavos,
            totalCentavos,
          ],
        );
      } else {
        const equipmentResult = await client.query<EquipmentLockRow>(
          `
          SELECT
            id,
            min_order_quantity,
            quantity_total,
            price_per_unit_centavos,
            service_cities,
            is_paused
          FROM equipment_items
          WHERE id = $1
          FOR UPDATE
          `,
          [input.listingId],
        );

        const equipment = equipmentResult.rows[0];
        if (!equipment) {
          throw new ApiError(404, "Listing not found.");
        }

        if (equipment.is_paused) {
          throw new ApiError(
            409,
            "This equipment listing is currently paused by the host.",
          );
        }

        if (input.quantity < equipment.min_order_quantity) {
          throw new ApiError(
            400,
            `Minimum order quantity is ${equipment.min_order_quantity}.`,
          );
        }

        if (!equipment.service_cities.includes(input.deliveryCity)) {
          throw new ApiError(
            400,
            `Delivery to ${input.deliveryCity} is not available for this item.`,
          );
        }

        const reservedResult = await client.query<{ reserved_qty: number }>(
          `
          SELECT COALESCE(SUM(quantity), 0)::integer AS reserved_qty
          FROM bookings
          WHERE equipment_id = $1
            AND event_date = $2::date
            AND status = 'confirmed'
          `,
          [input.listingId, input.eventDate],
        );

        const reservedQty = reservedResult.rows[0]?.reserved_qty ?? 0;
        const availableQty = Math.max(0, equipment.quantity_total - reservedQty);

        if (input.quantity > availableQty) {
          throw new ApiError(
            409,
            `Only ${availableQty} unit(s) available on ${input.eventDate}.`,
          );
        }

        const subtotalCentavos =
          equipment.price_per_unit_centavos * input.quantity;
        const commissionCentavos = Math.round(subtotalCentavos * 0.1);
        const totalCentavos = subtotalCentavos + commissionCentavos;

        await client.query(
          `
          INSERT INTO bookings (
            booking_reference,
            venue_id,
            equipment_id,
            event_date,
            quantity,
            guest_count,
            delivery_city,
            status,
            organizer_name,
            organizer_company,
            organizer_email,
            organizer_phone,
            notes,
            subtotal_centavos,
            commission_centavos,
            total_centavos
          )
          VALUES (
            $1, NULL, $2, $3::date, $4, NULL, $5, 'confirmed',
            $6, $7, $8, $9, $10, $11, $12, $13
          )
          `,
          [
            reference,
            input.listingId,
            input.eventDate,
            input.quantity,
            input.deliveryCity,
            input.organizerName,
            input.organizerCompany,
            input.organizerEmail,
            input.organizerPhone,
            input.notes,
            subtotalCentavos,
            commissionCentavos,
            totalCentavos,
          ],
        );
      }

      const created = await findBookingByReference(reference, client);
      if (!created) {
        throw new Error("Created booking could not be loaded.");
      }

      return created;
    });

    return NextResponse.json({ booking }, { status: 201 });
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
      { error: "Unable to submit booking right now." },
      { status: 500 },
    );
  }
}
