import { Suspense } from "react";
import { HomeDiscovery } from "@/components/home-discovery";
import { listEquipment, listVenues } from "@/lib/catalog-repo";

async function HomeContent() {
  const [venues, equipment] = await Promise.all([
    listVenues(),
    listEquipment(),
  ]);

  return <HomeDiscovery venues={venues} equipment={equipment} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="page-shell container" aria-busy="true">
          <p role="status">Loading Yard…</p>
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
