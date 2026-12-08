import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { formatZodError, slugSchema } from "@/lib/validation";

interface VenueDetailRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  imageUrl: string;
  capacity: number;
  pricePerDayCentavos: number;
  description: string;
  address: string;
  amenities: Array<string>;
  supplierId: string;
  supplierName: string;
  supplierContactEmail: string;
  bookedDates: Array<string>;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await context.params;
  const parsedSlug = slugSchema.safeParse(slug);

  if (!parsedSlug.success) {
    return NextResponse.json(
      { error: formatZodError(parsedSlug.error) },
      { status: 400 },
    );
  }

  try {
    const result = await query<VenueDetailRow>(
      `
      SELECT
        v.id,
        v.slug,
        v.name,
        v.city,
        v.image_url AS "imageUrl",
        v.capacity,
        v.price_per_day_centavos AS "pricePerDayCentavos",
        v.description,
        v.address,
        v.amenities,
        s.id AS "supplierId",
        s.name AS "supplierName",
        s.contact_email AS "supplierContactEmail",
        COALESCE(
          (
            SELECT ARRAY_AGG(TO_CHAR(b.event_date, 'YYYY-MM-DD') ORDER BY b.event_date ASC)
            FROM bookings b
            WHERE b.venue_id = v.id
              AND b.status = 'confirmed'
          ),
          ARRAY[]::text[]
        ) AS "bookedDates"
      FROM venues v
      JOIN suppliers s ON s.id = v.supplier_id
      WHERE v.slug = $1
      `,
      [parsedSlug.data],
    );

    const row = result.rows[0];
    if (!row) {
      return NextResponse.json({ error: "Venue not found." }, { status: 404 });
    }

    return NextResponse.json(
      {
        venue: {
          id: row.id,
          slug: row.slug,
          name: row.name,
          city: row.city,
          imageUrl: row.imageUrl,
          capacity: row.capacity,
          pricePerDayCentavos: row.pricePerDayCentavos,
          description: row.description,
          address: row.address,
          amenities: row.amenities,
          supplier: {
            id: row.supplierId,
            name: row.supplierName,
            contactEmail: row.supplierContactEmail,
          },
          bookedDates: row.bookedDates,
        },
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to complete request right now." },
      { status: 500 },
    );
  }
}
