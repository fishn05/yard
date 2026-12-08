import type { Metadata } from "next";
import { Suspense } from "react";
import { HostDashboardView } from "@/components/host-dashboard-view";
import { listBookings, listEquipment, listVenues } from "@/lib/catalog-repo";

export const metadata: Metadata = {
  title: "Host Dashboard — Yard",
  description:
    "Manage your Metro Cebu venues and rental equipment, track incoming reservations, and block unavailable dates.",
};

async function HostDashboardContent() {
  const [venues, equipment, bookings] = await Promise.all([
    listVenues({ includePaused: true }),
    listEquipment({ includePaused: true }),
    listBookings(),
  ]);

  return (
    <HostDashboardView
      initialVenues={venues}
      initialEquipment={equipment}
      initialBookings={bookings}
    />
  );
}

export default function HostDashboardPage() {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading Host Dashboard…</p>
        </main>
      }
    >
      <HostDashboardContent />
    </Suspense>
  );
}
