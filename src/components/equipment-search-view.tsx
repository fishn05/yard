"use client";

import Link from "next/link";
import { Armchair, CalendarDays, Layers, MapPin, Package, RotateCcw } from "lucide-react";
import { useState } from "react";
import { DEMO_DATES, getEquipmentRemainingForDate } from "@/lib/fixtures";
import {
  buildContextQuery,
  EQUIPMENT_CATEGORIES,
  formatEventDate,
  formatPesos,
  isEquipmentCategory,
  isMetroCebuCity,
  METRO_CEBU_CITIES,
  pluralizeUnit,
} from "@/lib/format";
import type {
  AsyncViewState,
  EquipmentCategory,
  EquipmentDetail,
  MetroCebuCity,
} from "@/lib/types";

export interface EquipmentFilterValues {
  city: MetroCebuCity | "";
  date: string;
  category: EquipmentCategory | "";
  qty: string;
}

export interface EquipmentSearchViewProps {
  equipment: ReadonlyArray<EquipmentDetail>;
  initialCity?: string | null;
  initialDate?: string | null;
  initialCategory?: string | null;
  initialQty?: string | null;
  flow?: string | null;
  venueName?: string | null;
  viewState?: AsyncViewState<ReadonlyArray<EquipmentDetail>>;
  onFiltersChange?: (filters: EquipmentFilterValues) => void;
}

