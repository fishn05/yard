import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { HomeDiscovery } from "@/components/home-discovery";
import { listEquipment, listVenues } from "@/lib/catalog-repo";

async function homeCatalog() {
  "use cache";
  cacheLife("minutes");
  cacheTag("yard-home-catalog");
  return Promise.all([listVenues(), listEquipment()]);
}

async function HomeContent() {
  const [venues, equipment] = await homeCatalog();

  return <HomeDiscovery venues={venues} equipment={equipment} />;
}

export default function Home() {
  return (
    <Suspense fallback={<PageSkeleton variant="home" />}>
      <HomeContent />
    </Suspense>
  );
}
