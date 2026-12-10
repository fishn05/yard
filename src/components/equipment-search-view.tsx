"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Armchair,
  ArrowUpDown,
  CalendarDays,
  Heart,
  Layers,
  Map as MapIcon,
  MapPin,
  Package,
  RotateCcw,
  Search,
  Star,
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
import { OsmMap } from "@/components/ui/osm-map";
import type { OsmMapMarker } from "@/components/ui/osm-map";
import { DEMO_DATES, getEquipmentRemainingForDate } from "@/lib/fixtures";
import {
  buildContextQuery,
  EQUIPMENT_CATEGORIES,
  formatEventDate,
  formatPesos,
  getCityCoordinates,
  getEquipmentCategoryLabel,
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

export type EquipmentSortOption = "featured" | "price-asc" | "price-desc" | "stock-desc";

export interface EquipmentFilterValues {
  city: MetroCebuCity | "";
  date: string;
  category: EquipmentCategory | "";
  qty: string;
  query?: string;
  sort?: EquipmentSortOption;
  savedOnly?: boolean;
}

export interface EquipmentSearchViewProps {
  equipment: ReadonlyArray<EquipmentDetail>;
  initialCity?: string | null;
  initialDate?: string | null;
  initialCategory?: string | null;
  initialQty?: string | null;
  initialQuery?: string | null;
  initialSort?: string | null;
  flow?: string | null;
  venueName?: string | null;
  viewState?: AsyncViewState<ReadonlyArray<EquipmentDetail>>;
  onFiltersChange?: (filters: EquipmentFilterValues) => void;
}

const EQUIPMENT_SORT_OPTIONS: ReadonlyArray<{ value: EquipmentSortOption; label: string }> = [
  { value: "featured", label: "Recommended" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "stock-desc", label: "Stock: Most available" },
];

function isEquipmentSortOption(value: string | null | undefined): value is EquipmentSortOption {
  return EQUIPMENT_SORT_OPTIONS.some((opt) => opt.value === value);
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

function buildEquipmentSearchString(
  filters: Required<EquipmentFilterValues>,
  extra: { flow: string | null | undefined; venueName: string | null | undefined; stateParam: string | null },
): string {
  const sp = new URLSearchParams();
  if (filters.city) {
    sp.set("city", filters.city);
  }
  if (filters.date) {
    sp.set("date", filters.date);
  }
  if (filters.category) {
    sp.set("category", filters.category);
  }
  if (filters.qty && filters.qty !== "1") {
    sp.set("qty", filters.qty);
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
  if (extra.flow === "both") {
    sp.set("flow", "both");
  }
  if (extra.venueName) {
    sp.set("venueName", extra.venueName);
  }
  if (extra.stateParam) {
    sp.set("state", extra.stateParam);
  }
  return sp.toString();
}

export function EquipmentSearchView({
  equipment,
  initialCity,
  initialDate,
  initialCategory,
  initialQty,
  initialQuery,
  initialSort,
  flow,
  venueName,
  viewState,
  onFiltersChange,
}: EquipmentSearchViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawCity = initialCity ?? searchParams.get("city");
  const rawDate = initialDate ?? searchParams.get("date");
  const rawCategory = initialCategory ?? searchParams.get("category");
  const rawQty = initialQty ?? searchParams.get("qty");
  const rawQuery = initialQuery ?? searchParams.get("q");
  const rawSort = initialSort ?? searchParams.get("sort");
  const rawSaved = searchParams.get("saved") === "1";

  const [city, setCity] = useState<MetroCebuCity | "">(
    isMetroCebuCity(rawCity) ? rawCity : "",
  );
  const [date, setDate] = useState(rawDate ?? "");
  const [category, setCategory] = useState<EquipmentCategory | "">(
    isEquipmentCategory(rawCategory) ? rawCategory : "",
  );
  const [qty, setQty] = useState(rawQty ?? "1");
  const [query, setQuery] = useState(rawQuery ?? "");
  const [sort, setSort] = useState<EquipmentSortOption>(
    isEquipmentSortOption(rawSort) ? rawSort : "featured",
  );
  const [savedOnly, setSavedOnly] = useState(rawSaved);
  const [showMap, setShowMap] = useState(false);
  const [selectedMapItemId, setSelectedMapItemId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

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
  const hasVenueHandoff = flow === "both" || Boolean(venueName);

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
    setCategory(isEquipmentCategory(spCategory) ? spCategory : "");
    setQty(searchParams.get("qty") ?? "1");
    setQuery(searchParams.get("q") ?? "");
    setSort(isEquipmentSortOption(spSort) ? spSort : "featured");
    setSavedOnly(searchParams.get("saved") === "1");
  }, [searchParams]);

  const applyFilters = (next: Required<EquipmentFilterValues>) => {
    setCity(next.city);
    setDate(next.date);
    setCategory(next.category);
    setQty(next.qty);
    setQuery(next.query);
    setSort(next.sort);
    setSavedOnly(next.savedOnly);

    const nextQuery = buildEquipmentSearchString(next, {
      flow,
      venueName,
      stateParam: searchParams.get("state"),
    });
    lastSearchParamsRef.current = nextQuery;
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
    onFiltersChange?.(next);
  };

  const currentFilters: Required<EquipmentFilterValues> = {
    city,
    date,
    category,
    qty,
    query,
    sort,
    savedOnly,
  };

  const handleClearFilters = () => {
    applyFilters({
      city: "",
      date: "",
      category: "",
      qty: "1",
      query: "",
      sort: "featured",
      savedOnly: false,
    });
  };

  const parsedQty = Number.parseInt(qty, 10);
  const neededQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
  const trimmedQuery = query.trim().toLowerCase();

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
      if (savedOnly && !favoriteIds.includes(item.id)) {
        return false;
      }
      if (trimmedQuery) {
        const haystackParts = [
          item.name,
          item.description,
          item.city,
          item.unitLabel,
          ...item.serviceCities,
        ];
        if (!haystackParts.some((part) => part.toLowerCase().includes(trimmedQuery))) {
          return false;
        }
      }
      return true;
    });

  const sortedItems = [...filteredItems].sort((a, b) => {
    switch (sort) {
      case "price-asc":
        return a.item.pricePerUnitCentavos - b.item.pricePerUnitCentavos;
      case "price-desc":
        return b.item.pricePerUnitCentavos - a.item.pricePerUnitCentavos;
      case "stock-desc":
        return b.remaining - a.remaining;
      case "featured":
      default:
        return 0;
    }
  });

  const resolvedState: AsyncViewState<ReadonlyArray<EquipmentDetail>> =
    viewState ??
    (sortedItems.length === 0
      ? { kind: "empty" }
      : {
          kind: "ready",
          data: sortedItems.map(({ item, remaining }) => ({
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

  const hasActiveFilters = Boolean(
    city ||
      date ||
      category ||
      (qty !== "" && qty !== "1") ||
      query.trim() ||
      sort !== "featured" ||
      savedOnly,
  );

  const activeChips: Array<{
    key: string;
    label: string;
    patch: Partial<Required<EquipmentFilterValues>>;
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
  if (category) {
    activeChips.push({
      key: "category",
      label: `Category: ${getEquipmentCategoryLabel(category)}`,
      patch: { category: "" },
    });
  }
  if (qty !== "" && qty !== "1") {
    activeChips.push({ key: "qty", label: `Qty: ${qty}+`, patch: { qty: "1" } });
  }
  if (query.trim()) {
    activeChips.push({
      key: "query",
      label: `Search: "${query.trim()}"`,
      patch: { query: "" },
    });
  }
  if (sort !== "featured") {
    const sortLabel = EQUIPMENT_SORT_OPTIONS.find((s) => s.value === sort)?.label ?? sort;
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
          applyFilters(currentFilters);
        }}
        aria-label="Filter equipment"
      >
        <div className="filter-segment">
          <span className="filter-segment-label">
            <MapPin size={14} aria-hidden="true" /> Delivery city
          </span>
          <CustomSelect
            ariaLabel="Delivery city"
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

        <div className="filter-segment">
          <span className="filter-segment-label">
            <Layers size={14} aria-hidden="true" /> Category
          </span>
          <CustomSelect
            ariaLabel="Category"
            variant="segment"
            value={category}
            onChange={(val) => {
              const nextCategory = isEquipmentCategory(val) ? val : "";
              applyFilters({ ...currentFilters, category: nextCategory });
            }}
            options={[
              { value: "", label: "All equipment" },
              ...EQUIPMENT_CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label })),
            ]}
          />
        </div>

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
              applyFilters({ ...currentFilters, qty: e.target.value });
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
            aria-label="Search equipment by keyword"
            placeholder="Search chairs, tents, sound, or delivery city…"
            value={query}
            onChange={(e) => {
              applyFilters({ ...currentFilters, query: e.target.value });
            }}
          />
        </label>

        <div className="sort-select">
          <ArrowUpDown size={15} aria-hidden="true" />
          <span className="sr-only">Sort equipment</span>
          <CustomSelect
            ariaLabel="Sort equipment"
            variant="toolbar"
            value={sort}
            onChange={(val) => {
              const nextSort = isEquipmentSortOption(val) ? val : "featured";
              applyFilters({ ...currentFilters, sort: nextSort });
            }}
            options={EQUIPMENT_SORT_OPTIONS}
          />
        </div>

        <button
          type="button"
          className="secondary-button-pill"
          aria-pressed={showMap}
          onClick={() => setShowMap((prev) => !prev)}
        >
          <MapIcon size={15} aria-hidden="true" />
          <span>{showMap ? "Hide map" : "Show delivery map"}</span>
        </button>
      </div>

      <div className="category-pills-row" role="group" aria-label="Equipment categories">
        <button
          type="button"
          className="category-pill"
          data-active={category === ""}
          onClick={() => applyFilters({ ...currentFilters, category: "" })}
        >
          All equipment
        </button>
        {EQUIPMENT_CATEGORIES.map((cat) => (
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
        <div className="skeleton-grid" aria-busy="true" aria-live="polite" aria-label="Loading equipment">
          {Array.from({ length: 4 }, (_, idx) => (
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
              onClick={() => applyFilters({ ...currentFilters, date: "2026-12-18" })}
            >
              Try Dec 18, 2026
            </button>
          </div>
        </section>
      ) : (
        <div className="venues-split-layout" data-map-open={showMap}>
          <div>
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
                const favorited = favoriteIds.includes(item.id);

                return (
                  <Link
                    key={item.id}
                    href={`/equipment/${item.slug}${detailQuery}`}
                    className="listing-card"
                    onMouseEnter={() => setHoveredItemId(item.id)}
                    onMouseLeave={() => setHoveredItemId(null)}
                  >
                    <div className="listing-card-photo">
                      <img src={item.imageUrl} alt={item.name} />
                      <button
                        type="button"
                        className="favorite-btn"
                        data-active={favorited}
                        aria-pressed={favorited}
                        aria-label={favorited ? `Remove ${item.name} from saved` : `Save ${item.name}`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleFavorite(item.id);
                        }}
                      >
                        <Heart size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="listing-card-meta">
                      <div className="listing-card-title-row">
                        <h3>{item.name}</h3>
                        <span className="rating-badge" aria-label={`Rated ${item.rating} out of 5`}>
                          <Star size={12} aria-hidden="true" />
                          <span>{item.rating.toFixed(1)}</span>
                          <span>({item.reviewCount})</span>
                        </span>
                      </div>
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
          </div>

          {showMap ? (
            <aside className="venues-map-col" aria-label="Metro Cebu equipment delivery map">
              <OsmMap
                markers={resolvedState.data.map((item, idx): OsmMapMarker => {
                  const base =
                    typeof item.lat === "number" && typeof item.lng === "number"
                      ? { lat: item.lat, lng: item.lng }
                      : getCityCoordinates(item.city);
                  return {
                    id: item.id,
                    slug: item.slug,
                    title: item.name,
                    subtitle: `Delivers from ${item.city} (${item.serviceCities.join(", ")})`,
                    priceLabel: formatPesos(item.pricePerUnitCentavos),
                    imageUrl: item.imageUrl,
                    lat: base.lat + (idx % 3) * 0.002,
                    lng: base.lng + (idx % 2) * 0.002,
                    href: `/equipment/${item.slug}${detailQuery}`,
                  };
                })}
                selectedId={selectedMapItemId}
                hoveredId={hoveredItemId}
                onSelectMarker={setSelectedMapItemId}
                height={520}
                initialZoom={12}
                interactive
              />
            </aside>
          ) : null}
        </div>
      )}

      <p className="section-footnote">
        {city
          ? `All shown items deliver to ${city}. Availability changes with your selected event date.`
          : "Availability changes with your selected event date."}
      </p>

      <div className="demo-chips-row" role="group" aria-label="Quick event dates">
        <span className="demo-chips-label">Popular dates:</span>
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
