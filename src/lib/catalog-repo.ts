import type { QueryResultRow } from "pg";
import { query } from "@/lib/db";
import {
  FIXTURE_BOOKINGS,
  FIXTURE_EQUIPMENT,
  FIXTURE_VENUES,
} from "@/lib/fixtures";
import type {
  BookingStatus,
  BookingSummary,
  EquipmentCategory,
  EquipmentDetail,
  MetroCebuCity,
  VenueCategory,
  VenueDetail,
} from "@/lib/types";

const METRO_CEBU_CITIES: ReadonlyArray<MetroCebuCity> = [
  "Cebu City",
  "Mandaue",
  "Lapu-Lapu",
  "Talisay",
];

const EQUIPMENT_CATEGORIES: ReadonlyArray<EquipmentCategory> = [
  "chairs",
  "tents",
  "sound",
  "lighting",
];

function toMetroCebuCity(value: string): MetroCebuCity {
  for (const city of METRO_CEBU_CITIES) {
    if (city === value) {
      return city;
    }
  }
  return "Cebu City";
}

function toEquipmentCategory(value: string): EquipmentCategory {
  for (const category of EQUIPMENT_CATEGORIES) {
    if (category === value) {
      return category;
    }
  }
  return "chairs";
}

function toVenueCategory(slug: string): VenueCategory {
  const fixture = FIXTURE_VENUES.find((v) => v.slug === slug);
  return fixture?.category ?? "gardens";
}

function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

interface VenueDbRow extends QueryResultRow {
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
}

interface VenueBookedDateRow extends QueryResultRow {
  venueId: string;
  eventDate: string;
}

interface EquipmentDbRow extends QueryResultRow {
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
  description: string;
  supplierId: string;
  supplierName: string;
  supplierContactEmail: string;
}

interface EquipmentReservedRow extends QueryResultRow {
  equipmentId: string;
  eventDate: string;
  reservedQty: number;
}

interface BookingDbRow extends QueryResultRow {
  reference: string;
  listingType: "venue" | "equipment";
  listingId: string;
  listingSlug: string;
  listingName: string;
  imageUrl: string;
  city: string;
  eventDate: string;
  quantity: number;
  unitLabel: string | null;
  guestCount: number | null;
  deliveryCity: string | null;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  organizerCompany: string | null;
  notes: string | null;
  status: BookingStatus;
  subtotalCentavos: number;
  commissionCentavos: number;
  totalCentavos: number;
  createdAt: Date | string;
}

function mapVenueRow(
  row: VenueDbRow,
  bookedDates: Array<string>,
): VenueDetail {
  const fixture = FIXTURE_VENUES.find((v) => v.slug === row.slug);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: toMetroCebuCity(row.city),
    category: toVenueCategory(row.slug),
    imageUrl: row.imageUrl,
    imageUrls: fixture?.imageUrls ?? [row.imageUrl],
    capacity: row.capacity,
    pricePerDayCentavos: row.pricePerDayCentavos,
    bookedDates,
    rating: fixture?.rating ?? 4.8,
    reviewCount: fixture?.reviewCount ?? 0,
    verifiedSupplier: fixture?.verifiedSupplier ?? true,
    description: row.description,
    address: row.address,
    amenities: row.amenities,
    reviews: fixture?.reviews ?? [],
    houseRules: fixture?.houseRules ?? [],
    cancellationPolicy:
      fixture?.cancellationPolicy ??
      "Free cancellation up to 7 days before your event date.",
    supplier: {
      id: row.supplierId,
      name: row.supplierName,
      contactEmail: row.supplierContactEmail,
    },
  };
}

