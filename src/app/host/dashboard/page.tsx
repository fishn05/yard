import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { RequestsList } from "@/components/yard-requests";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <RequestsList business />
    </Suspense>
  );
}
