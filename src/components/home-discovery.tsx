"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Armchair,
  Building2,
  CalendarDays,
  Heart,
  Layers,
  MapPin,
  Package,
  Search,
  Star,
  Users,
} from "lucide-react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  FAVORITES_STORAGE_KEY,
  STORAGE_SYNC_EVENT,
  toggleFavorite,
} from "@/lib/booking-draft";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  buildContextQuery,
  EQUIPMENT_CATEGORIES,
  formatPesos,
  getEquipmentCategoryLabel,
  isEquipmentCategory,
  isMetroCebuCity,
  METRO_CEBU_CITIES,
  VENUE_CATEGORIES,
} from "@/lib/format";
import type { EquipmentCategory, EquipmentSummary, MetroCebuCity, VenueSummary } from "@/lib/types";

export type DiscoveryTab = "venues" | "equipment" | "both";

export interface HomeSearchEvent {
  mode: DiscoveryTab;
  city: MetroCebuCity | "";
  date: string;
  guests?: number;
  category?: EquipmentCategory | "";
  qty?: number;
}

export interface HomeDiscoveryProps {
  venues: ReadonlyArray<VenueSummary>;
  equipment: ReadonlyArray<EquipmentSummary>;
  initialTab?: DiscoveryTab;
  onSearch?: (payload: HomeSearchEvent) => void;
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

export function HomeDiscovery({
  venues,
  equipment,
  initialTab = "venues",
  onSearch,
}: HomeDiscoveryProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<DiscoveryTab>(initialTab);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [venueCity, setVenueCity] = useState<MetroCebuCity | "">("");
  const [venueDate, setVenueDate] = useState("");
  const [guests, setGuests] = useState("50");

  const [equipCity, setEquipCity] = useState<MetroCebuCity | "">("Cebu City");
  const [equipDate, setEquipDate] = useState("");
  const [equipCategory, setEquipCategory] = useState<EquipmentCategory | "">("");
  const [qty, setQty] = useState("1");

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
  const isEquipmentMode = activeTab === "equipment";
  const parsedGuests = Number.parseInt(guests, 10);
  const safeGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : undefined;
  const parsedQty = Number.parseInt(qty, 10);
  const safeQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isEquipmentMode) {
      const payload: HomeSearchEvent = {
        mode: "equipment",
        city: equipCity,
        date: equipDate,
        category: equipCategory,
        qty: safeQty,
      };
      onSearch?.(payload);
      const query = buildContextQuery({
        city: equipCity || null,
        date: equipDate || null,
        category: equipCategory || null,
        qty: safeQty,
      });
      router.push(`/equipment${query}`);
      return;
    }

