import { Suspense } from "react";
import { BookingsListView } from "@/components/bookings-list-view";
import { listBookings } from "@/lib/catalog-repo";
import type { AsyncViewState, BookingSummary } from "@/lib/types";

function parsePreviewState(
  param: string | Array<string> | undefined,
): AsyncViewState<ReadonlyArray<BookingSummary>> | undefined {
  if (param === "loading") {
    return { kind: "loading" };
  }
  if (param === "error") {
    return { kind: "error", message: "Could not load your bookings right now." };
  }
  if (param === "empty") {
    return { kind: "empty" };
  }
  return undefined;
}

async function BookingsContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const sp = await searchParams;
  const previewState = parsePreviewState(sp.state);
  const bookings = await listBookings();

  return <BookingsListView bookings={bookings} viewState={previewState} />;
}

export default function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading bookings…</p>
        </main>
      }
    >
      <BookingsContent searchParams={searchParams} />
    </Suspense>
  );
}
