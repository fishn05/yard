import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { BusinessRecords } from "@/components/yard-account";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <BusinessRecords />
    </Suspense>
  );
}
