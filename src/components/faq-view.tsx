"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

const ENTRY_PATHS = [
  {
    title: "Need a venue?",
    description: "Search by date, city and guest count. Choose a space and request a quote.",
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
    id: "request",
    question: "When is my booking confirmed?",
    answer:
      "Send a request from a listing. The business replies with its final quote and terms. Review and accept that quote; Yard rechecks availability and reserves the date or quantity only if it is still available. Pending requests and unaccepted quotes hold no stock.",
  },
  {
    id: "separate",
    question: "How does Plan both work?",
    answer:
      "Confirm a venue first, then choose Find equipment for this event. Your event date and city carry into the equipment map. Each rental is requested and quoted separately; there are no forced packages.",
  },
  {
    id: "payment",
    question: "How do I pay for a booking?",
    answer:
      "Arrange payment, delivery, setup and collection directly with the business. Yard does not process rental payments, and a confirmed booking is not a payment receipt. The business’s final quote includes any delivery charges.",
  },
  {
    id: "changes",
    question: "Can I change or cancel a confirmed booking?",
    answer:
      "Open My requests. Request a change and wait for the business’s revised quote. Your existing booking stays confirmed until you accept the revision and the new availability is checked. Cancellation releases the reservation and notifies both sides. Any refund follows your agreement with the business.",
  },
  {
    id: "business",
    question: "How do I list my business?",
    answer:
      "Use your Yard account to set up a business profile. Add your public contacts and create a venue or equipment listing. Policies, delivery notes and care instructions are optional. After publishing, manage requests, quotes and inventory in your business workspace.",
  },
  {
    id: "dates",
    question: "Can I arrange a multi-day event?",
    answer:
      "Yard currently tracks one event date per request. For a multi-day event, ask the business about availability and agree each day separately. Every reserved date needs its own confirmed request.",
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
        <p>Find a space, rent equipment, or plan both, with separate bookings.</p>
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