function mapEquipmentRow(
  row: EquipmentDbRow,
  reservedByDate: Record<string, number>,
): EquipmentDetail {
  const fixture = FIXTURE_EQUIPMENT.find((e) => e.slug === row.slug);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    city: toMetroCebuCity(row.city),
    imageUrl: row.imageUrl,
    imageUrls: fixture?.imageUrls ?? [row.imageUrl],
    category: toEquipmentCategory(row.category),
    serviceCities: row.serviceCities.map(toMetroCebuCity),
    unitLabel: row.unitLabel,
    minOrderQuantity: row.minOrderQuantity,
    quantityTotal: row.quantityTotal,
    pricePerUnitCentavos: row.pricePerUnitCentavos,
    remainingQuantity: null,
    reservedByDate,
    rating: fixture?.rating ?? 4.8,
    reviewCount: fixture?.reviewCount ?? 0,
    verifiedSupplier: fixture?.verifiedSupplier ?? true,
    deliveryFeeByCity: fixture?.deliveryFeeByCity,
    reviews: fixture?.reviews ?? [],
    houseRules: fixture?.houseRules ?? [],
    cancellationPolicy:
      fixture?.cancellationPolicy ??
      "Free cancellation up to 48 hours before delivery.",
    description: row.description,
    supplier: {
      id: row.supplierId,
      name: row.supplierName,
      contactEmail: row.supplierContactEmail,
    },
  };
}

function mapBookingRow(row: BookingDbRow): BookingSummary {
  const createdAtIso =
    typeof row.createdAt === "string"
      ? new Date(row.createdAt).toISOString()
      : row.createdAt.toISOString();

  return {
    reference: row.reference,
    listingType: row.listingType,
    listingId: row.listingId,
    listingSlug: row.listingSlug,
    listingName: row.listingName,
    imageUrl: row.imageUrl,
    city: toMetroCebuCity(row.city),
    eventDate: row.eventDate,
    quantity: row.quantity,
    unitLabel: row.unitLabel ?? undefined,
    guestCount: row.guestCount,
    deliveryCity: row.deliveryCity ? toMetroCebuCity(row.deliveryCity) : null,
    organizerName: row.organizerName,
    organizerEmail: row.organizerEmail,
    organizerPhone: row.organizerPhone,
    organizerCompany: row.organizerCompany,
    notes: row.notes,
    status: row.status,
    subtotalCentavos: row.subtotalCentavos,
    commissionCentavos: row.commissionCentavos,
    totalCentavos: row.totalCentavos,
    createdAt: createdAtIso,
  };
}

const VENUE_SELECT = `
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
    s.contact_email AS "supplierContactEmail"
  FROM venues v
  INNER JOIN suppliers s ON s.id = v.supplier_id
`;

const EQUIPMENT_SELECT = `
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
    e.description,
    s.id AS "supplierId",
    s.name AS "supplierName",
    s.contact_email AS "supplierContactEmail"
  FROM equipment_items e
  INNER JOIN suppliers s ON s.id = e.supplier_id
`;

