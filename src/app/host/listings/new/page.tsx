import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { ListingEditor } from "@/components/yard-business";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <ListingEditor />
    </Suspense>
  );
}
