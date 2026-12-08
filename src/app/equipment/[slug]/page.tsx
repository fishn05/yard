import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EquipmentDetailView } from "@/components/equipment-detail-view";
import { getEquipmentBySlug, listEquipment } from "@/lib/catalog-repo";
import type { BookingFormStatus } from "@/lib/types";

export async function generateStaticParams() {
  const equipment = await listEquipment();
  return equipment.map((item) => ({ slug: item.slug }));
}

function parseFormStatus(
  param: string | Array<string> | undefined,
): BookingFormStatus | undefined {
  if (param === "pending") {
    return { kind: "pending" };
  }
  if (param === "conflict") {
    return { kind: "conflict", message: "Only 2 units available on this date." };
  }
  if (param === "error") {
    return { kind: "error", message: "Unable to submit booking right now." };
  }
  if (param === "success") {
    return { kind: "success", bookingReference: "YRD-DEMO-E001" };
  }
  return undefined;
}

async function EquipmentDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | Array<string> | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const item = await getEquipmentBySlug(slug);

  if (!item) {
    notFound();
  }

  const initialDate = typeof sp.date === "string" ? sp.date : null;
  const initialCity = typeof sp.city === "string" ? sp.city : null;
  const parsedQty = typeof sp.qty === "string" ? Number.parseInt(sp.qty, 10) : Number.NaN;
  const initialQuantity = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : undefined;
  const formStatus = parseFormStatus(sp.formState);

  return (
    <EquipmentDetailView
      equipment={item}
      initialDate={initialDate}
      initialCity={initialCity}
      initialQuantity={initialQuantity}
      formStatus={formStatus}
    />
  );
}

export default function EquipmentDetailPage({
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
          <p role="status">Loading equipment…</p>
        </main>
      }
    >
      <EquipmentDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
