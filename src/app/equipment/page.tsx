import { Suspense } from "react";
import { EquipmentSearchView } from "@/components/equipment-search-view";
import { listEquipment } from "@/lib/catalog-repo";
import type { AsyncViewState, EquipmentDetail } from "@/lib/types";

function parsePreviewState(
  stateParam: string | Array<string> | undefined,
): AsyncViewState<ReadonlyArray<EquipmentDetail>> | undefined {
  if (stateParam === "loading") {
    return { kind: "loading" };
  }
  if (stateParam === "error") {
    return {
      kind: "error",
      message: "Could not reach the equipment catalog. Please try again.",
    };
  }
  if (stateParam === "empty") {
    return { kind: "empty" };
  }
  return undefined;
}

async function EquipmentContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const params = await searchParams;
  const city = typeof params.city === "string" ? params.city : null;
  const date = typeof params.date === "string" ? params.date : null;
  const category = typeof params.category === "string" ? params.category : null;
  const qty = typeof params.qty === "string" ? params.qty : null;
  const flow = typeof params.flow === "string" ? params.flow : null;
  const venueName = typeof params.venueName === "string" ? params.venueName : null;
  const previewState = parsePreviewState(params.state);
  const equipment = await listEquipment();

  return (
    <EquipmentSearchView
      equipment={equipment}
      initialCity={city}
      initialDate={date}
      initialCategory={category}
      initialQty={qty}
      flow={flow}
      venueName={venueName}
      viewState={previewState}
    />
  );
}

export default function EquipmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading equipment…</p>
        </main>
      }
    >
      <EquipmentContent searchParams={searchParams} />
    </Suspense>
  );
}
