"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  Heart,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
  Star,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  FAVORITES_STORAGE_KEY,
  STORAGE_SYNC_EVENT,
  toggleFavorite,
} from "@/lib/booking-draft";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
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
import type {
  AsyncViewState,
  MetroCebuCity,
  VenueCategory,
  VenueDetail,
  VenueSummary,
} from "@/lib/types";

export type VenueSortOption = "featured" | "price-asc" | "price-desc" | "capacity-desc";

export interface VenueFilterValues {
  city: MetroCebuCity | "";
  date: string;
  guests: string;
  category: VenueCategory | "";
  query?: string;
  sort?: VenueSortOption;
  savedOnly?: boolean;
}

export interface VenueSearchViewProps {
  venues: ReadonlyArray<VenueSummary | VenueDetail>;
  initialCity?: string | null;
  initialDate?: string | null;
  initialGuests?: string | null;
  initialCategory?: string | null;
  initialQuery?: string | null;
  initialSort?: string | null;
  flow?: string | null;
  viewState?: AsyncViewState<ReadonlyArray<VenueSummary>>;
  onFiltersChange?: (filters: VenueFilterValues) => void;
}

const VENUE_SORT_OPTIONS: ReadonlyArray<{ value: VenueSortOption; label: string }> = [
  { value: "featured", label: "Recommended" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "capacity-desc", label: "Capacity: Largest first" },
];

function isVenueSortOption(value: string | null | undefined): value is VenueSortOption {
  return VENUE_SORT_OPTIONS.some((opt) => opt.value === value);
}

const subscribeNoop = () => () => {};
const getServerToday = () => "";

