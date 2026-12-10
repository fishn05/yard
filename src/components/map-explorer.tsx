"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Heart,
  List,
  Map as MapIcon,
  RotateCw,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { OsmMap } from "@/components/ui/osm-map";
import type { OsmMapMarker } from "@/components/ui/osm-map";
import {
  FAVORITES_STORAGE_KEY,
  STORAGE_SYNC_EVENT,
  toggleFavorite,
} from "@/lib/booking-draft";
import {
  buildContextQuery,
  formatPesos,
  getCityCoordinates,
  getVenueCategoryLabel,
  isMetroCebuCity,
  isVenueCategory,
  METRO_CEBU_CITIES,
  VENUE_CATEGORIES,
} from "@/lib/format";
import type { MetroCebuCity, VenueCategory, VenueDetail } from "@/lib/types";

type MapSortOption = "featured" | "price-asc" | "price-desc" | "capacity-desc";

interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface MapExplorerProps {
  venues: ReadonlyArray<VenueDetail>;
}

const SORT_TABS: ReadonlyArray<{ id: MapSortOption; label: string }> = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "capacity-desc", label: "Most capacity" },
];

function isMapSortOption(value: string | null | undefined): value is MapSortOption {
  return SORT_TABS.some((tab) => tab.id === value);
}

const subscribeNoop = () => () => {};
const getServerToday = () => "";

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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

function getVenueCoords(venue: VenueDetail) {
  if (typeof venue.lat === "number" && typeof venue.lng === "number") {
    return { lat: venue.lat, lng: venue.lng };
  }
  return getCityCoordinates(venue.city);
}

function isInBounds(coords: { lat: number; lng: number }, bounds: MapBounds): boolean {
  return (
    coords.lat <= bounds.north &&
    coords.lat >= bounds.south &&
    coords.lng <= bounds.east &&
    coords.lng >= bounds.west
  );
}

