import { Suspense } from "react";
import { redirect } from "next/navigation";
type Props = { params: Promise<{ ref: string }> };
async function Content({ params }: Props) {
  const { ref } = await params;
  return redirect("/requests/" + encodeURIComponent(ref));
}
export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="container yard-page">
          Opening request…
        </main>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