const subscribeStorage = (onStoreChange: () => void): (() => void) => {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(STORAGE_SYNC_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(STORAGE_SYNC_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
};

const getFavoritesSnapshot = (): string => {
  if (typeof window === "undefined") {
    return "[]";
  }
  try {
    return window.sessionStorage.getItem(FAVORITES_STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
};

const getServerFavoritesSnapshot = (): string => "[]";

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildVenueSearchString(
  filters: Required<VenueFilterValues>,
  flow: string | null | undefined,
  stateParam: string | null,
): string {
  const sp = new URLSearchParams();
  if (filters.city) {
    sp.set("city", filters.city);
  }
  if (filters.date) {
    sp.set("date", filters.date);
  }
  if (filters.guests) {
    sp.set("guests", filters.guests);
  }
  if (filters.category) {
    sp.set("category", filters.category);
  }
  if (filters.query.trim()) {
    sp.set("q", filters.query.trim());
  }
  if (filters.sort !== "featured") {
    sp.set("sort", filters.sort);
  }
  if (filters.savedOnly) {
    sp.set("saved", "1");
  }
  if (flow === "both") {
    sp.set("flow", "both");
  }
  if (stateParam) {
    sp.set("state", stateParam);
  }
  return sp.toString();
}

export function VenueSearchView({
  venues,
  initialCity,
  initialDate,
  initialGuests,
  initialCategory,
  initialQuery,
  initialSort,
  flow,
  viewState,
  onFiltersChange,
}: VenueSearchViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawCity = initialCity ?? searchParams.get("city");
  const rawDate = initialDate ?? searchParams.get("date");
  const rawGuests = initialGuests ?? searchParams.get("guests");
  const rawCategory = initialCategory ?? searchParams.get("category");
  const rawQuery = initialQuery ?? searchParams.get("q");
  const rawSort = initialSort ?? searchParams.get("sort");
  const rawSaved = searchParams.get("saved") === "1";

  const [city, setCity] = useState<MetroCebuCity | "">(
    isMetroCebuCity(rawCity) ? rawCity : "",
  );
  const [date, setDate] = useState(rawDate ?? "");
  const [guests, setGuests] = useState(rawGuests ?? "");
  const [category, setCategory] = useState<VenueCategory | "">(
    isVenueCategory(rawCategory) ? rawCategory : "",
  );
  const [query, setQuery] = useState(rawQuery ?? "");
  const [sort, setSort] = useState<VenueSortOption>(
    isVenueSortOption(rawSort) ? rawSort : "featured",
  );
  const [savedOnly, setSavedOnly] = useState(rawSaved);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [selectedMapVenueId, setSelectedMapVenueId] = useState<string | null>(null);

  const lastSearchParamsRef = useRef(searchParams.toString());
  const today = useSyncExternalStore(subscribeNoop, getTodayIsoDate, getServerToday);
  const rawFavorites = useSyncExternalStore(
    subscribeStorage,
    getFavoritesSnapshot,
    getServerFavoritesSnapshot,
  );
  const favoriteIds = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(rawFavorites);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  }, [rawFavorites]);
  const isPlanBoth = flow === "both";

  useEffect(() => {
    const current = searchParams.toString();
    if (current === lastSearchParamsRef.current) {
      return;
    }
    lastSearchParamsRef.current = current;
    const spCity = searchParams.get("city");
    const spCategory = searchParams.get("category");
    const spSort = searchParams.get("sort");
    setCity(isMetroCebuCity(spCity) ? spCity : "");
    setDate(searchParams.get("date") ?? "");
    setGuests(searchParams.get("guests") ?? "");
    setCategory(isVenueCategory(spCategory) ? spCategory : "");
    setQuery(searchParams.get("q") ?? "");
    setSort(isVenueSortOption(spSort) ? spSort : "featured");
    setSavedOnly(searchParams.get("saved") === "1");
  }, [searchParams]);

  const applyFilters = (next: Required<VenueFilterValues>) => {
    setCity(next.city);
    setDate(next.date);
    setGuests(next.guests);
    setCategory(next.category);
    setQuery(next.query);
    setSort(next.sort);
    setSavedOnly(next.savedOnly);

    const nextQuery = buildVenueSearchString(next, flow, searchParams.get("state"));
    lastSearchParamsRef.current = nextQuery;
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
    onFiltersChange?.(next);
  };

  const currentFilters: Required<VenueFilterValues> = {
    city,
    date,
    guests,
    category,
    query,
    sort,
    savedOnly,
  };

  const handleClearFilters = () => {
    applyFilters({
      city: "",
      date: "",
      guests: "",
      category: "",
      query: "",
      sort: "featured",
      savedOnly: false,
    });
  };

  const parsedGuests = Number.parseInt(guests, 10);
  const minGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : 0;
  const trimmedQuery = query.trim().toLowerCase();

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
    if (savedOnly && !favoriteIds.includes(venue.id)) {
      return false;
    }
    if (trimmedQuery) {
      const haystackParts: Array<string> = [venue.name, venue.city];
      if ("description" in venue && typeof venue.description === "string") {
        haystackParts.push(venue.description);
      }
      if ("address" in venue && typeof venue.address === "string") {
        haystackParts.push(venue.address);
      }
      if ("amenities" in venue && Array.isArray(venue.amenities)) {
        haystackParts.push(...venue.amenities);
      }
      if (!haystackParts.some((part) => part.toLowerCase().includes(trimmedQuery))) {
        return false;
      }
    }
    return true;
  });

  const availableVenues = date
    ? matchingCriteria.filter((venue) => !venue.bookedDates.includes(date))
    : matchingCriteria;
  const unavailableCount = date ? matchingCriteria.length - availableVenues.length : 0;

  const sortedVenues = [...availableVenues].sort((a, b) => {
    switch (sort) {
      case "price-asc":
        return a.pricePerDayCentavos - b.pricePerDayCentavos;
      case "price-desc":
        return b.pricePerDayCentavos - a.pricePerDayCentavos;
      case "capacity-desc":
        return b.capacity - a.capacity;
      case "featured":
      default:
        return 0;
    }
  });

  const resolvedState: AsyncViewState<ReadonlyArray<VenueSummary>> =
    viewState ??
    (sortedVenues.length === 0 ? { kind: "empty" } : { kind: "ready", data: sortedVenues });

  const detailQuery = buildContextQuery({
    date: date || null,
    city: city || null,
    flow: isPlanBoth ? "both" : null,
    guests: minGuests || null,
  });

  const hasActiveFilters = Boolean(
    city || date || guests || category || query.trim() || sort !== "featured" || savedOnly,
  );

  const activeChips: Array<{
    key: string;
    label: string;
    patch: Partial<Required<VenueFilterValues>>;
  }> = [];
  if (city) {
    activeChips.push({ key: "city", label: `City: ${city}`, patch: { city: "" } });
  }
  if (date) {
    activeChips.push({
      key: "date",
      label: `Date: ${formatEventDate(date)}`,
      patch: { date: "" },
    });
  }
  if (guests) {
    activeChips.push({ key: "guests", label: `Guests: ${guests}+`, patch: { guests: "" } });
  }
  if (category) {
    const catLabel = VENUE_CATEGORIES.find((c) => c.id === category)?.label ?? category;
    activeChips.push({
      key: "category",
      label: `Category: ${catLabel}`,
      patch: { category: "" },
    });
  }
  if (query.trim()) {
    activeChips.push({
      key: "query",
      label: `Search: "${query.trim()}"`,
      patch: { query: "" },
    });
  }
  if (sort !== "featured") {
    const sortLabel = VENUE_SORT_OPTIONS.find((s) => s.value === sort)?.label ?? sort;
    activeChips.push({
      key: "sort",
      label: `Sort: ${sortLabel}`,
      patch: { sort: "featured" },
    });
  }
  if (savedOnly) {
    activeChips.push({
      key: "savedOnly",
      label: "Saved only",
      patch: { savedOnly: false },
    });
  }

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
          applyFilters(currentFilters);
        }}
        aria-label="Filter venues"
      >
        <div className="filter-segment">
          <span className="filter-segment-label">
            <MapPin size={14} aria-hidden="true" /> City
          </span>
          <CustomSelect
            ariaLabel="City"
            variant="segment"
            value={city}
            onChange={(val) => {
              const nextCity = isMetroCebuCity(val) ? val : "";
              applyFilters({ ...currentFilters, city: nextCity });
            }}
            options={[
              { value: "", label: "All Metro Cebu" },
              ...METRO_CEBU_CITIES.map((c) => ({ value: c, label: c })),
            ]}
          />
        </div>

        <span className="search-divider" aria-hidden="true" />

        <div className="filter-segment">
          <span className="filter-segment-label">
            <CalendarDays size={14} aria-hidden="true" /> Event date
          </span>
          <CustomDatePicker
            ariaLabel="Event date"
            variant="segment"
            value={date}
            min={today || undefined}
            onChange={(nextDate) => applyFilters({ ...currentFilters, date: nextDate })}
            placeholder="Any date"
            allowClear
          />
        </div>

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
              applyFilters({ ...currentFilters, guests: e.target.value });
            }}
          />
        </label>

        <div className="filter-actions">
          {hasActiveFilters && (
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

      <div className="search-toolbar-row">
        <label className="search-keyword-input">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search venues by keyword"
            placeholder="Search name, address, or amenities…"
            value={query}
            onChange={(e) => {
              applyFilters({ ...currentFilters, query: e.target.value });
            }}
          />
        </label>

        <div className="sort-select">
          <ArrowUpDown size={15} aria-hidden="true" />
          <span className="sr-only">Sort venues</span>
          <CustomSelect
            ariaLabel="Sort venues"
            variant="toolbar"
            value={sort}
            onChange={(val) => {
              const nextSort = isVenueSortOption(val) ? val : "featured";
              applyFilters({ ...currentFilters, sort: nextSort });
            }}
            options={VENUE_SORT_OPTIONS}
          />
        </div>

        <div className="view-toggle" role="group" aria-label="View mode">
          <button
            type="button"
            data-active={viewMode === "list"}
            aria-pressed={viewMode === "list"}
            onClick={() => setViewMode("list")}
          >
            <List size={15} aria-hidden="true" />
            <span>List</span>
          </button>
          <button
            type="button"
            data-active={viewMode === "map"}
            aria-pressed={viewMode === "map"}
            onClick={() => setViewMode("map")}
          >
            <MapIcon size={15} aria-hidden="true" />
            <span>Map</span>
          </button>
        </div>
      </div>

      <div className="category-pills-row" role="group" aria-label="Venue categories">
        <button
          type="button"
          className="category-pill"
          data-active={category === ""}
          onClick={() => applyFilters({ ...currentFilters, category: "" })}
        >
          All venues
        </button>
        {VENUE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className="category-pill"
            data-active={category === cat.id}
            onClick={() => applyFilters({ ...currentFilters, category: cat.id })}
          >
            {cat.label}
          </button>
        ))}
        <button
          type="button"
          className="category-pill"
          data-active={savedOnly}
          aria-pressed={savedOnly}
          onClick={() => applyFilters({ ...currentFilters, savedOnly: !savedOnly })}
        >
          <Heart size={14} aria-hidden="true" />
          <span>Saved only</span>
        </button>
      </div>

      {activeChips.length > 0 ? (
        <div className="active-filter-chips" role="region" aria-label="Active filters">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="filter-chip"
              onClick={() => applyFilters({ ...currentFilters, ...chip.patch })}
              aria-label={`Remove ${chip.label} filter`}
            >
              <span>{chip.label}</span>
              <X size={14} className="filter-chip-remove" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : null}

      {resolvedState.kind === "loading" ? (
        <div className="skeleton-grid" aria-busy="true" aria-live="polite" aria-label="Loading venues">
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={idx} className="skeleton-card">
              <div className="skeleton-card-media" />
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line skeleton-line-short" />
            </div>
          ))}
        </div>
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
              onClick={() => applyFilters({ ...currentFilters, date: "2026-12-18" })}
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

          {viewMode === "map" ? (
            <section className="map-panel" aria-label="Metro Cebu venues map">
              <div className="map-pins-row" role="group" aria-label="Venue location pins">
                {resolvedState.data.map((venue) => {
                  const activeVenue =
                    resolvedState.data.find((v) => v.id === selectedMapVenueId) ??
                    resolvedState.data[0];
                  const isActive = activeVenue?.id === venue.id;
                  return (
                    <button
                      key={venue.id}
                      type="button"
                      className="map-pin"
                      data-active={isActive}
                      aria-pressed={isActive}
                      onClick={() => setSelectedMapVenueId(venue.id)}
                    >
                      <MapPin size={14} aria-hidden="true" />
                      <span>
                        {venue.city} · {venue.name} ({formatPesos(venue.pricePerDayCentavos)})
                      </span>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const selectedVenue =
                  resolvedState.data.find((v) => v.id === selectedMapVenueId) ??
                  resolvedState.data[0];
                if (!selectedVenue) {
                  return null;
                }
                const addressText =
                  "address" in selectedVenue && typeof selectedVenue.address === "string"
                    ? selectedVenue.address
                    : selectedVenue.city;
                return (
                  <article className="location-preview-card" aria-label={selectedVenue.name}>
                    <img
                      src={selectedVenue.imageUrl}
                      alt={selectedVenue.name}
                      className="location-preview-thumb"
                    />
                    <div className="location-preview-copy">
                      <div className="listing-card-title-row">
                        <h3>{selectedVenue.name}</h3>
                        <span className="rating-badge">
                          <Star size={12} aria-hidden="true" />
                          <span>{selectedVenue.rating.toFixed(1)}</span>
                          <span>({selectedVenue.reviewCount})</span>
                        </span>
                      </div>
                      <p className="listing-card-sub">
                        {addressText} · Up to {selectedVenue.capacity} guests
                      </p>
                      <p className="listing-card-price">
                        {formatPesos(selectedVenue.pricePerDayCentavos)} / day
                      </p>
                      <Link
                        href={`/venues/${selectedVenue.slug}${detailQuery}`}
                        className="primary-button-pill"
                      >
                        View venue
                      </Link>
                    </div>
                  </article>
                );
              })()}
            </section>
          ) : (
            <div className="card-grid-3">
              {resolvedState.data.map((venue) => {
                const favorited = favoriteIds.includes(venue.id);
                return (
                  <Link
                    key={venue.id}
                    href={`/venues/${venue.slug}${detailQuery}`}
                    className="listing-card"
                  >
                    <div className="listing-card-photo">
                      <img src={venue.imageUrl} alt={venue.name} />
                      <button
                        type="button"
                        className="favorite-btn"
                        data-active={favorited}
                        aria-pressed={favorited}
                        aria-label={favorited ? `Remove ${venue.name} from saved` : `Save ${venue.name}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleFavorite(venue.id);
                        }}
                      >
                        <Heart size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="listing-card-meta">
                      <div className="listing-card-title-row">
                        <h3>{venue.name}</h3>
                        <span className="rating-badge" aria-label={`Rated ${venue.rating} out of 5`}>
                          <Star size={12} aria-hidden="true" />
                          <span>{venue.rating.toFixed(1)}</span>
                          <span>({venue.reviewCount})</span>
                        </span>
                      </div>
                      <p className="listing-card-sub">
                        {venue.city} · Up to {venue.capacity} guests
                      </p>
                      <p className="listing-card-price">
                        {formatPesos(venue.pricePerDayCentavos)} / day
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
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
            onClick={() => applyFilters({ ...currentFilters, date: demo.date })}
          >
            {demo.label}
          </button>
        ))}
      </div>
    </main>
  );
}
