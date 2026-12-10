import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { RequestDetail } from "@/components/yard-requests";
type Props = { params: Promise<{ ref: string }> };
async function Content({ params }: Props) {
  const { ref: value } = await params;
  return <RequestDetail id={value} business />;
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <Content {...props} />
    </Suspense>
  );
}
