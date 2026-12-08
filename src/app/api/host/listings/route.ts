import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  listBookings,
  listEquipment,
  listVenues,
} from "@/lib/catalog-repo";
import { withTransaction } from "@/lib/db";
import { createHostListingSchema, formatZodError } from "@/lib/validation";
import { isDbUnavailableError } from "../../bookings/_helpers";

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 80);
  return base.length > 0 ? base : "listing";
}

function randomSlugSuffix(): string {
  return crypto.randomBytes(2).toString("hex");
}

export async function GET(): Promise<NextResponse> {
  try {
    const [venues, equipment, bookings] = await Promise.all([
      listVenues({ includePaused: true }),
      listEquipment({ includePaused: true }),
      listBookings("all"),
    ]);

    return NextResponse.json({ venues, equipment, bookings }, { status: 200 });
  } catch (error) {
    if (isDbUnavailableError(error)) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Unable to load host listings right now." },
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

  const parsed = createHostListingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const created = await withTransaction(async (client) => {
      const existingSupplier = await client.query<{
        id: string;
        business_type: string;
      }>(
        `
        SELECT id, business_type
        FROM suppliers
        WHERE LOWER(contact_email) = LOWER($1)
        LIMIT 1
        `,
        [input.supplierEmail],
      );

      let supplierId: string;
      if (existingSupplier.rows[0]) {
        supplierId = existingSupplier.rows[0].id;
        const currentType = existingSupplier.rows[0].business_type;
        if (currentType !== input.listingType && currentType !== "both") {
          await client.query(
            `UPDATE suppliers SET business_type = 'both' WHERE id = $1`,
            [supplierId],
          );
        }
      } else {
        const insertedSupplier = await client.query<{ id: string }>(
          `
          INSERT INTO suppliers (name, business_type, contact_email, city)
          VALUES ($1, $2, $3, $4)
          RETURNING id
          `,
          [input.supplierName, input.listingType, input.supplierEmail, input.city],
        );
        supplierId = insertedSupplier.rows[0].id;
      }

      const tableName =
        input.listingType === "venue" ? "venues" : "equipment_items";
      const baseSlug = slugifyTitle(input.name);
      const slugCheck = await client.query(
        `SELECT 1 FROM ${tableName} WHERE slug = $1 LIMIT 1`,
        [baseSlug],
      );
      const slug =
        slugCheck.rowCount && slugCheck.rowCount > 0
          ? `${baseSlug}-${randomSlugSuffix()}`
          : baseSlug;

      if (input.listingType === "venue") {
        const venueResult = await client.query<{
          id: string;
          slug: string;
          name: string;
          city: string;
          category: string;
          image_url: string;
          capacity: number;
          price_per_day_centavos: number;
          description: string;
          address: string;
          amenities: Array<string>;
          is_paused: boolean;
          blocked_dates: Array<string>;
        }>(
          `
          INSERT INTO venues (
            supplier_id,
            slug,
            name,
            description,
            city,
            address,
            category,
            capacity,
            price_per_day_centavos,
            amenities,
            image_url
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          RETURNING
            id,
            slug,
            name,
            city,
            category,
            image_url,
            capacity,
            price_per_day_centavos,
            description,
            address,
            amenities,
            is_paused,
            blocked_dates
          `,
          [
            supplierId,
            slug,
            input.name,
            input.description,
            input.city,
            input.address,
            input.category,
            input.capacity,
            input.pricePerDayCentavos,
            input.amenities,
            input.imageUrl,
          ],
        );

        const row = venueResult.rows[0];
        return {
          listingType: "venue" as const,
          slug: row.slug,
          listing: {
            id: row.id,
            slug: row.slug,
            name: row.name,
            city: row.city,
            category: row.category,
            imageUrl: row.image_url,
            imageUrls: [row.image_url],
            capacity: row.capacity,
            pricePerDayCentavos: row.price_per_day_centavos,
            bookedDates: row.blocked_dates,
            blockedDates: row.blocked_dates,
            isPaused: row.is_paused,
            description: row.description,
            address: row.address,
            amenities: row.amenities,
            supplier: {
              id: supplierId,
              name: input.supplierName,
              contactEmail: input.supplierEmail,
            },
            rating: 5,
            reviewCount: 0,
            verifiedSupplier: true,
            reviews: [],
            houseRules: [],
            cancellationPolicy:
              "Free cancellation up to 7 days before your event date.",
          },
        };
      }

      const equipmentResult = await client.query<{
        id: string;
        slug: string;
        name: string;
        city: string;
        image_url: string;
        category: string;
        service_cities: Array<string>;
        unit_label: string;
        min_order_quantity: number;
        quantity_total: number;
        price_per_unit_centavos: number;
        description: string;
        is_paused: boolean;
      }>(
        `
        INSERT INTO equipment_items (
          supplier_id,
          slug,
          name,
          description,
          category,
          city,
          service_cities,
          unit_label,
          min_order_quantity,
          quantity_total,
          price_per_unit_centavos,
          image_url
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING
          id,
          slug,
          name,
          city,
          image_url,
          category,
          service_cities,
          unit_label,
          min_order_quantity,
          quantity_total,
          price_per_unit_centavos,
          description,
          is_paused
        `,
        [
          supplierId,
          slug,
          input.name,
          input.description,
          input.category,
          input.city,
          input.serviceCities,
          input.unitLabel,
          input.minOrderQuantity,
          input.quantityTotal,
          input.pricePerUnitCentavos,
          input.imageUrl,
        ],
      );

      const row = equipmentResult.rows[0];
      return {
        listingType: "equipment" as const,
        slug: row.slug,
        listing: {
          id: row.id,
          slug: row.slug,
          name: row.name,
          city: row.city,
          imageUrl: row.image_url,
          imageUrls: [row.image_url],
          category: row.category,
          serviceCities: row.service_cities,
          unitLabel: row.unit_label,
          minOrderQuantity: row.min_order_quantity,
          quantityTotal: row.quantity_total,
          pricePerUnitCentavos: row.price_per_unit_centavos,
          remainingQuantity: null,
          isPaused: row.is_paused,
          description: row.description,
          supplier: {
            id: supplierId,
            name: input.supplierName,
            contactEmail: input.supplierEmail,
          },
          rating: 5,
          reviewCount: 0,
          verifiedSupplier: true,
          reviews: [],
          houseRules: [],
          cancellationPolicy:
            "Free cancellation up to 7 days before your event date.",
        },
      };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (isDbUnavailableError(error)) {
      return NextResponse.json(
        { error: "Database unavailable." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Unable to publish listing right now." },
      { status: 500 },
    );
  }
}
