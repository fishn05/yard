"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

const ENTRY_PATHS = [
  {
    title: "Need a venue?",
    description:
      "Search by date, city and guest count. Pick a space and confirm your booking.",
    action: "Find a venue",
    href: "/venues",
  },
  {
    title: "Already have a space?",
    description:
      "Browse chairs, tents, sound and lighting. Choose your date, delivery city and quantity.",
    action: "Rent equipment",
    href: "/equipment",
  },
  {
    title: "Need both?",
    description:
      "Book a venue first. Your date and city carry into equipment search and stay editable.",
    action: "Plan both",
    href: "/venues?flow=both",
  },
] as const;

const FAQ_ITEMS = [
  {
    id: "booking-separately",
    question: "How does booking separately work vs. Plan both?",
    answer:
      "Yard never forces venue and equipment bundles. You can book a venue alone, rent equipment alone, or choose Plan both to book a venue first and carry your event date and city directly into equipment search. Each reservation stays its own separate booking.",
  },
  {
    id: "delivery-cities",
    question: "Which Metro Cebu cities are covered, and how do delivery fees work?",
    answer:
      "Yard covers Cebu City, Mandaue, Lapu-Lapu, and Talisay. Equipment listings show which cities each supplier delivers to along with any per-city delivery fee before you submit.",
  },
  {
    id: "multi-day",
    question: "Can I book a venue or equipment for multiple days?",
    answer:
      "Yes. Choose both a start date and an optional end date on any venue or equipment booking form. Your subtotal automatically multiplies the daily rate by the number of rental days.",
  },
  {
    id: "modify-cancel",
    question: "Can I modify or cancel a confirmed booking?",
    answer:
      "Yes. Open My bookings or your booking confirmation page to reschedule dates, update guest counts or quantities, or cancel a confirmed booking in line with the listing's cancellation policy.",
  },
  {
    id: "pricing-cart",
    question: "How is pricing calculated, and what is the setup cart?",
    answer:
      "All prices are shown in Philippine pesos (₱) per day with a transparent 10% Yard service fee. When renting multiple equipment items, use Add to setup cart to adjust quantities and check out in one request.",
  },
] as const;

export function FaqView() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>FAQ</span>
      </nav>

      <header className="page-heading">
        <h1>How Yard works &amp; FAQ</h1>
        <p>Find a space, rent equipment, or plan both — with separate bookings.</p>
      </header>

      <section className="how-entry-grid" aria-label="Entry paths">
        {ENTRY_PATHS.map((entry) => (
          <article key={entry.title} className="how-entry-card">
            <div className="how-entry-copy">
              <h2>{entry.title}</h2>
              <p>{entry.description}</p>
            </div>
            <Link href={entry.href} className="primary-button-pill">
              {entry.action}
            </Link>
          </article>
        ))}
      </section>

      <section className="detail-section" aria-labelledby="faq-accordion-title">
        <h2 id="faq-accordion-title">Frequently asked questions</h2>
        <div className="faq-list">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const triggerId = `faq-trigger-${item.id}`;
            return (
              <article key={item.id} className="faq-item" data-open={isOpen}>
                <button
                  id={triggerId}
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
                >
                  <span>{item.question}</span>
                  <ChevronDown size={18} className="faq-chevron" aria-hidden="true" />
                </button>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className="faq-panel"
                  hidden={!isOpen}
                >
                  <p>{item.answer}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
