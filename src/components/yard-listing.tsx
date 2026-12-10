"use client";

import Link from "next/link";
import { ArrowLeft, MapPin } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useYard, SaveButton } from "./yard-provider";
import { AvailabilityCalendar } from "./availability-calendar";
import { PageSkeleton } from "./loading-skeleton";
import { ErrorMessage, Page } from "./yard-ui";
import { EventDateFields } from "./event-date-fields";
import { getEventDates } from "@/lib/event-range";
import { formatDateRange, formatPesos } from "@/lib/format";
import { getManilaCurrentDate } from "@/lib/validation";

function splitLines(text: string): ReadonlyArray<string> {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function getBusinessInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export function YardListing({ slug, kind }: { slug: string; kind: "venue" | "equipment" }) {
  const { data } = useYard();
  const sp = useSearchParams();
  const router = useRouter();
  const [date, setDate] = useState(sp.get("date") || "");
  const [endDate, setEndDate] = useState(sp.get("endDate") || "");
  const [quantity, setQuantity] = useState(Number(sp.get("qty")) || 0);
  const [guests, setGuests] = useState(Number(sp.get("guests")) || 50);
  const [city, setCity] = useState(sp.get("city") || "Cebu City");
  const [error, setError] = useState("");

  if (!data) {
    return <PageSkeleton variant="listing" />;
  }

  const listing = data.listings.find((l) => l.slug === slug && l.kind === kind);
  if (!listing || !listing.published || listing.paused) {
    return (
      <Page title="Listing unavailable">
        <p>This listing may have been paused by the business.</p>
        <Link className="primary-button" href="/map">
          Find alternatives
        </Link>
      </Page>
    );
  }

  const l = listing;
  const b = data.businesses.find((item) => item.id === l.businessId);
  const qty = quantity || l.minimum;
  const remaining = (d: string) =>
    Math.max(0, l.stock - (data.reserved[l.id]?.[d] || 0) - (l.blocks[d] || 0));
  const dates = getEventDates(date, endDate);
  const rangeRemaining = dates.length ? Math.min(...dates.map(remaining)) : 0;

  function review() {
    if (!dates.length || date < getManilaCurrentDate()) {
      setError("Choose valid start and end dates (up to 366 days).");
      return;
    }
    if (rangeRemaining < (kind === "venue" ? 1 : l.minimum)) {
      setError("This listing is unavailable for the full selected date range.");
      return;
    }
    if (kind === "equipment" && (qty < l.minimum || qty > rangeRemaining)) {
      setError(`Choose a quantity between ${l.minimum} and ${rangeRemaining}.`);
      return;
    }
    if (kind === "venue" && guests > l.capacity) {
      setError(`The venue accommodates up to ${l.capacity} guests.`);
      return;
    }
    const query = new URLSearchParams({
      listing: l.id,
      date,
      endDate,
      qty: String(kind === "venue" ? 1 : qty),
      guests: String(guests),
      city: kind === "venue" ? l.city : city,
    });
    if (sp.get("flow")) {
      query.set("flow", sp.get("flow") || "");
    }
    const next = `/requests/new?${query}`;
    router.push(data?.user ? next : `/sign-in?next=${encodeURIComponent(next)}`);
  }

  const estimate = l.rate * (kind === "venue" ? 1 : qty) * dates.length;
  const businessParams = new URLSearchParams();
  if (date) {
    businessParams.set("date", date);
  }
  if (endDate) {
    businessParams.set("endDate", endDate);
  }
  const businessHref =
    `/businesses/${l.businessId}` + (businessParams.size ? `?${businessParams}` : "");
  const unitSuffix = kind === "venue" ? "day" : `${l.unit} / day`;
  const policyLines = l.policies ? splitLines(l.policies) : [];
  const deliveryLines = l.delivery ? splitLines(l.delivery) : [];
  const careLines = l.care ? splitLines(l.care) : [];

  return (
    <main id="main-content" className="container listing-page">
      <header className="listing-page-heading">
        <Link
          className="listing-back-link"
          href={
            "/map?" +
            new URLSearchParams({
              mode: kind === "venue" ? "venues" : "equipment",
              date,
              endDate,
              city: kind === "venue" ? l.city : city,
              guests: String(guests),
              qty: String(qty),
            })
          }
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to map</span>
        </Link>

        <div className="listing-title-row">
          <div>
            <h1>{l.name}</h1>
            <p className="listing-subtitle">
              <span>{l.city}</span>
              <span aria-hidden="true">·</span>
              <span>
                {kind === "venue"
                  ? `Up to ${l.capacity} guests`
                  : `Minimum ${l.minimum} ${l.unit}${l.minimum === 1 ? "" : "s"}`}
              </span>
              <span className="listing-mobile-rate" aria-hidden="true">
                ·
              </span>
              <strong className="listing-mobile-rate">
                {formatPesos(l.rate)} / {unitSuffix}
              </strong>
            </p>
          </div>
          <SaveButton id={l.id} />
        </div>
      </header>

      <div className="listing-hero-frame">
        <img className="listing-detail-cover" src={l.imageUrl} alt={l.name} />
      </div>

      <div className="listing-detail-layout">
        <div className="listing-main-column">
          {b ? (
            <div className="listing-host-bar">
              <div className="listing-host-identity">
                <span className="listing-host-avatar" aria-hidden="true">
                  {getBusinessInitials(b.name)}
                </span>
                <div>
                  <p className="listing-host-name">Hosted by {b.name}</p>
                  <p className="listing-host-meta">
                    {kind === "venue" ? "Event venue" : "Rental business"} · {b.city}
                  </p>
                </div>
              </div>
              <Link className="secondary-button listing-host-link" href={businessHref}>
                View business
              </Link>
            </div>
          ) : null}

          <section className="listing-section" aria-labelledby="listing-about-title">
            <h2 id="listing-about-title">
              {kind === "venue" ? "About this venue" : "About this rental"}
            </h2>
            <p>{l.description}</p>
            <p className="listing-address">
              <MapPin size={15} aria-hidden="true" />
              <span>{l.address || `Dispatches from ${l.city}`}</span>
            </p>
          </section>

          <section
            className="listing-section listing-availability"
            aria-labelledby="listing-availability-title"
          >
            <div className="listing-availability-intro">
              <div>
                <h2 id="listing-availability-title">Available dates</h2>
                <p>
                  Choose a start date, then an end date. Every day in your range must be available.
                </p>
              </div>
              {date ? (
                <p className="listing-availability-selection" role="status">
                  <strong>{formatDateRange(date, endDate)}</strong>
                  {dates.length ? (
                    <span>
                      {dates.length} {dates.length === 1 ? "day" : "days"}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
            <AvailabilityCalendar
              key={date.slice(0, 7)}
              selected={date}
              selectedEnd={endDate}
              onSelect={(day) => {
                if (!date || endDate || day < date) {
                  setDate(day);
                  setEndDate("");
                } else {
                  setEndDate(day);
                }
                setError("");
              }}
              remaining={remaining}
              equipment={kind === "equipment"}
            />
          </section>

          {policyLines.length > 0 ? (
            <section className="listing-section">
              <h2>{kind === "venue" ? "House rules & policies" : "Rental policies"}</h2>
              <ul className="listing-info-list">
                {policyLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {deliveryLines.length > 0 ? (
            <section className="listing-section">
              <h2>Delivery &amp; pickup</h2>
              <ul className="listing-info-list">
                {deliveryLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {careLines.length > 0 ? (
            <section className="listing-section">
              <h2>Care instructions</h2>
              <ul className="listing-info-list">
                {careLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="listing-request" aria-label="Booking request">
          <section className="listing-request-card" aria-label="Request details">
            <div className="listing-rate-header">
              <p className="listing-rate">
                <strong>{formatPesos(l.rate)}</strong>
                <span>/ {unitSuffix}</span>
              </p>
              <p className="listing-caption">Listed rate · final quote from the business</p>
            </div>

            <form
              className="listing-request-form"
              id="listing-request-form"
              onSubmit={(event) => {
                event.preventDefault();
                review();
              }}
            >
              <EventDateFields
                date={date}
                endDate={endDate}
                onDateChange={(value) => {
                  setDate(value);
                  setError("");
                }}
                onEndDateChange={(value) => {
                  setEndDate(value);
                  setError("");
                }}
                required
              />

              {kind === "venue" ? (
                <label className="form-field">
                  <span>Guests</span>
                  <input
                    type="number"
                    min={1}
                    max={l.capacity}
                    value={guests}
                    onChange={(event) => setGuests(Number(event.target.value))}
                    required
                  />
                </label>
              ) : (
                <div className="listing-rental-fields">
                  <label className="form-field">
                    <span>Quantity</span>
                    <input
                      type="number"
                      min={l.minimum}
                      value={qty}
                      onChange={(event) => setQuantity(Number(event.target.value))}
                      required
                    />
                  </label>
                  <label className="form-field">
                    <span>Event location</span>
                    <select value={city} onChange={(event) => setCity(event.target.value)}>
                      {l.coverage.map((location) => (
                        <option key={location}>{location}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="listing-estimate-box" aria-live="polite">
                {dates.length ? (
                  <div className="listing-estimate">
                    <p className="listing-caption">
                      {formatPesos(l.rate)} × {dates.length} {dates.length === 1 ? "day" : "days"}
                      {kind === "equipment" ? ` × ${qty} ${l.unit}${qty === 1 ? "" : "s"}` : ""}
                    </p>
                    <div>
                      <span>Estimated rental</span>
                      <strong>{formatPesos(estimate)}</strong>
                    </div>
                    <p className="listing-caption">Start and end dates included.</p>
                  </div>
                ) : (
                  <p className="listing-estimate-prompt">
                    Choose event dates to see your estimated total.
                  </p>
                )}
              </div>

              <ErrorMessage message={error} />

              <button type="submit" className="primary-button">
                {data.user ? "Review request" : "Sign in to request"}
              </button>

              <p className="listing-caption listing-reserve-note">
                Availability is reserved only after you accept the business’s quote.
              </p>
            </form>
          </section>

          <p className="listing-payment-note">
            Payment, {kind === "venue" ? "setup" : "delivery"} and collection are arranged directly
            with the business. Yard collects no rental payment.
          </p>
        </aside>
      </div>
    </main>
  );
}
