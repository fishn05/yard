import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import {
  formatZodError,
  updateHostListingSchema,
  uuidSchema,
} from "@/lib/validation";
import { ApiError, isDbUnavailableError } from "../../../bookings/_helpers";

interface VenueUpdateRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  category: string;
  image_url: string;
  capacity: number;
  price_per_day_centavos: number;
  is_paused: boolean;
  blocked_dates: Array<string>;
}

interface EquipmentUpdateRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  category: string;
  image_url: string;
  quantity_total: number;
  min_order_quantity: number;
  price_per_unit_centavos: number;
  is_paused: boolean;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: formatZodError(parsedId.error) },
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

  const parsedBody = updateHostListingSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: formatZodError(parsedBody.error) },
      { status: 400 },
    );
  }

  const input = parsedBody.data;

  try {
    const updated = await withTransaction(async (client) => {
      const venueCheck = await client.query<{
        id: string;
        blocked_dates: Array<string>;
      }>(`SELECT id, blocked_dates FROM venues WHERE id = $1 FOR UPDATE`, [
        parsedId.data,
      ]);

      if (venueCheck.rows[0]) {
        const currentBlocked = venueCheck.rows[0].blocked_dates;
        let nextBlocked: Array<string> | null = null;
        if (input.toggleBlockedDate) {
          const exists = currentBlocked.includes(input.toggleBlockedDate);
          nextBlocked = exists
            ? currentBlocked.filter((d) => d !== input.toggleBlockedDate)
            : [...currentBlocked, input.toggleBlockedDate].toSorted();
        }

        const venueResult = await client.query<VenueUpdateRow>(
          `
          UPDATE venues
          SET
            is_paused = COALESCE($2, is_paused),
            price_per_day_centavos = COALESCE($3, price_per_day_centavos),
            capacity = COALESCE($4, capacity),
            blocked_dates = COALESCE($5, blocked_dates)
          WHERE id = $1
          RETURNING
            id,
            slug,
            name,
            city,
            category,
            image_url,
            capacity,
            price_per_day_centavos,
            is_paused,
            blocked_dates
          `,
          [
            parsedId.data,
            input.isPaused ?? null,
            input.pricePerDayCentavos ?? null,
            input.capacity ?? null,
            nextBlocked,
          ],
        );

        const row = venueResult.rows[0];
        return {
          id: row.id,
          slug: row.slug,
          name: row.name,
          city: row.city,
          category: row.category,
          imageUrl: row.image_url,
          capacity: row.capacity,
          pricePerDayCentavos: row.price_per_day_centavos,
          isPaused: row.is_paused,
          blockedDates: row.blocked_dates,
        };
      }

      const equipmentCheck = await client.query<{
        id: string;
        min_order_quantity: number;
      }>(
        `SELECT id, min_order_quantity FROM equipment_items WHERE id = $1 FOR UPDATE`,
        [parsedId.data],
      );

      if (!equipmentCheck.rows[0]) {
        throw new ApiError(404, "Listing not found.");
      }

      if (input.toggleBlockedDate) {
        throw new ApiError(
          400,
          "Blocked dates are only supported for venue listings.",
        );
      }

      if (
        input.quantityTotal !== undefined &&
        input.quantityTotal < equipmentCheck.rows[0].min_order_quantity
      ) {
        throw new ApiError(
          400,
          `Total stock cannot be less than minimum order quantity (${equipmentCheck.rows[0].min_order_quantity}).`,
        );
      }

      const equipmentResult = await client.query<EquipmentUpdateRow>(
        `
        UPDATE equipment_items
        SET
          is_paused = COALESCE($2, is_paused),
          price_per_unit_centavos = COALESCE($3, price_per_unit_centavos),
          quantity_total = COALESCE($4, quantity_total)
        WHERE id = $1
        RETURNING
          id,
          slug,
          name,
          city,
          category,
          image_url,
          quantity_total,
          min_order_quantity,
          price_per_unit_centavos,
          is_paused
        `,
        [
          parsedId.data,
          input.isPaused ?? null,
          input.pricePerUnitCentavos ?? null,
          input.quantityTotal ?? null,
        ],
      );

      const row = equipmentResult.rows[0];
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        city: row.city,
        category: row.category,
        imageUrl: row.image_url,
        quantityTotal: row.quantity_total,
        minOrderQuantity: row.min_order_quantity,
        pricePerUnitCentavos: row.price_per_unit_centavos,
        isPaused: row.is_paused,
      };
    });

    return NextResponse.json({ ok: true, listing: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }

    if (isDbUnavailableError(error)) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { error: "Unable to update listing right now." },
      { status: 500 },
    );
  }
}
