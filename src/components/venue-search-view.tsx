"use client";

import Link from "next/link";
import { Building2, CalendarDays, MapPin, RotateCcw, Users } from "lucide-react";
import { useState } from "react";
import { DEMO_DATES } from "@/lib/fixtures";
import {
  buildContextQuery,
  formatEventDate,
  formatPesos,
  isMetroCebuCity,
  isVenueCategory,
  METRO_CEBU_CITIES,
  VENUE_CATEGORIES,
} from "@/lib/format";
import type { AsyncViewState, MetroCebuCity, VenueCategory, VenueSummary } from "@/lib/types";

export interface VenueFilterValues {
  city: MetroCebuCity | "";
  date: string;
  guests: string;
  category: VenueCategory | "";
}

export interface VenueSearchViewProps {
  venues: ReadonlyArray<VenueSummary>;
  initialCity?: string | null;
  initialDate?: string | null;
  initialGuests?: string | null;
  initialCategory?: string | null;
  flow?: string | null;
  viewState?: AsyncViewState<ReadonlyArray<VenueSummary>>;
  onFiltersChange?: (filters: VenueFilterValues) => void;
}

export function VenueSearchView({
  venues,
  initialCity,
  initialDate,
  initialGuests,
  initialCategory,
  flow,
  viewState,
  onFiltersChange,
}: VenueSearchViewProps) {
  const [city, setCity] = useState<MetroCebuCity | "">(
    isMetroCebuCity(initialCity) ? initialCity : "",
  );
  const [date, setDate] = useState(initialDate ?? "2026-12-18");
  const [guests, setGuests] = useState(initialGuests ?? "");
  const [category, setCategory] = useState<VenueCategory | "">(
    isVenueCategory(initialCategory) ? initialCategory : "",
  );

  const isPlanBoth = flow === "both";

  const emitChange = (next: VenueFilterValues) => {
    onFiltersChange?.(next);
  };

  const handleClearFilters = () => {
    const cleared: VenueFilterValues = { city: "", date: "", guests: "", category: "" };
    setCity("");
    setDate("");
    setGuests("");
    setCategory("");
    emitChange(cleared);
  };

  const parsedGuests = Number.parseInt(guests, 10);
  const minGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : 0;

  const matchingCriteria = venues.filter((venue) => {
    if (city && venue.city !== city) {
      return false;
    }
    if (category && venue.category !== category) {
      return false;
    }
    if (minGuests > 0 && venue.capacity < minGuests) {
      return false;
    }
    return true;
  });

  const availableVenues = date
    ? matchingCriteria.filter((venue) => !venue.bookedDates.includes(date))
    : matchingCriteria;
  const unavailableCount = date ? matchingCriteria.length - availableVenues.length : 0;

  const resolvedState: AsyncViewState<ReadonlyArray<VenueSummary>> =
    viewState ??
    (availableVenues.length === 0 ? { kind: "empty" } : { kind: "ready", data: availableVenues });

  const detailQuery = buildContextQuery({
    date: date || null,
    city: city || null,
    flow: isPlanBoth ? "both" : null,
    guests: minGuests || null,
  });

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Venues</span>
      </nav>

      <header className="page-heading">
        <h1>Find a space for your next event</h1>
        <p>Spaces around Metro Cebu, ready for your guest list.</p>
      </header>

      <form
        className="filter-bar-pill"
        onSubmit={(e) => {
          e.preventDefault();
          emitChange({ city, date, guests, category });
        }}
        aria-label="Filter venues"
      >
        <label className="filter-segment">
          <span className="filter-segment-label">
            <MapPin size={14} aria-hidden="true" /> City
          </span>
          <select
            aria-label="City"
            value={city}
            onChange={(e) => {
              const nextCity = isMetroCebuCity(e.target.value) ? e.target.value : "";
              setCity(nextCity);
              emitChange({ city: nextCity, date, guests, category });
            }}
          >
            <option value="">All Metro Cebu</option>
            {METRO_CEBU_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <span className="search-divider" aria-hidden="true" />

        <label className="filter-segment">
          <span className="filter-segment-label">
            <CalendarDays size={14} aria-hidden="true" /> Event date
          </span>
          <input
            type="date"
            aria-label="Event date"
            value={date}
            onChange={(e) => {
              const nextDate = e.target.value;
              setDate(nextDate);
              emitChange({ city, date: nextDate, guests, category });
            }}
          />
        </label>

        <span className="search-divider" aria-hidden="true" />

        <label className="filter-segment">
          <span className="filter-segment-label">
            <Users size={14} aria-hidden="true" /> Minimum guests
          </span>
          <input
            type="number"
            min={1}
            placeholder="Any guest count"
            aria-label="Minimum guests"
            value={guests}
            onChange={(e) => {
              const nextGuests = e.target.value;
              setGuests(nextGuests);
              emitChange({ city, date, guests: nextGuests, category });
            }}
          />
        </label>

        <div className="filter-actions">
          {(city || date || guests || category) && (
            <button
              type="button"
              className="ghost-pill-button"
              onClick={handleClearFilters}
              aria-label="Clear filters"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
          <button type="submit" className="primary-button-pill">
            Update search
          </button>
        </div>
      </form>

      <div className="category-pills-row" role="group" aria-label="Venue categories">
        <button
          type="button"
          className="category-pill"
          data-active={category === ""}
          onClick={() => {
            setCategory("");
            emitChange({ city, date, guests, category: "" });
          }}
        >
          All venues
        </button>
        {VENUE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className="category-pill"
            data-active={category === cat.id}
            onClick={() => {
              setCategory(cat.id);
              emitChange({ city, date, guests, category: cat.id });
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {resolvedState.kind === "loading" ? (
        <section className="state-panel" aria-busy="true" aria-live="polite">
          <p className="state-title">Checking venue availability…</p>
          <p className="state-body">Fetching spaces across Metro Cebu.</p>
        </section>
      ) : resolvedState.kind === "error" ? (
        <section className="state-panel state-panel-error" role="alert">
          <p className="state-title">Unable to load venues right now</p>
          <p className="state-body">{resolvedState.message}</p>
          <button type="button" className="secondary-button-pill" onClick={handleClearFilters}>
            Reset filters
          </button>
        </section>
      ) : resolvedState.kind === "empty" ? (
        <section className="state-panel" aria-live="polite">
          <span className="empty-icon">
            <Building2 size={24} aria-hidden="true" />
          </span>
          <h2>No venues available for these filters</h2>
          <p>
            {date
              ? `No matching spaces are open on ${formatEventDate(date)}. Try another date or clear your filters.`
              : "Try broadening your city, category, or guest count filters."}
          </p>
          <div className="state-actions">
            <button type="button" className="primary-button-pill" onClick={handleClearFilters}>
              Clear filters
            </button>
            <button
              type="button"
              className="secondary-button-pill"
              onClick={() => {
                setDate("2026-12-18");
                emitChange({ city, date: "2026-12-18", guests, category });
              }}
            >
              Try Dec 18, 2026
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="results-summary-bar">
            <h2>
              {resolvedState.data.length}{" "}
              {resolvedState.data.length === 1 ? "venue available" : "venues available"}
            </h2>
            {unavailableCount > 0 && date ? (
              <p className="results-muted">
                {unavailableCount} {unavailableCount === 1 ? "venue" : "venues"} unavailable for{" "}
                {formatEventDate(date)}
              </p>
            ) : null}
          </div>

          <div className="card-grid-3">
            {resolvedState.data.map((venue) => (
              <Link
                key={venue.id}
                href={`/venues/${venue.slug}${detailQuery}`}
                className="listing-card"
              >
                <div className="listing-card-photo">
                  <img src={venue.imageUrl} alt={venue.name} />
                </div>
                <div className="listing-card-meta">
                  <h3>{venue.name}</h3>
                  <p className="listing-card-sub">
                    {venue.city} · Up to {venue.capacity} guests
                  </p>
                  <p className="listing-card-price">
                    {formatPesos(venue.pricePerDayCentavos)} / day
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      <aside className="context-callout" aria-label="Plan both information">
        <div className="context-callout-copy">
          <h3>
            {isPlanBoth ? "Planning both venue and equipment" : "Need equipment too?"}
          </h3>
          <p>
            Choose a venue first, then browse equipment with the same date and city. Each booking
            stays separate.
          </p>
        </div>
        {!isPlanBoth ? (
          <Link
            href={`/venues${buildContextQuery({
              date: date || null,
              city: city || null,
              guests: minGuests || null,
              flow: "both",
            })}`}
            className="secondary-button-pill"
          >
            Plan both
          </Link>
        ) : (
          <span className="status-pill status-pill-confirmed">Flow: Venue → Equipment</span>
        )}
      </aside>

      <div className="demo-chips-row" role="group" aria-label="Quick demo dates">
        <span className="demo-chips-label">Try a demo date:</span>
        {DEMO_DATES.map((demo) => (
          <button
            key={demo.date}
            type="button"
            className="demo-chip"
            data-active={date === demo.date}
            onClick={() => {
              setDate(demo.date);
              emitChange({ city, date: demo.date, guests, category });
            }}
          >
            {demo.label}
          </button>
        ))}
      </div>
    </main>
  );
}
