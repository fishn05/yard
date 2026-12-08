"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  Heart,
  MessageSquare,
  Share2,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { EquipmentBookingForm, useTodayIsoDate } from "@/components/booking-forms";
import {
  createEquipmentBookingSummary,
  loadFavorites,
  STORAGE_SYNC_EVENT,
  submitBookingWithFallback,
  toggleFavorite,
} from "@/lib/booking-draft";
import { getEquipmentRemainingForDate } from "@/lib/fixtures";
import {
  buildContextQuery,
  formatEventDate,
  formatPesos,
  getEquipmentCategoryLabel,
  isMetroCebuCity,
  pluralizeUnit,
} from "@/lib/format";
import type {
  BookingFormStatus,
  EquipmentBookingPayload,
  EquipmentDetail,
  MetroCebuCity,
} from "@/lib/types";

function addDaysIso(baseIso: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(baseIso);
  if (!match) {
    return baseIso;
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days),
  );
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortChipDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return iso;
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function buildSevenDayStrip(anchorIso: string, todayIso: string): Array<string> {
  const baseIso = anchorIso || todayIso || "2026-12-18";
  const candidateStart = addDaysIso(baseIso, -2);
  const startIso = todayIso && candidateStart < todayIso ? todayIso : candidateStart;
  return Array.from({ length: 7 }, (_, i) => addDaysIso(startIso, i));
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

export interface EquipmentDetailViewProps {
  equipment: EquipmentDetail;
  initialDate?: string | null;
  initialCity?: string | null;
  initialQuantity?: number;
  formStatus?: BookingFormStatus;
  onSubmitBooking?: (payload: EquipmentBookingPayload) => void;
  bookingFormSlot?: ReactNode;
}

export function EquipmentDetailView({
  equipment,
  initialDate,
  initialCity,
  initialQuantity,
  formStatus,
  onSubmitBooking,
  bookingFormSlot,
}: EquipmentDetailViewProps) {
  const router = useRouter();
  const todayIso = useTodayIsoDate();
  const favorites = useSyncExternalStore(
    subscribeStorage,
    getFavoritesSnapshot,
    () => EMPTY_FAVORITES,
  );
  const isFavorited = favorites.includes(equipment.id);
  const photos = equipment.imageUrls.length > 0 ? equipment.imageUrls : [equipment.imageUrl];
  const defaultDate = initialDate ?? "2026-12-18";

  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [selectedCity, setSelectedCity] = useState<MetroCebuCity | "">(
    isMetroCebuCity(initialCity) && equipment.serviceCities.includes(initialCity)
      ? initialCity
      : equipment.serviceCities[0] ?? "Cebu City",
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

  const bookingRailRef = useRef<HTMLElement | null>(null);
  const heroTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement | null>(null);
  const quoteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const quoteCloseRef = useRef<HTMLButtonElement | null>(null);

  const effectiveStatus = formStatus ?? localStatus;
  const availableQuantity = getEquipmentRemainingForDate(equipment, selectedDate);
  const categoryLabel = getEquipmentCategoryLabel(equipment.category);
  const stockStripDates = buildSevenDayStrip(selectedDate, todayIso);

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

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(equipment.supplier.contactEmail);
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

  const handleDefaultSubmit = (payload: EquipmentBookingPayload) => {
    if (onSubmitBooking) {
      onSubmitBooking(payload);
      return;
    }
    setLocalStatus({ kind: "pending" });
    const fallbackSummary = createEquipmentBookingSummary(equipment, payload);
    void submitBookingWithFallback(payload, fallbackSummary).then((result) => {
      if (!result.ok) {
        setLocalStatus({ kind: result.kind, message: result.message });
        return;
      }
      const sp = new URLSearchParams({
        ref: result.booking.reference,
        draft: result.draftKey,
      });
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

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/equipment">Equipment</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/equipment${buildContextQuery({ category: equipment.category })}`}>
          {categoryLabel}
        </Link>
        <span aria-hidden="true">/</span>
        <span>{equipment.name}</span>
      </nav>

      <div className="detail-photo-hero">
        {photos.length > 1 ? (
          <div className="gallery-grid">
            <button
              ref={heroTriggerRef}
              type="button"
              className="gallery-grid-main"
              onClick={() => setLightboxIndex(0)}
              aria-label={`View photo 1 of ${photos.length} for ${equipment.name}`}
            >
              <img src={photos[0]} alt={equipment.name} />
            </button>
            {photos.slice(1, 3).map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                className="gallery-grid-tile"
                onClick={() => setLightboxIndex(idx + 1)}
                aria-label={`View photo ${idx + 2} of ${photos.length} for ${equipment.name}`}
              >
                <img src={src} alt={`${equipment.name} view ${idx + 2}`} />
              </button>
            ))}
          </div>
        ) : (
          <img src={photos[0]} alt={equipment.name} />
        )}
        <button
          ref={photos.length <= 1 ? heroTriggerRef : undefined}
          type="button"
          className="gallery-zoom-trigger"
          onClick={() => setLightboxIndex(0)}
          aria-label={`Open photo gallery for ${equipment.name}`}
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
              <h1>{equipment.name}</h1>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className="favorite-btn"
                  data-active={isFavorited}
                  aria-pressed={isFavorited}
                  onClick={() => toggleFavorite(equipment.id)}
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
              Dispatches from {equipment.city} · Delivery across Metro Cebu
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", marginTop: "6px" }}>
              <span className="rating-badge">
                <Star size={14} fill="currentColor" aria-hidden="true" />
                {equipment.rating.toFixed(1)} ({equipment.reviewCount} reviews)
              </span>
              {equipment.verifiedSupplier ? (
                <span className="verified-badge">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Verified supplier
                </span>
              ) : null}
            </div>
          </header>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-about-title">
            <h2 id="equip-about-title">Ready for your event setup</h2>
            <p>{equipment.description}</p>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-stock-title">
            <h2 id="equip-stock-title">7-day stock preview</h2>
            <p className="specs-note">
              Select a date to preview live remaining inventory and sync with your booking form.
            </p>
            <div className="stock-strip" role="group" aria-label="7-day availability preview">
              {stockStripDates.map((iso) => {
                const remaining =
                  getEquipmentRemainingForDate(equipment, iso) ?? equipment.quantityTotal;
                const isSelected = selectedDate === iso;
                const isLow = remaining < equipment.minOrderQuantity;
                return (
                  <button
                    key={iso}
                    type="button"
                    className="demo-chip stock-strip-chip"
                    data-selected={isSelected}
                    data-low={isLow}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedDate(iso)}
                  >
                    <span className="stock-chip-date">{formatShortChipDate(iso)}</span>
                    <span className="stock-chip-qty">
                      {isLow ? "Unavailable" : `${remaining} left`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-specs-title">
            <h2 id="equip-specs-title">Rental specifications</h2>
            <dl className="specs-grid">
              <div className="spec-item">
                <dt>Unit</dt>
                <dd>Per {equipment.unitLabel}</dd>
              </div>
              <div className="spec-item">
                <dt>Minimum order</dt>
                <dd>
                  {equipment.minOrderQuantity}{" "}
                  {pluralizeUnit(equipment.unitLabel, equipment.minOrderQuantity)}
                </dd>
              </div>
              <div className="spec-item">
                <dt>Available {selectedDate ? formatEventDate(selectedDate) : "total"}</dt>
                <dd>
                  {availableQuantity !== null
                    ? `${availableQuantity} ${pluralizeUnit(equipment.unitLabel, availableQuantity)}`
                    : `${equipment.quantityTotal} ${pluralizeUnit(
                        equipment.unitLabel,
                        equipment.quantityTotal,
                      )}`}
                </dd>
              </div>
              <div className="spec-item">
                <dt>Delivery coverage</dt>
                <dd>{equipment.serviceCities.join(" · ")}</dd>
              </div>
            </dl>
            <p className="specs-note">
              Choose an event date and delivery city before confirming. The available quantity
              reflects bookings for that date.
            </p>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-rules-title">
            <h2 id="equip-rules-title">Policies, delivery &amp; care</h2>
            <div className="rules-card">
              <p style={{ margin: 0, fontWeight: 600 }}>{equipment.cancellationPolicy}</p>
              <ul className="policy-list">
                {equipment.houseRules.map((rule) => (
                  <li key={rule}>• {rule}</li>
                ))}
                {equipment.deliveryFeeByCity ? (
                  <li>
                    • Delivery fees:{" "}
                    {equipment.serviceCities
                      .map((city) => {
                        const fee = equipment.deliveryFeeByCity?.[city];
                        return fee !== undefined ? `${city} (${formatPesos(fee)})` : city;
                      })
                      .join(" · ")}
                  </li>
                ) : null}
              </ul>
            </div>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-reviews-title">
            <h2 id="equip-reviews-title">
              Reviews · {equipment.rating.toFixed(1)} ({equipment.reviewCount})
            </h2>
            <div className="reviews-grid">
              {equipment.reviews.map((review) => (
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

          <section className="supplier-card" aria-labelledby="equip-supplier-title">
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
              <h2 id="equip-supplier-title">{equipment.supplier.name}</h2>
              {equipment.verifiedSupplier ? (
                <span className="verified-badge">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Verified
                </span>
              ) : null}
            </div>
            <p className="supplier-meta">
              <span>{equipment.city} dispatch hub · </span>
              <a href={`mailto:${equipment.supplier.contactEmail}`} className="inline-action-link">
                {equipment.supplier.contactEmail}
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
                Request quote
              </button>
            </p>
          </section>
        </div>

        <aside ref={bookingRailRef} className="detail-rail" aria-label="Equipment booking form">
          {bookingFormSlot ?? (
            <EquipmentBookingForm
              equipment={equipment}
              selectedDate={selectedDate}
              availableQuantity={availableQuantity}
              initialDeliveryCity={selectedCity}
              initialQuantity={initialQuantity}
              status={effectiveStatus}
              onDateChange={setSelectedDate}
              onDeliveryCityChange={setSelectedCity}
              onSubmit={handleDefaultSubmit}
            />
          )}
        </aside>
      </div>

      <div className="mobile-sticky-bar">
        <div className="mobile-sticky-price">
          <strong>{formatPesos(equipment.pricePerUnitCentavos)}</strong>
          <span>
            {" "}
            / {equipment.unitLabel} · {formatEventDate(selectedDate)}
          </span>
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
            aria-label={`${equipment.name} photo ${lightboxIndex + 1} of ${photos.length}`}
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
                {equipment.name} · {lightboxIndex + 1} / {photos.length}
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
            <img src={photos[lightboxIndex]} alt={`${equipment.name} view ${lightboxIndex + 1}`} />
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
            aria-labelledby="equip-quote-modal-title"
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 id="equip-quote-modal-title" style={{ margin: 0 }}>
                Message {equipment.supplier.name}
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
                Quote request sent to {equipment.supplier.name} (demo). They will reply to{" "}
                {quoteEmail}.
              </div>
            ) : (
              <form onSubmit={handleQuoteSubmit} style={{ display: "grid", gap: "12px" }}>
                <div className="form-field">
                  <label htmlFor="equip-quote-name">Your name</label>
                  <input
                    id="equip-quote-name"
                    type="text"
                    required
                    value={quoteName}
                    onChange={(e) => setQuoteName(e.target.value)}
                    placeholder="Marco Reyes"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="equip-quote-email">Email</label>
                  <input
                    id="equip-quote-email"
                    type="email"
                    required
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="marco@company.ph"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="equip-quote-message">Question or request</label>
                  <textarea
                    id="equip-quote-message"
                    rows={3}
                    required
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder={`Ask about ${equipment.name} for ${formatEventDate(selectedDate)}`}
                  />
                </div>
                <button type="submit" className="primary-button-full">
                  Send request
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
