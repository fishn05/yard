"use client";

import Link from "next/link";
import { useYard } from "./yard-provider";
import { useRouter } from "next/navigation";
import { Heart, Star } from "lucide-react";
import { useState } from "react";

import { HorizontalScroller } from "@/components/ui/horizontal-scroller";
import {
  buildContextQuery,
  formatPesos,
  getEquipmentCategoryLabel,
  METRO_CEBU_CITIES,
  VENUE_CATEGORIES,
} from "@/lib/format";
import type { EquipmentSummary, VenueSummary } from "@/lib/types";

export type { DiscoveryTab, HomeSearchEvent } from "./marketplace-search";
import type { DiscoveryTab, HomeSearchEvent } from "./marketplace-search";
import { MarketplaceSearchForm, useMarketplaceSearch } from "./marketplace-search";

export interface HomeDiscoveryProps {
  venues: ReadonlyArray<VenueSummary>;
  equipment: ReadonlyArray<EquipmentSummary>;
  initialTab?: DiscoveryTab;
  onSearch?: (payload: HomeSearchEvent) => void;
}

export function HomeDiscovery({ venues, equipment, onSearch }: HomeDiscoveryProps) {
  const router = useRouter();
  const { data: yard, act } = useYard();
  const toggleFavorite = async (id: string) => {
    if (!yard?.user) {
      router.push("/sign-in?next=%2Fsaved&save=" + encodeURIComponent(id));
      return;
    }
    try {
      await act({ action: "save", id });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save.");
    }
  };
  const [saveError, setSaveError] = useState("");
  const {
    activeTab,
    venueCity,
    venueDate,
    venueEndDate,
    guests,
    equipCity,
    equipDate,
    equipEndDate,
    equipCategory,
    qty,
  } = useMarketplaceSearch();
  const favoriteIds = yard?.user?.saved || [];
  const isEquipmentMode = activeTab === "equipment";
  const parsedGuests = Number.parseInt(guests, 10);
  const safeGuests = Number.isFinite(parsedGuests) && parsedGuests > 0 ? parsedGuests : undefined;
  const parsedQty = Number.parseInt(qty, 10);
  const safeQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;

  const venueContextQuery = buildContextQuery({
    city: venueCity || null,
    date: venueDate || null,
    endDate: venueEndDate || undefined,
    guests: safeGuests ?? null,
    flow: activeTab === "both" ? "both" : null,
  });

  const equipContextQuery = buildContextQuery({
    city: equipCity || null,
    date: equipDate || null,
    endDate: equipEndDate || undefined,
    category: equipCategory || null,
    qty: safeQty > 1 ? safeQty : null,
  });

  return (
    <main id="main-content" className="home-discovery">
      {saveError ? (
        <p className="form-error container" role="alert">
          {saveError}
        </p>
      ) : null}
      <section className="discovery-hero container" aria-labelledby="hero-title">
        <div className="discovery-intro">
          <h1 id="hero-title">What does your event need?</h1>
          <p className="discovery-subtitle">Venues and rental equipment, all around Metro Cebu.</p>
        </div>

        {activeTab === "both" ? (
          <div
            className="itinerary-banner plan-both-steps"
            role="note"
            aria-label="Plan both workflow steps"
          >
            <span className="plan-both-step" data-active="true">
              <span className="plan-both-step-num" aria-hidden="true">
                1
              </span>
              <span>Pick a venue</span>
            </span>
            <span className="plan-both-step-sep" aria-hidden="true">
              →
            </span>
            <span className="plan-both-step">
              <span className="plan-both-step-num" aria-hidden="true">
                2
              </span>
              <span>Carry date &amp; city to equipment</span>
            </span>
            <span className="plan-both-step-sep" aria-hidden="true">
              →
            </span>
            <span className="plan-both-step">
              <span className="plan-both-step-num" aria-hidden="true">
                3
              </span>
              <span>Book each separately</span>
            </span>
          </div>
        ) : null}

        <div className="home-search-anchor" id="home-marketplace-search">
          <MarketplaceSearchForm onSearch={onSearch} />
        </div>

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
                      endDate: equipEndDate || undefined,
                      category: equipCategory || null,
                      qty: safeQty > 1 ? safeQty : null,
                    }
                  : {
                      city,
                      date: venueDate || null,
                      endDate: venueEndDate || undefined,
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
                Search pavilions, lofts, and gardens by date and guest count, with zero forced
                packages.
              </p>
              <Link href="/venues" className="primary-button">
                Browse venues
              </Link>
            </div>
            <div className="promo-banner-media">
              <img src="/images/stock/beed1.png" alt="Open-air event garden in Metro Cebu" />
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
              <img
                src="/images/stock/3b0b2.png"
                alt="Rental chairs and tents prepared for an event"
              />
            </div>
          </section>
        )}

        {isEquipmentMode ? (
          <section className="discovery-block" aria-labelledby="equip-featured-title">
            <HorizontalScroller
              ariaLabel="The essentials, ready to rent"
              header={
                <div>
                  <h2 id="equip-featured-title">The essentials, ready to rent</h2>
                  <p>Already have a space? Go straight to equipment.</p>
                </div>
              }
              actions={
                <Link href={`/equipment${equipContextQuery}`} className="section-action-link">
                  See all →
                </Link>
              }
            >
              {equipment.map((item) => {
                const favorited = favoriteIds.includes(item.id);
                return (
                  <Link
                    key={item.id}
                    href={`/equipment/${item.slug}${buildContextQuery({
                      city: equipCity || null,
                      date: equipDate || null,
                      endDate: equipEndDate || undefined,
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
                        aria-label={
                          favorited ? `Remove ${item.name} from saved` : `Save ${item.name}`
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          void toggleFavorite(item.id);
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
            </HorizontalScroller>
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
                      endDate: venueEndDate || undefined,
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
              <HorizontalScroller
                ariaLabel="Spaces around Metro Cebu"
                header={
                  <div>
                    <h2 id="venue-featured-title">Spaces around Metro Cebu</h2>
                    <p>Find a place that fits your guest list.</p>
                  </div>
                }
                actions={
                  <Link href={`/venues${venueContextQuery}`} className="section-action-link">
                    See all →
                  </Link>
                }
              >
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
                          aria-label={
                            favorited ? `Remove ${venue.name} from saved` : `Save ${venue.name}`
                          }
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void toggleFavorite(venue.id);
                          }}
                        >
                          <Heart size={16} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="listing-card-meta">
                        <div className="listing-card-title-row">
                          <h3>{venue.name}</h3>
                          <span
                            className="rating-badge"
                            aria-label={`Rated ${venue.rating} out of 5`}
                          >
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
              </HorizontalScroller>
            </section>

            <section className="discovery-block" aria-labelledby="equip-preview-title">
              <HorizontalScroller
                ariaLabel="The essentials, ready to rent"
                header={
                  <div>
                    <h2 id="equip-preview-title">The essentials, ready to rent</h2>
                    <p>Already have a space? Go straight to equipment.</p>
                  </div>
                }
                actions={
                  <Link
                    href={`/equipment${buildContextQuery({
                      city: venueCity || null,
                      date: venueDate || null,
                      endDate: venueEndDate || undefined,
                    })}`}
                    className="section-action-link"
                  >
                    See all →
                  </Link>
                }
              >
                {equipment.map((item) => {
                  const favorited = favoriteIds.includes(item.id);
                  return (
                    <Link
                      key={item.id}
                      href={`/equipment/${item.slug}${buildContextQuery({
                        city: venueCity || null,
                        date: venueDate || null,
                        endDate: venueEndDate || undefined,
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
                          aria-label={
                            favorited ? `Remove ${item.name} from saved` : `Save ${item.name}`
                          }
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void toggleFavorite(item.id);
                          }}
                        >
                          <Heart size={16} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="listing-card-meta">
                        <div className="listing-card-title-row">
                          <h3>{item.name}</h3>
                          <span
                            className="rating-badge"
                            aria-label={`Rated ${item.rating} out of 5`}
                          >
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
              </HorizontalScroller>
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
