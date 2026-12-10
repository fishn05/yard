import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { ListingEditor } from "@/components/yard-business";
type Props = { params: Promise<{ id: string }> };
async function Content({ params }: Props) {
  const { id: value } = await params;
  return <ListingEditor id={value} />;
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <Content {...props} />
    </Suspense>
  );
}
