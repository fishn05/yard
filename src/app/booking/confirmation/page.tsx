import { Suspense } from "react";
import { BookingConfirmationView } from "@/components/booking-confirmation-view";
import { getBookingByReference, listBookings } from "@/lib/catalog-repo";

async function ConfirmationContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref : "YRD-DEMO-V001";
  const draftKey = typeof sp.draft === "string" ? sp.draft : null;
  const flow = typeof sp.flow === "string" ? sp.flow : null;
  const booking =
    (await getBookingByReference(ref)) ?? (await listBookings())[0] ?? null;

  return (
    <BookingConfirmationView
      booking={booking}
      requestedRef={ref}
      draftKey={draftKey}
      flow={flow}
    />
  );
}

export default function BookingConfirmationQueryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading confirmation…</p>
        </main>
      }
    >
      <ConfirmationContent searchParams={searchParams} />
    </Suspense>
  );
}
