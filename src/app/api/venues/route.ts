import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { query } from "@/lib/db";
import {
  formatZodError,
  searchParamsToRecord,
  venuesQuerySchema,
} from "@/lib/validation";

interface VenueSummaryRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  imageUrl: string;
  capacity: number;
  pricePerDayCentavos: number;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = venuesQuerySchema.safeParse(
    searchParamsToRecord(request.nextUrl.searchParams),
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const { date, city, guests } = parsed.data;

  try {
    const result = await query<VenueSummaryRow>(
      `
      SELECT
        v.id,
        v.slug,
        v.name,
        v.city,
        v.image_url AS "imageUrl",
        v.capacity,
        v.price_per_day_centavos AS "pricePerDayCentavos"
      FROM venues v
      WHERE ($1::text IS NULL OR v.city = $1)
        AND ($2::integer IS NULL OR v.capacity >= $2)
        AND (
          $3::date IS NULL
          OR NOT EXISTS (
            SELECT 1
            FROM bookings b
            WHERE b.venue_id = v.id
              AND b.event_date = $3::date
              AND b.status = 'confirmed'
          )
        )
      ORDER BY v.name ASC, v.id ASC
      `,
      [city ?? null, guests ?? null, date ?? null],
    );

    return NextResponse.json({ venues: result.rows }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to complete request right now." },
      { status: 500 },
    );
  }
}
