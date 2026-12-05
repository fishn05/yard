import { HomeDiscovery } from "@/components/home-discovery";
import { FIXTURE_EQUIPMENT, FIXTURE_VENUES } from "@/lib/fixtures";

export default function Home() {
  return <HomeDiscovery venues={FIXTURE_VENUES} equipment={FIXTURE_EQUIPMENT} />;
}
