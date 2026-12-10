import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { NewRequest } from "@/components/yard-requests";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <NewRequest />
    </Suspense>
  );
}
