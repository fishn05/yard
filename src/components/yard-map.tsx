"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Search, Map as MapIcon, List, SlidersHorizontal, X } from "lucide-react";
import { OsmMap } from "./ui/osm-map";
import type { OsmMapBounds } from "./ui/osm-map";
import { useYard, SaveButton } from "./yard-provider";
import { PageSkeleton } from "./loading-skeleton";
import { listingHref } from "./yard-ui";
import { formatPesos, formatDateRange, getCityCoordinates } from "@/lib/format";
import { getEventDates } from "@/lib/event-range";

function isNode(target: EventTarget | null): target is Node {
  return target !== null && typeof target === "object" && "nodeType" in target;
}

export function YardMap() {
  const { data } = useYard();
  const sp = useSearchParams();
  const router = useRouter();
  const mode = sp.get("mode") === "equipment" ? "equipment" : "venues";
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [mobileMap, setMobileMap] = useState(false);
  const [bounds, setBounds] = useState<OsmMapBounds | null>(null);
  const [searchMove, setSearchMove] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement>(null);
  const filterTriggerRef = useRef<HTMLButtonElement>(null);

  const date = sp.get("date") || "";
  const city = sp.get("city") || "";
  const category = sp.get("category") || "";
  const endDate = sp.get("endDate") || "";
  const q = (sp.get("q") || "").toLowerCase();
  const dates = date ? getEventDates(date, endDate) : [];
  const quantity = Number(sp.get("qty")) || 1;
  const guests = Number(sp.get("guests")) || 1;

  useEffect(() => {
    if (!filtersOpen) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        filterWrapRef.current &&
        isNode(event.target) &&
        !filterWrapRef.current.contains(event.target)
      ) {
        setFiltersOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setFiltersOpen(false);
        filterTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [filtersOpen]);

  function closeFilters() {
    setFiltersOpen(false);
    filterTriggerRef.current?.focus();
  }

  function submitSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const query = new URLSearchParams(sp.toString());
    const rawQ = formData.get("q");
    if (typeof rawQ === "string" && rawQ.trim()) {
      query.set("q", rawQ.trim());
    } else {
      query.delete("q");
    }
    router.replace("/map?" + query, { scroll: false });
  }

  function submitFilters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const query = new URLSearchParams(sp.toString());
    for (const key of ["category", "maxprice", "sort"]) {
      const value = formData.get(key);
      if (typeof value === "string" && value && value !== "recommended") {
        query.set(key, value);
      } else {
        query.delete(key);
      }
    }
    if (formData.has("saved")) {
      query.set("saved", "1");
    } else {
      query.delete("saved");
    }
    closeFilters();
    router.replace("/map?" + query, { scroll: false });
  }

  if (!data) {
    return <PageSkeleton variant="map" />;
  }

  const filtered = data.listings.filter(
    (l) =>
      l.published &&
      !l.paused &&
      l.kind === (mode === "equipment" ? "equipment" : "venue") &&
      (!city || (l.kind === "equipment" ? l.coverage.some((c) => c === city) : l.city === city)) &&
      (!category || l.category === category) &&
      (!q ||
        [l.name, l.city, data.businesses.find((b) => b.id === l.businessId)?.name]
          .join(" ")
          .toLowerCase()
          .includes(q)) &&
      ((!date && !endDate) ||
        (dates.length > 0 &&
          dates.every(
            (day) =>
              l.stock - (data.reserved[l.id]?.[day] || 0) - (l.blocks[day] || 0) >=
              (l.kind === "venue" ? 1 : Math.max(quantity, l.minimum)),
          ))) &&
      (l.kind !== "venue" || l.capacity >= guests) &&
      (!sp.get("saved") || data.user?.saved.includes(l.id)) &&
      (!sp.get("maxprice") || l.rate <= Number(sp.get("maxprice")) * 100),
  );

  if (sp.get("sort") === "price") {
    filtered.sort((a, b) => a.rate - b.rate);
  }

  const coords = (l: (typeof filtered)[number]) =>
    l.lat !== null && l.lng !== null ? { lat: l.lat, lng: l.lng } : getCityCoordinates(l.city);

  const visible =
    searchMove && bounds
      ? filtered.filter((l) => {
          const p = coords(l);
          return (
            p.lat >= bounds.south &&
            p.lat <= bounds.north &&
            p.lng >= bounds.west &&
            p.lng <= bounds.east
          );
        })
      : filtered;

  const activeFilters = [
    { key: "category", label: category ? category[0].toUpperCase() + category.slice(1) : "" },
    {
      key: "maxprice",
      label: sp.get("maxprice") ? `Up to ${formatPesos(Number(sp.get("maxprice")) * 100)}` : "",
    },
    { key: "saved", label: sp.get("saved") ? "Saved only" : "" },
    { key: "sort", label: sp.get("sort") === "price" ? "Price: low to high" : "" },
  ].filter((filter) => filter.label);

  function removeFilter(key: string) {
    const query = new URLSearchParams(sp.toString());
    query.delete(key);
    router.replace("/map?" + query, { scroll: false });
  }

  const resultKind =
    mode === "venues"
      ? visible.length === 1
        ? "venue"
        : "venues"
      : visible.length === 1
        ? "rental"
        : "rentals";
  const areaLabel = city ? `in ${city}` : "in Metro Cebu";
  const resultsLabel = `${visible.length} ${resultKind} ${areaLabel}`;
  const context = sp.size ? `?${sp.toString()}` : "";
  const selectedListing = filtered.find((l) => l.id === selected || l.businessId === selected);
  const pins =
    mode === "equipment" ? [...new Map(filtered.map((l) => [l.businessId, l])).values()] : filtered;

  return (
    <main id="main-content" className="yard-map-shell">
      <div className="yard-map-layout">
        <aside className="yard-map-sidebar" data-hidden={mobileMap} aria-label="Search and results">
          <div className="yard-map-toolbar">
            <div className="yard-map-controls">
              <form
                key={sp.get("q") || ""}
                className="yard-map-search"
                onSubmit={submitSearch}
                role="search"
              >
                <div className="map-search-input">
                  <Search size={16} className="map-search-icon" aria-hidden="true" />
                  <input
                    name="q"
                    type="search"
                    aria-label="Search listings or businesses"
                    placeholder="Search by name or business"
                    defaultValue={sp.get("q") || ""}
                  />
                </div>
              </form>

              <div className="yard-map-filter-wrap" ref={filterWrapRef}>
                <button
                  ref={filterTriggerRef}
                  type="button"
                  className="yard-map-filter-toggle"
                  aria-haspopup="true"
                  aria-expanded={filtersOpen}
                  aria-controls="map-filter-popover"
                  data-active={filtersOpen || activeFilters.length > 0}
                  onClick={() => setFiltersOpen((prev) => !prev)}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  <span>Filters</span>
                  {activeFilters.length > 0 ? (
                    <span className="yard-map-filter-count">{activeFilters.length}</span>
                  ) : null}
                </button>

                {filtersOpen ? (
                  <div
                    id="map-filter-popover"
                    className="yard-filter-dropdown"
                    role="region"
                    aria-labelledby="map-filter-title"
                  >
                    <form
                      key={sp.toString()}
                      className="yard-filter-modal-body"
                      onSubmit={submitFilters}
                    >
                      <div className="yard-map-filter-heading">
                        <h2 id="map-filter-title">
                          Filter {mode === "venues" ? "venues" : "equipment"}
                        </h2>
                        <button type="button" aria-label="Close filters" onClick={closeFilters}>
                          <X size={18} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="yard-filter-modal-fields">
                        <label className="form-field">
                          <span>Category</span>
                          <select name="category" defaultValue={category}>
                            <option value="">All categories</option>
                            {(mode === "venues"
                              ? ["gardens", "lofts", "pavilions"]
                              : ["chairs", "tents", "sound", "lighting"]
                            ).map((c) => (
                              <option key={c} value={c}>
                                {c[0].toUpperCase() + c.slice(1)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="field-grid">
                          <label className="form-field">
                            <span>Maximum daily rate (₱)</span>
                            <input
                              name="maxprice"
                              type="number"
                              min={1}
                              placeholder="Any price"
                              defaultValue={sp.get("maxprice") || ""}
                            />
                          </label>
                          <label className="form-field">
                            <span>Sort by</span>
                            <select name="sort" defaultValue={sp.get("sort") || "recommended"}>
                              <option value="recommended">Recommended</option>
                              <option value="price">Price: low to high</option>
                            </select>
                          </label>
                        </div>

                        <label className="checkbox-line">
                          <input
                            name="saved"
                            type="checkbox"
                            value="1"
                            defaultChecked={sp.get("saved") === "1"}
                          />
                          <span>Show saved listings only</span>
                        </label>
                      </div>

                      <div className="yard-map-filter-actions">
                        <Link
                          className="text-link"
                          href={`/map?mode=${mode}`}
                          onClick={() => setFiltersOpen(false)}
                        >
                          Clear all
                        </Link>
                        <button className="primary-button" type="submit">
                          Show results
                        </button>
                      </div>
                    </form>
                  </div>
                ) : null}
              </div>
            </div>

            {activeFilters.length > 0 ? (
              <div className="yard-map-active-filters" aria-label="Active filters">
                {activeFilters.map((filter) => (
                  <button
                    type="button"
                    key={filter.key}
                    onClick={() => removeFilter(filter.key)}
                    aria-label={`Remove filter: ${filter.label}`}
                  >
                    <span>{filter.label}</span>
                    <X size={12} aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {sp.get("event") ? (
            <div className="yard-event-context">
              <strong>Equipment for your event</strong>
              <span>
                {sp.get("event")} · {formatDateRange(date, endDate)} · {city}
              </span>
            </div>
          ) : null}

          <div className="yard-map-results">
            <div className="yard-map-results-header" aria-live="polite" aria-atomic="true">
              <h1>{resultsLabel}</h1>
              <p>
                {mode === "equipment"
                  ? "Pins show dispatch cities. Confirm delivery with the business."
                  : "Pins show listing cities. Open a listing for its street address."}
              </p>
            </div>

            <div className="yard-map-results-list">
              {visible.map((l) => {
                const businessName = data.businesses.find((b) => b.id === l.businessId)?.name;
                return (
                  <article
                    key={l.id}
                    className="yard-map-result"
                    data-selected={selected === l.id || selected === l.businessId}
                    onMouseEnter={() => setSelected(l.id)}
                    onFocus={() => setSelected(l.id)}
                  >
                    <Link className="yard-map-result-media" href={listingHref(l) + context}>
                      <img src={l.imageUrl} alt={l.name} />
                    </Link>
                    <div className="yard-map-result-copy">
                      <div className="yard-map-result-top">
                        <div>
                          <Link href={listingHref(l) + context}>
                            <h2>{l.name}</h2>
                          </Link>
                          <p className="yard-map-result-meta">
                            {businessName ? `${businessName} · ` : ""}
                            {l.city}
                          </p>
                        </div>
                        <SaveButton id={l.id} className="yard-map-save-btn" />
                      </div>
                      <div className="yard-map-result-bottom">
                        <strong>
                          {formatPesos(l.rate)}{" "}
                          <span>/ {l.kind === "venue" ? "day" : `${l.unit} / day`}</span>
                        </strong>
                        <Link className="text-link" href={listingHref(l) + context}>
                          View listing
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {!visible.length ? (
              <div className="state-panel">
                <h2>No matches yet</h2>
                <p>Try another date, location or category.</p>
                <Link className="secondary-button" href={`/map?mode=${mode}`}>
                  Clear filters
                </Link>
              </div>
            ) : null}

            <p className="fine-print yard-map-footnote">
              Availability is indicative until you accept a quote.
            </p>
          </div>
        </aside>

        <section
          className="yard-map-pane"
          data-hidden={!mobileMap}
          aria-label="Interactive discovery map"
        >
          <div className="yard-map-overlay">
            <label className="map-move-pill">
              <input
                type="checkbox"
                checked={searchMove}
                onChange={(e) => setSearchMove(e.target.checked)}
              />
              <span>Search as I move the map</span>
            </label>
          </div>

          <OsmMap
            markers={pins.map((l) => ({
              id: mode === "equipment" ? l.businessId : l.id,
              pinLabel:
                mode === "equipment"
                  ? data.businesses.find((b) => b.id === l.businessId)?.name
                  : undefined,
              title: data.businesses.find((b) => b.id === l.businessId)?.name || l.name,
              subtitle: l.name,
              priceLabel: formatPesos(l.rate),
              imageUrl: l.imageUrl,
              ...coords(l),
              href:
                mode === "equipment"
                  ? `/businesses/${l.businessId}${context}`
                  : listingHref(l) + context,
            }))}
            selectedId={mode === "equipment" ? selectedListing?.businessId : selected}
            onSelectMarker={setSelected}
            onBoundsChange={setBounds}
            height="100%"
            interactive
          />

          {selectedListing ? (
            <Link
              className="yard-map-business-link secondary-button"
              href={`/businesses/${selectedListing.businessId}${context}`}
            >
              View business
            </Link>
          ) : null}
        </section>
      </div>

      <button type="button" className="map-mobile-toggle" onClick={() => setMobileMap((v) => !v)}>
        {mobileMap ? <List size={16} aria-hidden="true" /> : <MapIcon size={16} aria-hidden="true" />}
        <span>{mobileMap ? "Show list" : "Show map"}</span>
      </button>
    </main>
  );
}
