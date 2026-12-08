import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { query } from "@/lib/db";
import {
  equipmentDetailQuerySchema,
  formatZodError,
  searchParamsToRecord,
  slugSchema,
} from "@/lib/validation";

interface EquipmentDetailRow {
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
  description: string;
  supplierId: string;
  supplierName: string;
  supplierContactEmail: string;
}

export async function GET(
  request: NextRequest,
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

  const parsedQuery = equipmentDetailQuerySchema.safeParse(
    searchParamsToRecord(request.nextUrl.searchParams),
  );
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: formatZodError(parsedQuery.error) },
      { status: 400 },
    );
  }

  const { date } = parsedQuery.data;

  try {
    const result = await query<EquipmentDetailRow>(
      `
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
          WHEN $2::date IS NULL THEN NULL
          ELSE GREATEST(
            0,
            e.quantity_total - COALESCE((
              SELECT SUM(b.quantity)::integer
              FROM bookings b
              WHERE b.equipment_id = e.id
                AND b.event_date = $2::date
                AND b.status = 'confirmed'
            ), 0)
          )::integer
        END AS "remainingQuantity",
        e.description,
        s.id AS "supplierId",
        s.name AS "supplierName",
        s.contact_email AS "supplierContactEmail"
      FROM equipment_items e
      JOIN suppliers s ON s.id = e.supplier_id
      WHERE e.slug = $1
      `,
      [parsedSlug.data, date ?? null],
    );

    const row = result.rows[0];
    if (!row) {
      return NextResponse.json(
        { error: "Equipment item not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        equipment: {
          id: row.id,
          slug: row.slug,
          name: row.name,
          city: row.city,
          imageUrl: row.imageUrl,
          category: row.category,
          serviceCities: row.serviceCities,
          unitLabel: row.unitLabel,
          minOrderQuantity: row.minOrderQuantity,
          quantityTotal: row.quantityTotal,
          pricePerUnitCentavos: row.pricePerUnitCentavos,
          remainingQuantity: row.remainingQuantity,
          description: row.description,
          supplier: {
            id: row.supplierId,
            name: row.supplierName,
            contactEmail: row.supplierContactEmail,
          },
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
