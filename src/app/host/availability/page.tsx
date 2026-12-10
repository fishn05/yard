import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { BusinessAvailability } from "@/components/yard-business";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="page" />}>
      <BusinessAvailability />
    </Suspense>
  );
}
