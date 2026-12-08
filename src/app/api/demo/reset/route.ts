import { NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";

interface SeededBookingRow {
  id: string;
  bookingReference: string;
  venueId: string | null;
  equipmentId: string | null;
  eventDate: string;
  quantity: number;
  guestCount: number | null;
  deliveryCity: string | null;
  status: "confirmed" | "cancelled";
  organizerName: string;
  organizerCompany: string | null;
  organizerEmail: string;
  organizerPhone: string;
  notes: string | null;
  subtotalCentavos: number;
  commissionCentavos: number;
  totalCentavos: number;
  createdAt: string;
}

const SEEDED_BOOKINGS: ReadonlyArray<SeededBookingRow> = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    bookingReference: "YRD-DEMO-V001",
    venueId: "11111111-1111-4111-8111-111111111101",
    equipmentId: null,
    eventDate: "2026-12-18",
    quantity: 1,
    guestCount: 50,
    deliveryCity: null,
    status: "confirmed",
    organizerName: "Marco Reyes",
    organizerCompany: "Cebu Ops Collective",
    organizerEmail: "marco@cebuops.ph",
    organizerPhone: "+63 917 555 0142",
    notes: "Afternoon setup starting 2:00 PM.",
    subtotalCentavos: 1_800_000,
    commissionCentavos: 180_000,
    totalCentavos: 1_980_000,
    createdAt: "2026-12-01T08:00:00.000Z",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    bookingReference: "YRD-DEMO-E001",
    venueId: null,
    equipmentId: "22222222-2222-4222-8222-222222222201",
    eventDate: "2026-12-18",
    quantity: 50,
    guestCount: null,
    deliveryCity: "Cebu City",
    status: "confirmed",
    organizerName: "Marco Reyes",
    organizerCompany: "Cebu Ops Collective",
    organizerEmail: "marco@cebuops.ph",
    organizerPhone: "+63 917 555 0142",
    notes: "Deliver to Banilad gate.",
    subtotalCentavos: 175_000,
    commissionCentavos: 17_500,
    totalCentavos: 192_500,
    createdAt: "2026-12-01T08:15:00.000Z",
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    bookingReference: "YRD-DEMO-V002",
    venueId: "11111111-1111-4111-8111-111111111102",
    equipmentId: null,
    eventDate: "2026-12-19",
    quantity: 1,
    guestCount: 40,
    deliveryCity: null,
    status: "cancelled",
    organizerName: "Clara Lim",
    organizerCompany: null,
    organizerEmail: "clara@mandauehub.ph",
    organizerPhone: "+63 918 555 0199",
    notes: null,
    subtotalCentavos: 1_200_000,
    commissionCentavos: 120_000,
    totalCentavos: 1_320_000,
    createdAt: "2026-12-02T10:30:00.000Z",
  },
];

export async function POST(): Promise<NextResponse> {
  if (process.env.YARD_ENABLE_DEMO_RESET !== "true") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    await withTransaction(async (client) => {
      await client.query("DELETE FROM bookings");

      for (const booking of SEEDED_BOOKINGS) {
        await client.query(
          `INSERT INTO bookings (
            id,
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
            total_centavos,
            created_at
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9,
            $10, $11, $12, $13, $14, $15, $16, $17, $18
          )`,
          [
            booking.id,
            booking.bookingReference,
            booking.venueId,
            booking.equipmentId,
            booking.eventDate,
            booking.quantity,
            booking.guestCount,
            booking.deliveryCity,
            booking.status,
            booking.organizerName,
            booking.organizerCompany,
            booking.organizerEmail,
            booking.organizerPhone,
            booking.notes,
            booking.subtotalCentavos,
            booking.commissionCentavos,
            booking.totalCentavos,
            booking.createdAt,
          ],
        );
      }
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to complete request right now." },
      { status: 500 },
    );
  }
}