export function EquipmentSearchView({
  equipment,
  initialCity,
  initialDate,
  initialCategory,
  initialQty,
  flow,
  venueName,
  viewState,
  onFiltersChange,
}: EquipmentSearchViewProps) {
  const [city, setCity] = useState<MetroCebuCity | "">(
    isMetroCebuCity(initialCity) ? initialCity : "Cebu City",
  );
  const [date, setDate] = useState(initialDate ?? "2026-12-18");
  const [category, setCategory] = useState<EquipmentCategory | "">(
    isEquipmentCategory(initialCategory) ? initialCategory : "",
  );
  const [qty, setQty] = useState(initialQty ?? "1");

  const hasVenueHandoff = flow === "both" || Boolean(venueName);

  const emitChange = (next: EquipmentFilterValues) => {
    onFiltersChange?.(next);
  };

  const handleClearFilters = () => {
    const cleared: EquipmentFilterValues = { city: "", date: "", category: "", qty: "1" };
    setCity("");
    setDate("");
    setCategory("");
    setQty("1");
    emitChange(cleared);
  };

  const parsedQty = Number.parseInt(qty, 10);
  const neededQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;

  const filteredItems = equipment
    .map((item) => {
      const remaining = date ? getEquipmentRemainingForDate(item, date) : item.quantityTotal;
      return { item, remaining: remaining ?? item.quantityTotal };
    })
    .filter(({ item, remaining }) => {
      if (city && !item.serviceCities.includes(city)) {
        return false;
      }
      if (category && item.category !== category) {
        return false;
      }
      if (remaining < neededQty) {
        return false;
      }
      return true;
    });

  const resolvedState: AsyncViewState<ReadonlyArray<EquipmentDetail>> =
    viewState ??
    (filteredItems.length === 0
      ? { kind: "empty" }
      : {
          kind: "ready",
          data: filteredItems.map(({ item, remaining }) => ({
            ...item,
            remainingQuantity: date ? remaining : null,
          })),
        });

  const detailQuery = buildContextQuery({
    date: date || null,
    city: city || null,
    qty: neededQty > 1 ? neededQty : null,
    flow: flow === "both" ? "both" : null,
  });

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Equipment</span>
      </nav>

      <header className="page-heading">
        <h1>The essentials, ready to rent</h1>
        <p>Choose the category and quantity your setup needs.</p>
      </header>

      {hasVenueHandoff ? (
        <aside className="context-callout" aria-label="Venue handoff context">
          <div className="context-callout-copy">
            <h3>
              {venueName
                ? `Continuing from ${venueName}`
                : "Event context carried from venue search"}
            </h3>
            <p>
              Showing equipment that delivers to{" "}
              <strong>{city || "Metro Cebu"}</strong>
              {date ? (
                <>
                  {" "}
                  for <strong>{formatEventDate(date)}</strong>
                </>
              ) : null}
              . Every filter stays editable, and your equipment reservation is booked separately.
            </p>
          </div>
          <span className="status-pill status-pill-confirmed">Filters editable</span>
        </aside>
      ) : null}

      <form
        className="filter-bar-pill"
        onSubmit={(e) => {
          e.preventDefault();
          emitChange({ city, date, category, qty });
        }}
        aria-label="Filter equipment"
      >
        <label className="filter-segment">
          <span className="filter-segment-label">
            <MapPin size={14} aria-hidden="true" /> Delivery city
          </span>
          <select
            aria-label="Delivery city"
            value={city}
            onChange={(e) => {
              const nextCity = isMetroCebuCity(e.target.value) ? e.target.value : "";
              setCity(nextCity);
              emitChange({ city: nextCity, date, category, qty });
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
              emitChange({ city, date: nextDate, category, qty });
            }}
          />
        </label>

        <span className="search-divider" aria-hidden="true" />

        <label className="filter-segment">
          <span className="filter-segment-label">
            <Layers size={14} aria-hidden="true" /> Category
          </span>
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => {
              const nextCategory = isEquipmentCategory(e.target.value) ? e.target.value : "";
              setCategory(nextCategory);
              emitChange({ city, date, category: nextCategory, qty });
            }}
          >
            <option value="">All equipment</option>
            {EQUIPMENT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </label>

        <span className="search-divider" aria-hidden="true" />

        <label className="filter-segment filter-segment-compact">
          <span className="filter-segment-label">
            <Package size={14} aria-hidden="true" /> Quantity needed
          </span>
          <input
            type="number"
            min={1}
            aria-label="Quantity needed"
            value={qty}
            onChange={(e) => {
              const nextQty = e.target.value;
              setQty(nextQty);
              emitChange({ city, date, category, qty: nextQty });
            }}
          />
        </label>

        <div className="filter-actions">
          {(city || date || category || qty !== "1") && (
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

      <div className="category-pills-row" role="group" aria-label="Equipment categories">
        <button
          type="button"
          className="category-pill"
          data-active={category === ""}
          onClick={() => {
            setCategory("");
            emitChange({ city, date, category: "", qty });
          }}
        >
          All equipment
        </button>
        {EQUIPMENT_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className="category-pill"
            data-active={category === cat.id}
            onClick={() => {
              setCategory(cat.id);
              emitChange({ city, date, category: cat.id, qty });
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {resolvedState.kind === "loading" ? (
        <section className="state-panel" aria-busy="true" aria-live="polite">
          <p className="state-title">Checking equipment stock…</p>
          <p className="state-body">Verifying delivery coverage and remaining units.</p>
        </section>
      ) : resolvedState.kind === "error" ? (
        <section className="state-panel state-panel-error" role="alert">
          <p className="state-title">Unable to load equipment right now</p>
          <p className="state-body">{resolvedState.message}</p>
          <button type="button" className="secondary-button-pill" onClick={handleClearFilters}>
            Reset filters
          </button>
        </section>
      ) : resolvedState.kind === "empty" ? (
        <section className="state-panel" aria-live="polite">
          <span className="empty-icon">
            <Armchair size={24} aria-hidden="true" />
          </span>
          <h2>No equipment in stock for these filters</h2>
          <p>
            {date
              ? `No matching rental items have ${neededQty}+ units available on ${formatEventDate(date)}${city ? ` for delivery to ${city}` : ""}.`
              : "Try adjusting your delivery city, category, or quantity needed."}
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
                emitChange({ city, date: "2026-12-18", category, qty });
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
              {resolvedState.data.length === 1 ? "rental item available" : "rental items available"}
            </h2>
            {date ? (
              <p className="results-muted">Stock for {formatEventDate(date)}</p>
            ) : (
              <p className="results-muted">Select an event date to check remaining stock</p>
            )}
          </div>

          <div className="card-grid-4">
            {resolvedState.data.map((item) => {
              const stockCount = item.remainingQuantity ?? item.quantityTotal;
              const stockText = date
                ? `${stockCount} ${pluralizeUnit(item.unitLabel, stockCount)} available`
                : `${item.quantityTotal} ${pluralizeUnit(item.unitLabel, item.quantityTotal)} total`;

              return (
                <Link
                  key={item.id}
                  href={`/equipment/${item.slug}${detailQuery}`}
                  className="listing-card"
                >
                  <div className="listing-card-photo">
                    <img src={item.imageUrl} alt={item.name} />
                  </div>
                  <div className="listing-card-meta">
                    <h3>{item.name}</h3>
                    <p className="listing-card-sub">
                      {stockText} · Min. {item.minOrderQuantity}
                    </p>
                    <p className="listing-card-price">
                      {formatPesos(item.pricePerUnitCentavos)} / {item.unitLabel} / day
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <p className="section-footnote">
        {city
          ? `All shown items deliver to ${city}. Availability changes with your selected event date.`
          : "Availability changes with your selected event date."}
      </p>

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
              emitChange({ city, date: demo.date, category, qty });
            }}
          >
            {demo.label}
          </button>
        ))}
      </div>
    </main>
  );
}