export function MapExplorer({ venues }: MapExplorerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [city, setCity] = useState<MetroCebuCity | "">(() => {
    const raw = searchParams.get("city");
    return isMetroCebuCity(raw) ? raw : "";
  });
  const [category, setCategory] = useState<VenueCategory | "">(() => {
    const raw = searchParams.get("category");
    return isVenueCategory(raw) ? raw : "";
  });
  const [selectedAmenities, setSelectedAmenities] = useState<Array<string>>([]);
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [date, setDate] = useState(() => searchParams.get("date") ?? "");
  const [guests, setGuests] = useState(() => searchParams.get("guests") ?? "");
  const [savedOnly, setSavedOnly] = useState(() => searchParams.get("saved") === "1");
  const [sort, setSort] = useState<MapSortOption>(() => {
    const raw = searchParams.get("sort");
    return isMapSortOption(raw) ? raw : "featured";
  });

  const [filterOpen, setFilterOpen] = useState(false);
  const [draftCity, setDraftCity] = useState<MetroCebuCity | "">("");
  const [draftCategory, setDraftCategory] = useState<VenueCategory | "">("");
  const [draftAmenities, setDraftAmenities] = useState<Array<string>>([]);
  const [draftQuery, setDraftQuery] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [draftGuests, setDraftGuests] = useState("");
  const [draftSavedOnly, setDraftSavedOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(venues[0]?.id ?? null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [flyToPoint, setFlyToPoint] = useState<{ lat: number; lng: number; zoom?: number } | null>(
    null,
  );

  const [searchAsMove, setSearchAsMove] = useState(true);
  const [liveBounds, setLiveBounds] = useState<MapBounds | null>(null);
  const [appliedBounds, setAppliedBounds] = useState<MapBounds | null>(null);
  const [hasPanned, setHasPanned] = useState(false);
  const [isUpdatingBounds, setIsUpdatingBounds] = useState(false);

  const mobileView = searchParams.get("view") === "map" ? "map" : "list";
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  useEffect(() => {
    if (searchParams.toString() !== "") {
      return;
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        if (latitude >= 9.8 && latitude <= 10.8 && longitude >= 123.5 && longitude <= 124.5) {
          setFlyToPoint({ lat: latitude, lng: longitude, zoom: 13 });
        }
      },
      () => {
        // Keep Metro Cebu default if permission denied or unavailable
      },
      { timeout: 3000 },
    );
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (boundsTimerRef.current) {
        clearTimeout(boundsTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!filterOpen) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFilterOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [filterOpen]);

  const allAmenities = useMemo(() => {
    const set = new Set<string>();
    for (const venue of venues) {
      for (const amenity of venue.amenities) {
        set.add(amenity);
      }
    }
    return [...set];
  }, [venues]);

  const parsedGuests = Number.parseInt(guests, 10);
  const minGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : 0;
  const trimmedQuery = query.trim().toLowerCase();

  const attributeFiltered = useMemo(() => {
    return venues.filter((venue) => {
      if (city && venue.city !== city) {
        return false;
      }
      if (category && venue.category !== category) {
        return false;
      }
      if (
        selectedAmenities.length > 0 &&
        !selectedAmenities.every((amenity) => venue.amenities.includes(amenity))
      ) {
        return false;
      }
      if (minGuests > 0 && venue.capacity < minGuests) {
        return false;
      }
      if (date && venue.bookedDates.includes(date)) {
        return false;
      }
      if (savedOnly && !favoriteIds.includes(venue.id)) {
        return false;
      }
      if (trimmedQuery) {
        const haystack = [
          venue.name,
          venue.city,
          venue.description,
          venue.address,
          ...venue.amenities,
        ];
        if (!haystack.some((part) => part.toLowerCase().includes(trimmedQuery))) {
          return false;
        }
      }
      return true;
    });
  }, [venues, city, category, selectedAmenities, minGuests, date, savedOnly, favoriteIds, trimmedQuery]);

  const draftParsedGuests = Number.parseInt(draftGuests, 10);
  const draftMinGuests =
    Number.isFinite(draftParsedGuests) && draftParsedGuests > 0 ? draftParsedGuests : 0;
  const draftTrimmedQuery = draftQuery.trim().toLowerCase();

  const draftMatchingCount = useMemo(() => {
    return venues.filter((venue) => {
      if (draftCity && venue.city !== draftCity) {
        return false;
      }
      if (draftCategory && venue.category !== draftCategory) {
        return false;
      }
      if (
        draftAmenities.length > 0 &&
        !draftAmenities.every((amenity) => venue.amenities.includes(amenity))
      ) {
        return false;
      }
      if (draftMinGuests > 0 && venue.capacity < draftMinGuests) {
        return false;
      }
      if (draftDate && venue.bookedDates.includes(draftDate)) {
        return false;
      }
      if (draftSavedOnly && !favoriteIds.includes(venue.id)) {
        return false;
      }
      if (draftTrimmedQuery) {
        const haystack = [
          venue.name,
          venue.city,
          venue.description,
          venue.address,
          ...venue.amenities,
        ];
        if (!haystack.some((part) => part.toLowerCase().includes(draftTrimmedQuery))) {
          return false;
        }
      }
      return true;
    }).length;
  }, [
    venues,
    draftCity,
    draftCategory,
    draftAmenities,
    draftMinGuests,
    draftDate,
    draftSavedOnly,
    favoriteIds,
    draftTrimmedQuery,
  ]);

  const boundsFiltered = useMemo(() => {
    const activeBounds = searchAsMove ? liveBounds : appliedBounds;
    if (!activeBounds) {
      return attributeFiltered;
    }
    return attributeFiltered.filter((venue) => isInBounds(getVenueCoords(venue), activeBounds));
  }, [attributeFiltered, searchAsMove, liveBounds, appliedBounds]);

  const sortedVenues = useMemo(() => {
    return [...boundsFiltered].sort((a, b) => {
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
  }, [boundsFiltered, sort]);

  const activeFilterCount =
    (city ? 1 : 0) +
    (category ? 1 : 0) +
    selectedAmenities.length +
    (trimmedQuery ? 1 : 0) +
    (date ? 1 : 0) +
    (minGuests > 0 ? 1 : 0) +
    (savedOnly ? 1 : 0);

  const detailQuery = buildContextQuery({
    date: date || null,
    city: city || null,
    guests: minGuests || null,
  });

  const mapMarkers: Array<OsmMapMarker> = useMemo(
    () =>
      attributeFiltered.map((venue) => {
        const coords = getVenueCoords(venue);
        return {
          id: venue.id,
          slug: venue.slug,
          title: venue.name,
          subtitle: `${venue.city} · Up to ${venue.capacity} guests`,
          priceLabel: formatPesos(venue.pricePerDayCentavos),
          imageUrl: venue.imageUrl,
          lat: coords.lat,
          lng: coords.lng,
          href: `/venues/${venue.slug}${detailQuery}`,
        };
      }),
    [attributeFiltered, detailQuery],
  );

  const handleSelectMarker = (id: string) => {
    setSelectedId(id);
    const el = cardRefs.current.get(id);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleBoundsChange = (bounds: MapBounds) => {
    setLiveBounds(bounds);
    setIsUpdatingBounds(true);
    if (boundsTimerRef.current) {
      clearTimeout(boundsTimerRef.current);
    }
    boundsTimerRef.current = setTimeout(() => {
      setIsUpdatingBounds(false);
    }, 260);
    if (!searchAsMove) {
      setHasPanned(true);
    }
  };

  const openFilterModal = () => {
    setDraftCity(city);
    setDraftCategory(category);
    setDraftAmenities(selectedAmenities);
    setDraftQuery(query);
    setDraftDate(date);
    setDraftGuests(guests);
    setDraftSavedOnly(savedOnly);
    setFilterOpen(true);
  };

  const handleApplyDraftFilters = () => {
    setCity(draftCity);
    setCategory(draftCategory);
    setSelectedAmenities(draftAmenities);
    setQuery(draftQuery);
    setDate(draftDate);
    setGuests(draftGuests);
    setSavedOnly(draftSavedOnly);
    setFilterOpen(false);
  };

  const handleClearDraftFilters = () => {
    setDraftCity("");
    setDraftCategory("");
    setDraftAmenities([]);
    setDraftQuery("");
    setDraftDate("");
    setDraftGuests("");
    setDraftSavedOnly(false);
  };

  const handleClearFilters = () => {
    setCity("");
    setCategory("");
    setSelectedAmenities([]);
    setQuery("");
    setDate("");
    setGuests("");
    setSavedOnly(false);
  };

  return (
    <div className="map-explorer">
      <aside
        className="map-sidebar"
        data-hidden={mobileView === "map"}
        aria-label="Venue results"
      >
        <div className="map-sidebar-header">
          <div className="map-sidebar-top">
            <button
              type="button"
              className="map-filter-btn"
              onClick={openFilterModal}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <span className="map-filter-badge">{activeFilterCount}</span>
              ) : null}
            </button>
            <p className="results-muted">
              {sortedVenues.length}{" "}
              {sortedVenues.length === 1 ? "venue in this area" : "venues in this area"}
            </p>
          </div>

          <div className="map-sort-tabs" role="tablist" aria-label="Sort map venues">
            {SORT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={sort === tab.id}
                className="map-sort-tab"
                onClick={() => setSort(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="map-sidebar-scroll">
          {sortedVenues.length === 0 ? (
            <div className="state-panel">
              <p className="state-title">No venues in this map area</p>
              <p className="state-body">
                Try zooming out, panning to another part of Metro Cebu, or clearing your filters.
              </p>
              {activeFilterCount > 0 ? (
                <button
                  type="button"
                  className="secondary-button-pill"
                  onClick={handleClearFilters}
                >
                  Clear all filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="map-list-stack">
              {sortedVenues.map((venue) => {
                const favorited = favoriteIds.includes(venue.id);
                const isSelected = selectedId === venue.id;
                return (
                  <article
                    key={venue.id}
                    ref={(el) => {
                      if (el) {
                        cardRefs.current.set(venue.id, el);
                      } else {
                        cardRefs.current.delete(venue.id);
                      }
                    }}
                    className="map-list-card"
                    data-selected={isSelected}
                    onMouseEnter={() => {
                      setHoveredId(venue.id);
                      setSelectedId(venue.id);
                    }}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setSelectedId(venue.id)}
                  >
                    <Link
                      href={`/venues/${venue.slug}${detailQuery}`}
                      className="map-list-card-photo"
                    >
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
                        <Heart size={15} aria-hidden="true" />
                      </button>
                    </Link>

                    <div className="map-list-card-body">
                      <div className="listing-card-title-row">
                        <Link
                          href={`/venues/${venue.slug}${detailQuery}`}
                          className="map-list-card-title"
                        >
                          {venue.name}
                        </Link>
                        <span className="rating-badge" aria-label={`Rated ${venue.rating} out of 5`}>
                          <Star size={12} aria-hidden="true" />
                          <span>{venue.rating.toFixed(1)}</span>
                          <span>({venue.reviewCount})</span>
                        </span>
                      </div>
                      <p className="listing-card-sub">
                        {venue.city} · Up to {venue.capacity} guests ·{" "}
                        {getVenueCategoryLabel(venue.category)}
                      </p>
                      <p className="listing-card-price">
                        {formatPesos(venue.pricePerDayCentavos)} / day
                      </p>
                      {venue.amenities.length > 0 ? (
                        <p className="results-muted">
                          {venue.amenities.slice(0, 3).join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      <section
        className="map-pane"
        data-hidden={mobileView === "list"}
        aria-label="Interactive Metro Cebu venue map"
      >
        <div className="map-overlay-top">
          <label className="map-move-pill">
            <input
              type="checkbox"
              checked={searchAsMove}
              onChange={(e) => {
                const checked = e.target.checked;
                setSearchAsMove(checked);
                if (checked) {
                  setHasPanned(false);
                } else {
                  setAppliedBounds(liveBounds);
                }
              }}
            />
            <span>Search as I move the map</span>
          </label>

          {!searchAsMove && hasPanned ? (
            <button
              type="button"
              className="map-search-area-btn"
              onClick={() => {
                setAppliedBounds(liveBounds);
                setHasPanned(false);
              }}
            >
              <RotateCw size={14} aria-hidden="true" />
              <span>Search this area</span>
            </button>
          ) : null}
        </div>

        {isUpdatingBounds ? (
          <div className="map-loading-pill" role="status" aria-live="polite">
            <span className="loading-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>Updating</span>
          </div>
        ) : null}

        <OsmMap
          markers={mapMarkers}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelectMarker={handleSelectMarker}
          onBoundsChange={handleBoundsChange}
          flyToPoint={flyToPoint}
          height="100%"
          initialZoom={11}
          interactive
        />
      </section>

      <button
        type="button"
        className="map-mobile-toggle"
        onClick={() => {
          const sp = new URLSearchParams(searchParams.toString());
          if (mobileView === "map") {
            sp.delete("view");
          } else {
            sp.set("view", "map");
          }
          const qs = sp.toString();
          router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
        }}
      >
        {mobileView === "map" ? (
          <>
            <List size={16} aria-hidden="true" />
            <span>Show list</span>
          </>
        ) : (
          <>
            <MapIcon size={16} aria-hidden="true" />
            <span>Show map</span>
          </>
        )}
      </button>

      {filterOpen ? (
        <div
          className="modal-scrim"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setFilterOpen(false);
            }
          }}
        >
          <div
            className="modal-dialog map-filter-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="map-filter-title"
          >
            <div className="modal-header">
              <h2 id="map-filter-title">Filters</h2>
              <button
                type="button"
                className="ghost-pill-button"
                aria-label="Close filters"
                onClick={() => setFilterOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="map-filter-body">
              <div className="form-field">
                <span>Keyword</span>
                <input
                  type="search"
                  placeholder="Search name, address, or amenities..."
                  value={draftQuery}
                  onChange={(e) => setDraftQuery(e.target.value)}
                />
              </div>

              <section className="form-field" aria-label="City filter">
                <span>City</span>
                <div className="map-filter-chips">
                  {METRO_CEBU_CITIES.map((c) => {
                    const selected = draftCity === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        className="map-filter-chip"
                        data-selected={selected}
                        aria-pressed={selected}
                        onClick={() => setDraftCity(selected ? "" : c)}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="form-field" aria-label="Space type filter">
                <span>Space type</span>
                <div className="map-filter-chips">
                  {VENUE_CATEGORIES.map((cat) => {
                    const selected = draftCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className="map-filter-chip"
                        data-selected={selected}
                        aria-pressed={selected}
                        onClick={() => setDraftCategory(selected ? "" : cat.id)}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {allAmenities.length > 0 ? (
                <section className="form-field" aria-label="Amenities filter">
                  <span>Amenities</span>
                  <div className="map-filter-chips">
                    {allAmenities.map((amenity) => {
                      const selected = draftAmenities.includes(amenity);
                      return (
                        <button
                          key={amenity}
                          type="button"
                          className="map-filter-chip"
                          data-selected={selected}
                          aria-pressed={selected}
                          onClick={() =>
                            setDraftAmenities((prev) =>
                              selected
                                ? prev.filter((item) => item !== amenity)
                                : [...prev, amenity],
                            )
                          }
                        >
                          {amenity}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              <div className="form-grid-2">
                <div className="form-field">
                  <span>Event date</span>
                  <CustomDatePicker
                    ariaLabel="Event date"
                    variant="field"
                    value={draftDate}
                    min={today || undefined}
                    onChange={setDraftDate}
                    placeholder="Any date"
                    allowClear
                  />
                </div>

                <div className="form-field">
                  <span>Minimum guests</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="Any guest count"
                    value={draftGuests}
                    onChange={(e) => setDraftGuests(e.target.value)}
                  />
                </div>
              </div>

              <div className="map-filter-chips">
                <button
                  type="button"
                  className="map-filter-chip"
                  data-selected={draftSavedOnly}
                  aria-pressed={draftSavedOnly}
                  onClick={() => setDraftSavedOnly((prev) => !prev)}
                >
                  <Heart size={14} aria-hidden="true" />
                  <span>Saved only</span>
                </button>
              </div>
            </div>

            <div className="map-filter-footer">
              <button
                type="button"
                className="ghost-pill-button"
                onClick={handleClearDraftFilters}
              >
                Clear all
              </button>
              <button
                type="button"
                className="primary-button-pill"
                disabled={draftMatchingCount === 0}
                onClick={handleApplyDraftFilters}
              >
                {draftMatchingCount === 0
                  ? "No matching venues"
                  : `Show ${draftMatchingCount} ${draftMatchingCount === 1 ? "venue" : "venues"}`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
