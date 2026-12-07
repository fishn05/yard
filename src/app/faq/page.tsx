import type { Metadata } from "next";
import { FaqView } from "@/components/faq-view";

export const metadata: Metadata = {
  title: "FAQ & How Yard works — Yard",
  description:
    "Learn how Yard works in Metro Cebu, including booking venues and equipment separately, Plan both, multi-day rentals, delivery fees, and cancellations.",
};

export default function FaqPage() {
  return <FaqView />;
}
