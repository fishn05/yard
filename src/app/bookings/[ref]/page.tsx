import { Suspense } from "react";
import { BookingConfirmationView } from "@/components/booking-confirmation-view";
import { FIXTURE_BOOKINGS } from "@/lib/fixtures";

export function generateStaticParams() {
  return FIXTURE_BOOKINGS.map((booking) => ({ ref: booking.reference }));
}

async function BookingDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const { ref } = await params;
  const sp = await searchParams;
  const baseBooking = FIXTURE_BOOKINGS.find((item) => item.reference === ref);

  const flow = typeof sp.flow === "string" ? sp.flow : null;

  if (!baseBooking) {
    return (
      <BookingConfirmationView
        booking={null}
        requestedRef={ref}
        flow={flow}
        allowCancel={true}
      />
    );
  }

  const statusOverride =
    sp.status === "cancelled"
      ? ("cancelled" as const)
      : sp.status === "confirmed"
        ? ("confirmed" as const)
        : baseBooking.status;

  return (
    <BookingConfirmationView
      booking={{ ...baseBooking, status: statusOverride }}
      requestedRef={ref}
      flow={flow}
      allowCancel={true}
    />
  );
}

export default function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading booking…</p>
        </main>
      }
    >
      <BookingDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
