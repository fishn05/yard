import crypto from "node:crypto";
import type { PoolClient, QueryResultRow } from "pg";
import { query } from "@/lib/db";

export interface BookingSummaryDto {
  reference: string;
  listingType: "venue" | "equipment";
  listingId: string;
  listingSlug: string;
  listingName: string;
  imageUrl: string;
  city: string;
  eventDate: string;
  quantity: number;
  guestCount: number | null;
  deliveryCity: string | null;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  organizerCompany: string | null;
  notes: string | null;
  status: "confirmed" | "cancelled";
  subtotalCentavos: number;
  commissionCentavos: number;
  totalCentavos: number;
  createdAt: string;
}

interface BookingSummaryRow extends QueryResultRow {
  reference: string;
  listingType: "venue" | "equipment";
  listingId: string;
  listingSlug: string;
  listingName: string;
  imageUrl: string;
  city: string;
  eventDate: string;
  quantity: number;
  guestCount: number | null;
  deliveryCity: string | null;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  organizerCompany: string | null;
  notes: string | null;
  status: "confirmed" | "cancelled";
  subtotalCentavos: number;
  commissionCentavos: number;
  totalCentavos: number;
  createdAt: Date | string;
}

export const BOOKING_SUMMARY_SELECT = `
  SELECT
    b.booking_reference AS "reference",
    CASE WHEN b.venue_id IS NOT NULL THEN 'venue' ELSE 'equipment' END AS "listingType",
    COALESCE(b.venue_id, b.equipment_id) AS "listingId",
    COALESCE(v.slug, e.slug) AS "listingSlug",
    COALESCE(v.name, e.name) AS "listingName",
    COALESCE(v.image_url, e.image_url) AS "imageUrl",
    COALESCE(v.city, b.delivery_city) AS "city",
    TO_CHAR(b.event_date, 'YYYY-MM-DD') AS "eventDate",
    b.quantity,
    b.guest_count AS "guestCount",
    b.delivery_city AS "deliveryCity",
    b.organizer_name AS "organizerName",
    b.organizer_email AS "organizerEmail",
    b.organizer_phone AS "organizerPhone",
    b.organizer_company AS "organizerCompany",
    b.notes,
    b.status,
    b.subtotal_centavos AS "subtotalCentavos",
    b.commission_centavos AS "commissionCentavos",
    b.total_centavos AS "totalCentavos",
    b.created_at AS "createdAt"
  FROM bookings b
  LEFT JOIN venues v ON v.id = b.venue_id
  LEFT JOIN equipment_items e ON e.id = b.equipment_id
`;

export function mapBookingRow(row: BookingSummaryRow): BookingSummaryDto {
  return {
    reference: row.reference,
    listingType: row.listingType,
    listingId: row.listingId,
    listingSlug: row.listingSlug,
    listingName: row.listingName,
    imageUrl: row.imageUrl,
    city: row.city,
    eventDate: row.eventDate,
    quantity: row.quantity,
    guestCount: row.guestCount,
    deliveryCity: row.deliveryCity,
    organizerName: row.organizerName,
    organizerEmail: row.organizerEmail,
    organizerPhone: row.organizerPhone,
    organizerCompany: row.organizerCompany,
    notes: row.notes,
    status: row.status,
    subtotalCentavos: row.subtotalCentavos,
    commissionCentavos: row.commissionCentavos,
    totalCentavos: row.totalCentavos,
    createdAt:
      typeof row.createdAt === "string"
        ? new Date(row.createdAt).toISOString()
        : row.createdAt.toISOString(),
  };
}

export async function findBookingByReference(
  reference: string,
  client?: PoolClient,
): Promise<BookingSummaryDto | null> {
  const sql = `${BOOKING_SUMMARY_SELECT} WHERE b.booking_reference = $1`;
  const result = client
    ? await client.query<BookingSummaryRow>(sql, [reference])
    : await query<BookingSummaryRow>(sql, [reference]);

  const row = result.rows[0];
  return row ? mapBookingRow(row) : null;
}

export async function listBookingsByStatus(
  status: "all" | "confirmed" | "cancelled",
): Promise<Array<BookingSummaryDto>> {
  const sql = `
    ${BOOKING_SUMMARY_SELECT}
    WHERE ($1::text = 'all' OR b.status = $1)
    ORDER BY b.created_at DESC, b.id DESC
  `;
  const result = await query<BookingSummaryRow>(sql, [status]);
  return result.rows.map(mapBookingRow);
}

/**
 * Generates a unique-looking YRD booking reference matching YRD-YYYY-XXXXXX.
 */
export function generateBookingReference(eventDate: string): string {
  const year = eventDate.slice(0, 4);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `YRD-${year}-${suffix}`;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function isPgUniqueViolation(
  error: unknown,
): error is { code: string; constraint?: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export function isDbUnavailableError(error: unknown): boolean {
  if (!process.env.DATABASE_URL) {
    return true;
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    return (
      error.code === "ECONNREFUSED" ||
      error.code === "ENOTFOUND" ||
      error.code === "ETIMEDOUT"
    );
  }
  return false;
}
