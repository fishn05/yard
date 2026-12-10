import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { Account } from "@/components/yard-account";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <Account />
    </Suspense>
  );
}
