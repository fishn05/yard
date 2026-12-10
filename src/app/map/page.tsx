import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { YardMap } from "@/components/yard-map";
export default function MapPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="map" />}>
      <YardMap />
    </Suspense>
  );
}
