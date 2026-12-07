import type { Metadata } from "next";
import { HostOnboardingView } from "@/components/host-onboarding-view";

export const metadata: Metadata = {
  title: "List your space or equipment — Yard",
  description:
    "Partner with Yard in Metro Cebu to list event venues or rental equipment with transparent pricing and direct organizer inquiries.",
};

export default function HostPage() {
  return <HostOnboardingView />;
}