const BOOKING_SELECT = `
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
    e.unit_label AS "unitLabel",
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

export async function listVenues(): Promise<Array<VenueDetail>> {
  if (!hasDatabaseUrl()) {
    return [...FIXTURE_VENUES];
  }

  const [venuesRes, bookedRes] = await Promise.all([
    query<VenueDbRow>(`${VENUE_SELECT} ORDER BY v.name ASC, v.id ASC`),
    query<VenueBookedDateRow>(
      `
      SELECT
        venue_id AS "venueId",
        TO_CHAR(event_date, 'YYYY-MM-DD') AS "eventDate"
      FROM bookings
      WHERE venue_id IS NOT NULL
        AND status = 'confirmed'
      ORDER BY event_date ASC
      `,
    ),
  ]);

  const bookedByVenue = new Map<string, Array<string>>();
  for (const row of bookedRes.rows) {
    const existing = bookedByVenue.get(row.venueId);
    if (existing) {
      existing.push(row.eventDate);
    } else {
      bookedByVenue.set(row.venueId, [row.eventDate]);
    }
  }

  return venuesRes.rows.map((row) =>
    mapVenueRow(row, bookedByVenue.get(row.id) ?? []),
  );
}

export async function getVenueBySlug(
  slug: string,
): Promise<VenueDetail | null> {
  if (!hasDatabaseUrl()) {
    return FIXTURE_VENUES.find((v) => v.slug === slug) ?? null;
  }

  const venueRes = await query<VenueDbRow>(
    `${VENUE_SELECT} WHERE v.slug = $1 LIMIT 1`,
    [slug],
  );
  const row = venueRes.rows[0];
  if (!row) {
    return null;
  }

  const bookedRes = await query<{ eventDate: string }>(
    `
    SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS "eventDate"
    FROM bookings
    WHERE venue_id = $1
      AND status = 'confirmed'
    ORDER BY event_date ASC
    `,
    [row.id],
  );

  return mapVenueRow(
    row,
    bookedRes.rows.map((r) => r.eventDate),
  );
}

export async function listEquipment(): Promise<Array<EquipmentDetail>> {
  if (!hasDatabaseUrl()) {
    return [...FIXTURE_EQUIPMENT];
  }

  const [equipmentRes, reservedRes] = await Promise.all([
    query<EquipmentDbRow>(`${EQUIPMENT_SELECT} ORDER BY e.name ASC, e.id ASC`),
    query<EquipmentReservedRow>(
      `
      SELECT
        equipment_id AS "equipmentId",
        TO_CHAR(event_date, 'YYYY-MM-DD') AS "eventDate",
        COALESCE(SUM(quantity), 0)::integer AS "reservedQty"
      FROM bookings
      WHERE equipment_id IS NOT NULL
        AND status = 'confirmed'
      GROUP BY equipment_id, event_date
      `,
    ),
  ]);

  const reservedMap = new Map<string, Record<string, number>>();
  for (const row of reservedRes.rows) {
    const existing = reservedMap.get(row.equipmentId) ?? {};
    existing[row.eventDate] = row.reservedQty;
    reservedMap.set(row.equipmentId, existing);
  }

  return equipmentRes.rows.map((row) =>
    mapEquipmentRow(row, reservedMap.get(row.id) ?? {}),
  );
}

export async function getEquipmentBySlug(
  slug: string,
): Promise<EquipmentDetail | null> {
  if (!hasDatabaseUrl()) {
    return FIXTURE_EQUIPMENT.find((e) => e.slug === slug) ?? null;
  }

  const equipmentRes = await query<EquipmentDbRow>(
    `${EQUIPMENT_SELECT} WHERE e.slug = $1 LIMIT 1`,
    [slug],
  );
  const row = equipmentRes.rows[0];
  if (!row) {
    return null;
  }

  const reservedRes = await query<{ eventDate: string; reservedQty: number }>(
    `
    SELECT
      TO_CHAR(event_date, 'YYYY-MM-DD') AS "eventDate",
      COALESCE(SUM(quantity), 0)::integer AS "reservedQty"
    FROM bookings
    WHERE equipment_id = $1
      AND status = 'confirmed'
    GROUP BY event_date
    `,
    [row.id],
  );

  const reservedByDate: Record<string, number> = {};
  for (const r of reservedRes.rows) {
    reservedByDate[r.eventDate] = r.reservedQty;
  }

  return mapEquipmentRow(row, reservedByDate);
}

export async function listBookings(
  status: "all" | BookingStatus = "all",
): Promise<Array<BookingSummary>> {
  if (!hasDatabaseUrl()) {
    if (status === "all") {
      return [...FIXTURE_BOOKINGS];
    }
    return FIXTURE_BOOKINGS.filter((b) => b.status === status);
  }

  const res = await query<BookingDbRow>(
    `
    ${BOOKING_SELECT}
    WHERE ($1::text = 'all' OR b.status = $1)
    ORDER BY b.created_at DESC, b.id DESC
    `,
    [status],
  );

  return res.rows.map(mapBookingRow);
}

export async function getBookingByReference(
  ref: string,
): Promise<BookingSummary | null> {
  if (!hasDatabaseUrl()) {
    return FIXTURE_BOOKINGS.find((b) => b.reference === ref) ?? null;
  }

  const res = await query<BookingDbRow>(
    `
    ${BOOKING_SELECT}
    WHERE b.booking_reference = $1
    LIMIT 1
    `,
    [ref],
  );

  const row = res.rows[0];
  return row ? mapBookingRow(row) : null;
}
