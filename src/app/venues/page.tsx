import { Suspense } from "react";
import { VenueSearchView } from "@/components/venue-search-view";
import { FIXTURE_VENUES } from "@/lib/fixtures";
import type { AsyncViewState, VenueSummary } from "@/lib/types";

function parsePreviewState(
  stateParam: string | Array<string> | undefined,
): AsyncViewState<ReadonlyArray<VenueSummary>> | undefined {
  if (stateParam === "loading") {
    return { kind: "loading" };
  }
  if (stateParam === "error") {
    return {
      kind: "error",
      message: "Could not reach the venue catalog. Please try again.",
    };
  }
  if (stateParam === "empty") {
    return { kind: "empty" };
  }
  return undefined;
}

async function VenuesContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const params = await searchParams;
  const city = typeof params.city === "string" ? params.city : null;
  const date = typeof params.date === "string" ? params.date : null;
  const guests = typeof params.guests === "string" ? params.guests : null;
  const category = typeof params.category === "string" ? params.category : null;
  const flow = typeof params.flow === "string" ? params.flow : null;
  const previewState = parsePreviewState(params.state);

  return (
    <VenueSearchView
      venues={FIXTURE_VENUES}
      initialCity={city}
      initialDate={date}
      initialGuests={guests}
      initialCategory={category}
      flow={flow}
      viewState={previewState}
    />
  );
}

export default function VenuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading venues…</p>
        </main>
      }
    >
      <VenuesContent searchParams={searchParams} />
    </Suspense>
  );
}
