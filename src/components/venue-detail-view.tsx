"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  ExternalLink,
  Heart,
  MapPin,
  MessageSquare,
  Share2,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useTodayIsoDate, VenueBookingForm } from "@/components/booking-forms";
import { OsmMap } from "@/components/ui/osm-map";
import {
  createVenueBookingSummary,
  loadFavorites,
  STORAGE_SYNC_EVENT,
  submitBookingWithFallback,
  toggleFavorite,
} from "@/lib/booking-draft";
import {
  buildContextQuery,
  formatEventDate,
  formatPesos,
  getCityCoordinates,
  getVenueCategoryLabel,
} from "@/lib/format";
import type { BookingFormStatus, VenueBookingPayload, VenueDetail } from "@/lib/types";

const WEEKDAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

interface YearMonth {
  year: number;
  month: number;
}

function parseIsoYearMonth(iso: string): YearMonth | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 0 || month > 11) {
    return null;
  }
  return { year, month };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatMonthYear(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month, 1));
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getLeadingBlanks(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(STORAGE_SYNC_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORAGE_SYNC_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

let lastFavRaw: string | null = null;
let lastFavList: Array<string> = [];

function getFavoritesSnapshot(): Array<string> {
  if (typeof window === "undefined") {
    return lastFavList;
  }
  try {
    const raw = window.sessionStorage.getItem("yard:favorites");
    if (raw !== lastFavRaw) {
      lastFavRaw = raw;
      lastFavList = loadFavorites();
    }
    return lastFavList;
  } catch {
    return lastFavList;
  }
}

const EMPTY_FAVORITES: Array<string> = [];

export interface VenueDetailViewProps {
  venue: VenueDetail;
  initialDate?: string | null;
  initialGuests?: number;
  flow?: string | null;
  formStatus?: BookingFormStatus;
  onDateSelect?: (date: string) => void;
  onSubmitBooking?: (payload: VenueBookingPayload) => void;
  bookingFormSlot?: ReactNode;
}

export function VenueDetailView({
  venue,
  initialDate,
  initialGuests = 50,
  flow,
  formStatus,
  onDateSelect,
  onSubmitBooking,
  bookingFormSlot,
}: VenueDetailViewProps) {
  const router = useRouter();
  const todayIso = useTodayIsoDate();
  const todayYm = todayIso ? parseIsoYearMonth(todayIso) : null;
  const favorites = useSyncExternalStore(
    subscribeStorage,
    getFavoritesSnapshot,
    () => EMPTY_FAVORITES,
  );
  const isFavorited = favorites.includes(venue.id);

  const photos = venue.imageUrls.length > 0 ? venue.imageUrls : [venue.imageUrl];

  const defaultOpenDate =
    initialDate && !venue.bookedDates.includes(initialDate)
      ? initialDate
      : !venue.bookedDates.includes("2026-12-18")
        ? "2026-12-18"
        : "2026-12-21";

  const [selectedDate, setSelectedDate] = useState(defaultOpenDate);
  const [calendarMonth, setCalendarMonth] = useState<YearMonth>(
    () => parseIsoYearMonth(defaultOpenDate) ?? { year: 2026, month: 11 },
  );
  const [localStatus, setLocalStatus] = useState<BookingFormStatus>({ kind: "idle" });
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteName, setQuoteName] = useState("");
  const [quoteEmail, setQuoteEmail] = useState("");
  const [quoteMessage, setQuoteMessage] = useState("");
  const [quoteSent, setQuoteSent] = useState(false);

  const dayButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const bookingRailRef = useRef<HTMLElement | null>(null);
  const heroTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);
  const quoteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const quoteCloseRef = useRef<HTMLButtonElement | null>(null);

  const effectiveStatus = formStatus ?? localStatus;
  const daysInMonth = getDaysInMonth(calendarMonth.year, calendarMonth.month);
  const leadingBlanks = getLeadingBlanks(calendarMonth.year, calendarMonth.month);
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const monthLabel = formatMonthYear(calendarMonth.year, calendarMonth.month);
  const isAtCurrentMonth = todayYm
    ? calendarMonth.year < todayYm.year ||
      (calendarMonth.year === todayYm.year && calendarMonth.month <= todayYm.month)
    : false;

  useEffect(() => {
    if (lightboxIndex === null) {
      return;
    }
    lightboxCloseRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxIndex(null);
        heroTriggerRef.current?.focus();
      } else if (event.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % photos.length));
      } else if (event.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, photos.length]);

  useEffect(() => {
    if (!quoteModalOpen) {
      return;
    }
    quoteCloseRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setQuoteModalOpen(false);
        quoteTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [quoteModalOpen]);

  const handleSelectDate = (isoDate: string) => {
    setSelectedDate(isoDate);
    onDateSelect?.(isoDate);
    const parsedYm = parseIsoYearMonth(isoDate);
    if (parsedYm) {
      setCalendarMonth(parsedYm);
    }
  };

  const handlePrevMonth = () => {
    if (isAtCurrentMonth) {
      return;
    }
    setCalendarMonth((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 },
    );
  };

  const handleNextMonth = () => {
    setCalendarMonth((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 },
    );
  };

  const handleCalendarKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentDay: number,
  ) => {
    let delta = 0;
    if (event.key === "ArrowRight") {
      delta = 1;
    } else if (event.key === "ArrowLeft") {
      delta = -1;
    } else if (event.key === "ArrowDown") {
      delta = 7;
    } else if (event.key === "ArrowUp") {
      delta = -7;
    }

    if (delta === 0) {
      return;
    }
    event.preventDefault();
    const targetDay = currentDay + delta;
    if (targetDay >= 1 && targetDay <= daysInMonth) {
      dayButtonRefs.current[targetDay]?.focus();
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(venue.supplier.contactEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const handleScrollToBooking = () => {
    bookingRailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDefaultSubmit = (payload: VenueBookingPayload) => {
    if (onSubmitBooking) {
      onSubmitBooking(payload);
      return;
    }
    setLocalStatus({ kind: "pending" });
    const fallbackSummary = createVenueBookingSummary(venue, payload);
    void submitBookingWithFallback(payload, fallbackSummary, { flow }).then((result) => {
      if (!result.ok) {
        setLocalStatus({ kind: result.kind, message: result.message });
        return;
      }
      const sp = new URLSearchParams({
        ref: result.booking.reference,
        draft: result.draftKey,
      });
      if (flow === "both") {
        sp.set("flow", "both");
      }
      router.push(`/booking/confirmation?${sp.toString()}`);
    });
  };

  const handleQuoteSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!quoteName.trim() || !quoteEmail.trim() || !quoteMessage.trim()) {
      return;
    }
    setQuoteSent(true);
  };

  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${venue.address}, ${venue.city}, Cebu`,
  )}`;
  const cityCoords = getCityCoordinates(venue.city);
  const venueLat = venue.lat ?? cityCoords.lat;
  const venueLng = venue.lng ?? cityCoords.lng;

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/venues">Venues</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/venues${buildContextQuery({ city: venue.city })}`}>{venue.city}</Link>
        <span aria-hidden="true">/</span>
        <span>{venue.name}</span>
      </nav>

      <div className="detail-photo-hero">
        {photos.length > 1 ? (
          <div className="gallery-grid">
            <button
              ref={heroTriggerRef}
              type="button"
              className="gallery-grid-main"
              onClick={() => setLightboxIndex(0)}
              aria-label={`View photo 1 of ${photos.length} for ${venue.name}`}
            >
              <img src={photos[0]} alt={venue.name} />
            </button>
            {photos.slice(1, 3).map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                className="gallery-grid-tile"
                onClick={() => setLightboxIndex(idx + 1)}
                aria-label={`View photo ${idx + 2} of ${photos.length} for ${venue.name}`}
              >
                <img src={src} alt={`${venue.name} view ${idx + 2}`} />
              </button>
            ))}
          </div>
        ) : (
          <img src={photos[0]} alt={venue.name} />
        )}
        <button
          ref={photos.length <= 1 ? heroTriggerRef : undefined}
          type="button"
          className="gallery-zoom-trigger"
          onClick={() => setLightboxIndex(0)}
          aria-label={`Open photo gallery for ${venue.name}`}
        >
          <Expand size={14} aria-hidden="true" />
          View all photos ({photos.length})
        </button>
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <header className="detail-title-block">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <h1>{venue.name}</h1>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className="favorite-btn"
                  data-active={isFavorited}
                  aria-pressed={isFavorited}
                  onClick={() => toggleFavorite(venue.id)}
                >
                  <Heart size={15} aria-hidden="true" />
                  {isFavorited ? "Saved" : "Save"}
                </button>
                <button
                  type="button"
                  className="share-btn"
                  onClick={() => {
                    void handleShare();
                  }}
                >
                  <Share2 size={15} aria-hidden="true" />
                  {copiedShare ? "Link copied!" : "Share"}
                </button>
              </div>
            </div>
            <p className="detail-subtitle">
              {venue.city} · {getVenueCategoryLabel(venue.category)} · Up to {venue.capacity} guests
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", marginTop: "6px" }}>
              <span className="rating-badge">
                <Star size={14} fill="currentColor" aria-hidden="true" />
                {venue.rating.toFixed(1)} ({venue.reviewCount} reviews)
              </span>
              {venue.verifiedSupplier ? (
                <span className="verified-badge">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Verified supplier
                </span>
              ) : null}
            </div>
            <p className="detail-address">
              <MapPin size={15} aria-hidden="true" />
              <span>{venue.address}</span>
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-action-link"
              >
                Open in Maps
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            </p>
          </header>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="venue-about-title">
            <h2 id="venue-about-title">A space to make your own</h2>
            <p>{venue.description}</p>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="venue-amenities-title">
            <h2 id="venue-amenities-title">What this venue offers</h2>
            <ul className="amenities-list">
              {venue.amenities.map((amenity) => (
                <li key={amenity}>
                  <Check size={16} aria-hidden="true" />
                  <span>{amenity}</span>
                </li>
              ))}
            </ul>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="venue-rules-title">
            <h2 id="venue-rules-title">Policies &amp; house rules</h2>
            <div className="rules-card">
              <p style={{ margin: 0, fontWeight: 600 }}>{venue.cancellationPolicy}</p>
              <ul className="policy-list">
                {venue.houseRules.map((rule) => (
                  <li key={rule}>• {rule}</li>
                ))}
              </ul>
            </div>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="venue-calendar-title">
            <div className="calendar-header-row">
              <div>
                <div className="calendar-nav-row">
                  <button
                    type="button"
                    className="calendar-nav-btn"
                    onClick={handlePrevMonth}
                    disabled={isAtCurrentMonth}
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  <h2 id="venue-calendar-title" className="calendar-month-label">
                    {monthLabel}
                  </h2>
                  <button
                    type="button"
                    className="calendar-nav-btn"
                    onClick={handleNextMonth}
                    aria-label="Next month"
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
                <p className="calendar-caption">
                  Selected: <strong>{formatEventDate(selectedDate)}</strong> ·{" "}
                  {formatPesos(venue.pricePerDayCentavos)} / day
                </p>
              </div>
              <div className="calendar-legend" aria-label="Date legend">
                <span className="legend-item">
                  <span className="legend-dot legend-dot-available" aria-hidden="true" />
                  Available
                </span>
                <span className="legend-item">
                  <span className="legend-dot legend-dot-selected" aria-hidden="true" />
                  Selected
                </span>
                <span className="legend-item">
                  <span className="legend-dot legend-dot-booked" aria-hidden="true" />
                  Booked
                </span>
              </div>
            </div>

            <div className="calendar-grid" role="grid" aria-label={`${monthLabel} availability`}>
              {WEEKDAY_HEADERS.map((wd, idx) => (
                <div key={`${wd}-${idx}`} className="calendar-weekday" role="columnheader">
                  {wd}
                </div>
              ))}
              {Array.from({ length: leadingBlanks }, (_, i) => (
                <div key={`blank-${i}`} className="calendar-blank" aria-hidden="true" />
              ))}
              {monthDays.map((day) => {
                const iso = toIsoDate(calendarMonth.year, calendarMonth.month, day);
                const isBooked = venue.bookedDates.includes(iso);
                const isPast = Boolean(todayIso && iso < todayIso);
                const isDisabled = isBooked || isPast;
                const isSelected = selectedDate === iso;
                return (
                  <button
                    key={iso}
                    ref={(el) => {
                      dayButtonRefs.current[day] = el;
                    }}
                    type="button"
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    aria-label={`${formatEventDate(iso)}${
                      isBooked
                        ? ", unavailable"
                        : isPast
                          ? ", past date"
                          : isSelected
                            ? ", selected"
                            : ", available"
                    }`}
                    className="calendar-day"
                    data-booked={isBooked}
                    data-past={isPast}
                    data-selected={isSelected}
                    onClick={() => handleSelectDate(iso)}
                    onKeyDown={(e) => handleCalendarKeyDown(e, day)}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="venue-location-title">
            <h2 id="venue-location-title">Location in Metro Cebu</h2>
            <div className="location-preview-card" style={{ display: "grid", gap: "12px" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  width: "100%",
                }}
              >
                <div>
                  <strong>{venue.city}</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>{venue.address}</p>
                </div>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="secondary-button-pill"
                >
                  <MapPin size={14} aria-hidden="true" />
                  Open in Maps
                </a>
              </div>
              <div style={{ width: "100%" }}>
                <OsmMap
                  markers={[
                    {
                      id: venue.id,
                      slug: venue.slug,
                      title: venue.name,
                      subtitle: venue.address,
                      priceLabel: formatPesos(venue.pricePerDayCentavos),
                      lat: venueLat,
                      lng: venueLng,
                    },
                  ]}
                  selectedId={venue.id}
                  height={220}
                  initialZoom={14}
                />
              </div>
            </div>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="venue-reviews-title">
            <h2 id="venue-reviews-title">
              Reviews · {venue.rating.toFixed(1)} ({venue.reviewCount})
            </h2>
            <div className="reviews-grid">
              {venue.reviews.map((review) => (
                <article key={review.id} className="review-card">
                  <div className="review-card-head">
                    <strong>{review.author}</strong>
                    <span className="rating-badge">
                      <Star size={13} fill="currentColor" aria-hidden="true" />
                      {review.rating.toFixed(1)} · {review.date}
                    </span>
                  </div>
                  <p>{review.comment}</p>
                </article>
              ))}
            </div>
          </section>

          <hr className="detail-divider" />

          <section className="supplier-card" aria-labelledby="venue-supplier-title">
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
              <h2 id="venue-supplier-title">{venue.supplier.name}</h2>
              {venue.verifiedSupplier ? (
                <span className="verified-badge">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Verified
                </span>
              ) : null}
            </div>
            <p className="supplier-meta">
              <span>{venue.city} · Metro Cebu · </span>
              <a href={`mailto:${venue.supplier.contactEmail}`} className="inline-action-link">
                {venue.supplier.contactEmail}
              </a>
              <button
                type="button"
                className="secondary-button-pill supplier-copy-btn"
                onClick={() => {
                  void handleCopyEmail();
                }}
              >
                <Copy size={13} aria-hidden="true" />
                {copiedEmail ? "Copied!" : "Copy email"}
              </button>
              <button
                ref={quoteTriggerRef}
                type="button"
                className="secondary-button-pill"
                onClick={() => {
                  setQuoteSent(false);
                  setQuoteModalOpen(true);
                }}
              >
                <MessageSquare size={13} aria-hidden="true" />
                Message supplier
              </button>
            </p>
          </section>
        </div>

        <aside ref={bookingRailRef} className="detail-rail" aria-label="Booking form">
          {bookingFormSlot ?? (
            <VenueBookingForm
              venue={venue}
              selectedDate={selectedDate}
              onDateChange={handleSelectDate}
              initialGuestCount={initialGuests}
              status={effectiveStatus}
              onSubmit={handleDefaultSubmit}
            />
          )}
        </aside>
      </div>

      <div className="mobile-sticky-bar">
        <div className="mobile-sticky-price">
          <strong>{formatPesos(venue.pricePerDayCentavos)}</strong>
          <span> / day · {formatEventDate(selectedDate)}</span>
        </div>
        <button type="button" className="primary-button-pill" onClick={handleScrollToBooking}>
          Book now
        </button>
      </div>

      {lightboxIndex !== null ? (
        <div
          className="gallery-lightbox"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLightboxIndex(null);
              heroTriggerRef.current?.focus();
            }
          }}
        >
          <div
            className="gallery-lightbox-content"
            role="dialog"
            aria-modal="true"
            aria-label={`${venue.name} photo ${lightboxIndex + 1} of ${photos.length}`}
          >
            <div className="gallery-lightbox-controls">
              <button
                type="button"
                className="gallery-nav-btn"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + photos.length) % photos.length)
                }
                aria-label="Previous photo"
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <span style={{ color: "#ffffff", fontSize: "0.875rem", fontWeight: 600 }}>
                {venue.name} · {lightboxIndex + 1} / {photos.length}
              </span>
              <button
                type="button"
                className="gallery-nav-btn"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photos.length)}
                aria-label="Next photo"
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>
            <img src={photos[lightboxIndex]} alt={`${venue.name} view ${lightboxIndex + 1}`} />
            {photos.length > 1 ? (
              <div className="gallery-thumbs">
                {photos.map((src, idx) => (
                  <button
                    key={`${src}-thumb-${idx}`}
                    type="button"
                    className="gallery-thumb"
                    data-active={idx === lightboxIndex}
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`Select photo ${idx + 1}`}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            ) : null}
            <button
              ref={lightboxCloseRef}
              type="button"
              className="secondary-button-pill"
              onClick={() => {
                setLightboxIndex(null);
                heroTriggerRef.current?.focus();
              }}
            >
              <X size={16} aria-hidden="true" />
              Close
            </button>
          </div>
        </div>
      ) : null}

      {quoteModalOpen ? (
        <div
          className="modal-scrim"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setQuoteModalOpen(false);
              quoteTriggerRef.current?.focus();
            }
          }}
        >
          <div
            className="modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quote-modal-title"
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 id="quote-modal-title" style={{ margin: 0 }}>
                Message {venue.supplier.name}
              </h2>
              <button
                ref={quoteCloseRef}
                type="button"
                className="calendar-nav-btn"
                onClick={() => {
                  setQuoteModalOpen(false);
                  quoteTriggerRef.current?.focus();
                }}
                aria-label="Close message dialog"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            {quoteSent ? (
              <div className="form-status form-status-success" role="status">
                Message sent to {venue.supplier.name}. They will reply to {quoteEmail}.
              </div>
            ) : (
              <form onSubmit={handleQuoteSubmit} style={{ display: "grid", gap: "12px" }}>
                <div className="form-field">
                  <label htmlFor="quote-name">Your name</label>
                  <input
                    id="quote-name"
                    type="text"
                    required
                    value={quoteName}
                    onChange={(e) => setQuoteName(e.target.value)}
                    placeholder="Marco Reyes"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="quote-email">Email</label>
                  <input
                    id="quote-email"
                    type="email"
                    required
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="marco@company.ph"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="quote-message">Question or request</label>
                  <textarea
                    id="quote-message"
                    rows={3}
                    required
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder={`Ask about ${venue.name} on ${formatEventDate(selectedDate)}`}
                  />
                </div>
                <button type="submit" className="primary-button-full">
                  Send message
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
