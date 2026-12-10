import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { SavedItems } from "@/components/yard-account";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="page" />}>
      <SavedItems />
    </Suspense>
  );
}
