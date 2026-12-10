import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { BusinessListings } from "@/components/yard-business";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <BusinessListings />
    </Suspense>
  );
}
