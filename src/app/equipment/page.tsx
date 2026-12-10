import { Suspense } from "react";
import { redirect } from "next/navigation";
type Props = { searchParams: Promise<Record<string, string | Array<string> | undefined>> };
async function Content({ searchParams }: Props) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === "string") {
      q.set(key, value);
    }
  }
  q.set("mode", "equipment");
  return redirect("/map?" + q);
}
export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <main id="main-content" className="container yard-page">
          Opening map…
        </main>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
