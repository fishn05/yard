import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { BusinessProfile } from "@/components/yard-business";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <BusinessProfile />
    </Suspense>
  );
}
