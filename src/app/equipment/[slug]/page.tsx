import { PageSkeleton } from "@/components/loading-skeleton";
import { Suspense } from "react";
import { YardListing } from "@/components/yard-listing";
type Props = { params: Promise<{ slug: string }> };
async function Content({ params }: Props) {
  const { slug } = await params;
  return <YardListing slug={slug} kind="equipment" />;
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<PageSkeleton variant="listing" />}>
      <Content {...props} />
    </Suspense>
  );
}
