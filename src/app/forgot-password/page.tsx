import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { YardAuth } from "@/components/yard-auth";
export default function AuthPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="auth" />}>
      <YardAuth mode="recover" />
    </Suspense>
  );
}
