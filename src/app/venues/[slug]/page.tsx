import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VenueDetailView } from "@/components/venue-detail-view";
import { getVenueBySlug, listVenues } from "@/lib/catalog-repo";
import type { BookingFormStatus } from "@/lib/types";

export async function generateStaticParams() {
  const venues = await listVenues();
  return venues.map((venue) => ({ slug: venue.slug }));
}

function parseFormStatus(
  param: string | Array<string> | undefined,
): BookingFormStatus | undefined {
  if (param === "pending") {
    return { kind: "pending" };
  }
  if (param === "conflict") {
    return { kind: "conflict", message: "This venue is already booked on the selected date." };
  }
  if (param === "error") {
    return { kind: "error", message: "Unable to submit booking right now." };
  }
  if (param === "success") {
    return { kind: "success", bookingReference: "YRD-DEMO-V001" };
  }
  return undefined;
}

async function VenueDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const venue = await getVenueBySlug(slug);

  if (!venue) {
    notFound();
  }

  const initialDate = typeof sp.date === "string" ? sp.date : null;
  const parsedGuests =
    typeof sp.guests === "string" ? Number.parseInt(sp.guests, 10) : Number.NaN;
  const initialGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : 50;
  const flow = typeof sp.flow === "string" ? sp.flow : null;
  const formStatus = parseFormStatus(sp.formState);

  return (
    <VenueDetailView
      venue={venue}
      initialDate={initialDate}
      initialGuests={initialGuests}
      flow={flow}
      formStatus={formStatus}
    />
  );
}

export default function VenueDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading venue…</p>
        </main>
      }
    >
      <VenueDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
