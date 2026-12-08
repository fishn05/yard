import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { query } from "@/lib/db";
import {
  equipmentQuerySchema,
  formatZodError,
  searchParamsToRecord,
} from "@/lib/validation";

interface EquipmentSummaryRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  imageUrl: string;
  category: string;
  serviceCities: Array<string>;
  unitLabel: string;
  minOrderQuantity: number;
  quantityTotal: number;
  pricePerUnitCentavos: number;
  remainingQuantity: number | null;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = equipmentQuerySchema.safeParse(
    searchParamsToRecord(request.nextUrl.searchParams),
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const { date, city, category, qty } = parsed.data;

  try {
    const result = await query<EquipmentSummaryRow>(
      `
      WITH reserved AS (
        SELECT
          b.equipment_id,
          COALESCE(SUM(b.quantity), 0)::integer AS reserved_qty
        FROM bookings b
        WHERE $4::date IS NOT NULL
          AND b.equipment_id IS NOT NULL
          AND b.event_date = $4::date
          AND b.status = 'confirmed'
        GROUP BY b.equipment_id
      )
      SELECT
        e.id,
        e.slug,
        e.name,
        e.city,
        e.image_url AS "imageUrl",
        e.category,
        e.service_cities AS "serviceCities",
        e.unit_label AS "unitLabel",
        e.min_order_quantity AS "minOrderQuantity",
        e.quantity_total AS "quantityTotal",
        e.price_per_unit_centavos AS "pricePerUnitCentavos",
        CASE
          WHEN $4::date IS NULL THEN NULL
          ELSE GREATEST(0, e.quantity_total - COALESCE(r.reserved_qty, 0))::integer
        END AS "remainingQuantity"
      FROM equipment_items e
      LEFT JOIN reserved r ON r.equipment_id = e.id
      WHERE ($1::text IS NULL OR $1 = ANY(e.service_cities))
        AND ($2::text IS NULL OR e.category = $2)
        AND (
          $3::integer IS NULL
          OR (
            CASE
              WHEN $4::date IS NULL THEN e.quantity_total
              ELSE GREATEST(0, e.quantity_total - COALESCE(r.reserved_qty, 0))
            END
          ) >= $3::integer
        )
      ORDER BY e.name ASC, e.id ASC
      `,
      [city ?? null, category ?? null, qty ?? null, date ?? null],
    );

    return NextResponse.json({ equipment: result.rows }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to complete request right now." },
      { status: 500 },
    );
  }
}