    const payload: HomeSearchEvent = {
      mode: activeTab,
      city: venueCity,
      date: venueDate,
      guests: safeGuests,
    };
    onSearch?.(payload);
    const query = buildContextQuery({
      city: venueCity || null,
      date: venueDate || null,
      guests: safeGuests ?? null,
      flow: activeTab === "both" ? "both" : null,
    });
    router.push(`/venues${query}`);
  };

  const tabs: ReadonlyArray<{ id: DiscoveryTab; label: string; icon: typeof Building2 }> = [
    { id: "venues", label: "Venues", icon: Building2 },
    { id: "equipment", label: "Equipment", icon: Armchair },
    { id: "both", label: "Plan both", icon: Package },
  ];

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight" ? (index + 1) % tabs.length : (index - 1 + tabs.length) % tabs.length;
    setActiveTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const venueContextQuery = buildContextQuery({
    city: venueCity || null,
    date: venueDate || null,
    guests: safeGuests ?? null,
    flow: activeTab === "both" ? "both" : null,
  });

  const equipContextQuery = buildContextQuery({
    city: equipCity || null,
    date: equipDate || null,
    category: equipCategory || null,
    qty: safeQty > 1 ? safeQty : null,
  });

  return (
    <main id="main-content">
      <section className="discovery-hero container" aria-labelledby="hero-title">
        <div className="discovery-intro">
          <h1 id="hero-title">What does your event need?</h1>
          <p className="discovery-subtitle">
            Venues and rental equipment, all around Metro Cebu.
          </p>
        </div>

        <div className="marketplace-tabs" role="tablist" aria-label="Marketplace mode">
          {tabs.map((tab, index) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                className="marketplace-tab"
                data-active={selected}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                <span className="marketplace-tab-label">
                  <Icon size={20} aria-hidden="true" />
                  <span>{tab.label}</span>
                </span>
                <span className="marketplace-tab-rule" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {activeTab === "both" ? (
          <div className="itinerary-banner plan-both-steps" role="note" aria-label="Plan both workflow steps">
            <span className="plan-both-step" data-active="true">
              <span className="plan-both-step-num" aria-hidden="true">1</span>
              <span>Pick a venue</span>
            </span>
            <span className="plan-both-step-sep" aria-hidden="true">→</span>
            <span className="plan-both-step">
              <span className="plan-both-step-num" aria-hidden="true">2</span>
              <span>Carry date &amp; city to equipment</span>
            </span>
            <span className="plan-both-step-sep" aria-hidden="true">→</span>
            <span className="plan-both-step">
              <span className="plan-both-step-num" aria-hidden="true">3</span>
              <span>Book each separately</span>
            </span>
          </div>
        ) : null}

        <form className="search-bar-pill" onSubmit={handleSubmit} aria-label="Search marketplace">
          {isEquipmentMode ? (
            <>
              <div className="search-segment">
                <MapPin size={20} className="search-segment-icon" aria-hidden="true" />
                <span className="search-segment-text">
                  <span className="search-segment-label">Delivery city</span>
                  <CustomSelect
                    ariaLabel="Delivery city"
                    variant="segment"
                    value={equipCity}
                    onChange={(val) => setEquipCity(isMetroCebuCity(val) ? val : "")}
                    options={[
                      { value: "", label: "All Metro Cebu" },
                      ...METRO_CEBU_CITIES.map((city) => ({ value: city, label: city })),
                    ]}
                  />
                </span>
              </div>

              <span className="search-divider" aria-hidden="true" />

              <div className="search-segment">
                <CalendarDays size={20} className="search-segment-icon" aria-hidden="true" />
                <span className="search-segment-text">
                  <span className="search-segment-label">Event date</span>
                  <CustomDatePicker
                    ariaLabel="Event date"
                    variant="segment"
                    value={equipDate}
                    min={today || undefined}
                    onChange={setEquipDate}
                    placeholder="Add date"
                    allowClear
                  />
                </span>
              </div>

              <span className="search-divider" aria-hidden="true" />

              <div className="search-segment">
                <Layers size={20} className="search-segment-icon" aria-hidden="true" />
                <span className="search-segment-text">
                  <span className="search-segment-label">Category</span>
                  <CustomSelect
                    ariaLabel="Equipment category"
                    variant="segment"
                    value={equipCategory}
                    onChange={(val) => setEquipCategory(isEquipmentCategory(val) ? val : "")}
                    options={[
                      { value: "", label: "All equipment" },
                      ...EQUIPMENT_CATEGORIES.map((cat) => ({
                        value: cat.id,
                        label: cat.label,
                      })),
                    ]}
                  />
                </span>
              </div>

              <span className="search-divider" aria-hidden="true" />

              <label className="search-segment search-segment-compact">
                <span className="search-segment-text">
                  <span className="search-segment-label">Quantity</span>
                  <input
                    type="number"
                    min={1}
                    aria-label="Quantity needed"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </span>
              </label>

              <button type="submit" className="search-submit-pill">
                <Search size={18} aria-hidden="true" />
                <span>Search equipment</span>
              </button>
            </>
          ) : (
            <>
              <div className="search-segment">
                <MapPin size={20} className="search-segment-icon" aria-hidden="true" />
                <span className="search-segment-text">
                  <span className="search-segment-label">Where</span>
                  <CustomSelect
                    ariaLabel="Venue city"
                    variant="segment"
                    value={venueCity}
                    onChange={(val) => setVenueCity(isMetroCebuCity(val) ? val : "")}
                    options={[
                      { value: "", label: "Choose a city" },
                      ...METRO_CEBU_CITIES.map((city) => ({ value: city, label: city })),
                    ]}
                  />
                </span>
              </div>

              <span className="search-divider" aria-hidden="true" />

              <div className="search-segment">
                <CalendarDays size={20} className="search-segment-icon" aria-hidden="true" />
                <span className="search-segment-text">
                  <span className="search-segment-label">When</span>
                  <CustomDatePicker
                    ariaLabel="Event date"
                    variant="segment"
                    value={venueDate}
                    min={today || undefined}
                    onChange={setVenueDate}
                    placeholder="Add date"
                    allowClear
                  />
                </span>
              </div>

              <span className="search-divider" aria-hidden="true" />

              <label className="search-segment">
                <Users size={20} className="search-segment-icon" aria-hidden="true" />
                <span className="search-segment-text">
                  <span className="search-segment-label">Guests</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="How many people?"
                    aria-label="Minimum guests"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                  />
                </span>
              </label>

              <button type="submit" className="search-submit-pill">
                <Search size={18} aria-hidden="true" />
                <span>{activeTab === "both" ? "Start with a venue" : "Search venues"}</span>
              </button>
            </>
          )}
        </form>

        <div className="nearby-cities" aria-label="Explore nearby cities">
          <span className="nearby-label">Explore nearby:</span>
          {METRO_CEBU_CITIES.map((city) => (
            <Link
              key={city}
              href={`/${isEquipmentMode ? "equipment" : "venues"}${buildContextQuery(
                isEquipmentMode
                  ? {
                      city,
                      date: equipDate || null,
                      category: equipCategory || null,
                      qty: safeQty > 1 ? safeQty : null,
                    }
                  : {
                      city,
                      date: venueDate || null,
                      guests: safeGuests ?? null,
                      flow: activeTab === "both" ? "both" : null,
                    },
              )}`}
              className="nearby-city-link"
            >
              {city}
            </Link>
          ))}
        </div>
      </section>

      <div className="discovery-sections container">
        {isEquipmentMode ? (
          <section className="promo-banner" aria-labelledby="banner-venue-title">
            <div className="promo-banner-copy">
              <p className="eyebrow">STILL NEED A SPACE?</p>
              <h2 id="banner-venue-title">Find a venue first, or book gear alone.</h2>
              <p>
                Search pavilions, lofts, and gardens by date and guest count — with zero forced
                packages.
              </p>
              <Link href="/venues" className="primary-button">
                Browse venues
              </Link>
            </div>
            <div className="promo-banner-media">
              <img src="/images/172b2.png" alt="Open-air event garden in Metro Cebu" />
            </div>
          </section>
        ) : (
          <section className="promo-banner" aria-labelledby="banner-equip-title">
            <div className="promo-banner-copy">
              <p className="eyebrow">ALREADY HAVE A VENUE?</p>
              <h2 id="banner-equip-title">Make it event-ready.</h2>
              <p>
                Chairs, tents, sound and lighting.
                <br />
                Rent only the setup you need.
              </p>
              <Link href="/equipment" className="primary-button">
                Browse equipment
              </Link>
            </div>
            <div className="promo-banner-media">
              <img src="/images/09496.png" alt="Rental chairs and tents prepared for an event" />
            </div>
          </section>
        )}

        {isEquipmentMode ? (
          <section className="discovery-block" aria-labelledby="equip-featured-title">
            <div className="section-head">
              <div>
                <h2 id="equip-featured-title">The essentials, ready to rent</h2>
                <p>Already have a space? Go straight to equipment.</p>
              </div>
              <Link href={`/equipment${equipContextQuery}`} className="section-action-link">
                View all equipment →
              </Link>
            </div>
            <div className="card-grid-4">
              {equipment.map((item) => {
                const favorited = favoriteIds.includes(item.id);
                return (
                  <Link
                    key={item.id}
                    href={`/equipment/${item.slug}${buildContextQuery({
                      city: equipCity || null,
                      date: equipDate || null,
                      qty: safeQty > 1 ? safeQty : null,
                    })}`}
                    className="listing-card"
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
                        {getEquipmentCategoryLabel(item.category)} · Minimum {item.minOrderQuantity}{" "}
                        {item.minOrderQuantity === 1 ? item.unitLabel : `${item.unitLabel}s`}
                      </p>
                      <p className="listing-card-price">
                        {formatPesos(item.pricePerUnitCentavos)} / {item.unitLabel} / day
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
            <p className="section-footnote">
              Choose an event date to check availability. Prices shown are per day.
            </p>
          </section>
        ) : (
          <>
            <section className="discovery-block" aria-labelledby="venue-categories-title">
              <div className="section-head">
                <div>
                  <h2 id="venue-categories-title">Find your kind of space</h2>
                  <p>From small get-togethers to bigger celebrations.</p>
                </div>
              </div>
              <div className="card-grid-3">
                {VENUE_CATEGORIES.map((category) => (
                  <Link
                    key={category.id}
                    href={`/venues${buildContextQuery({
                      city: venueCity || null,
                      date: venueDate || null,
                      guests: safeGuests ?? null,
                      category: category.id,
                      flow: activeTab === "both" ? "both" : null,
                    })}`}
                    className="photo-category-card"
                  >
                    <img src={category.imageUrl} alt={category.label} />
                    <div className="photo-category-scrim" aria-hidden="true" />
                    <span className="photo-category-title">{category.label}</span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="discovery-block" aria-labelledby="venue-featured-title">
              <div className="section-head">
                <div>
                  <h2 id="venue-featured-title">Spaces around Metro Cebu</h2>
                  <p>Find a place that fits your guest list.</p>
                </div>
                <Link
                  href={`/venues${venueContextQuery}`}
                  className="section-action-link"
                >
                  View all venues →
                </Link>
              </div>
              <div className="card-grid-3">
                {venues.map((venue) => {
                  const favorited = favoriteIds.includes(venue.id);
                  return (
                    <Link
                      key={venue.id}
                      href={`/venues/${venue.slug}${venueContextQuery}`}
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
            </section>

            <section className="discovery-block" aria-labelledby="equip-preview-title">
              <div className="section-head">
                <div>
                  <h2 id="equip-preview-title">The essentials, ready to rent</h2>
                  <p>Already have a space? Go straight to equipment.</p>
                </div>
                <Link
                  href={`/equipment${buildContextQuery({
                    city: venueCity || null,
                    date: venueDate || null,
                  })}`}
                  className="section-action-link"
                >
                  View all equipment →
                </Link>
              </div>
              <div className="card-grid-4">
                {equipment.map((item) => {
                  const favorited = favoriteIds.includes(item.id);
                  return (
                    <Link
                      key={item.id}
                      href={`/equipment/${item.slug}${buildContextQuery({
                        city: venueCity || null,
                        date: venueDate || null,
                      })}`}
                      className="listing-card"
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
                          Minimum {item.minOrderQuantity}{" "}
                          {item.minOrderQuantity === 1 ? item.unitLabel : `${item.unitLabel}s`}
                        </p>
                        <p className="listing-card-price">
                          {formatPesos(item.pricePerUnitCentavos)} / {item.unitLabel} / day
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
              <p className="section-footnote">
                Choose an event date to check availability. Prices shown are per day.
              </p>
            </section>
          </>
        )}

        <section className="handoff-banner" aria-labelledby="handoff-title">
          <div className="handoff-banner-copy">
            <h2 id="handoff-title">Need the space and the setup?</h2>
            <p>Book a venue, then take your date and city along to equipment search.</p>
          </div>
          <Link href="/venues?flow=both" className="secondary-button-pill">
            Start with a venue
          </Link>
        </section>
      </div>
    </main>
  );
}
