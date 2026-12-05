"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, MapPin } from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { VenueBookingForm } from "@/components/booking-forms";
import {
  buildContextQuery,
  formatEventDate,
  formatPesos,
  getVenueCategoryLabel,
} from "@/lib/format";
import type { BookingFormStatus, VenueBookingPayload, VenueDetail } from "@/lib/types";

const DECEMBER_2026_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const WEEKDAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"] as const;
const DEC_2026_LEADING_BLANKS = 1;

function toDec2026Iso(day: number): string {
  return `2026-12-${String(day).padStart(2, "0")}`;
}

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
  const defaultOpenDate =
    initialDate && !venue.bookedDates.includes(initialDate)
      ? initialDate
      : !venue.bookedDates.includes("2026-12-18")
        ? "2026-12-18"
        : "2026-12-21";

  const [selectedDate, setSelectedDate] = useState(defaultOpenDate);
  const [localStatus, setLocalStatus] = useState<BookingFormStatus>({ kind: "idle" });
  const dayButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const effectiveStatus = formStatus ?? localStatus;

  const handleSelectDate = (isoDate: string) => {
    if (venue.bookedDates.includes(isoDate)) {
      return;
    }
    setSelectedDate(isoDate);
    onDateSelect?.(isoDate);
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
    if (targetDay >= 1 && targetDay <= 31) {
      dayButtonRefs.current[targetDay]?.focus();
    }
  };

  const handleDefaultSubmit = (payload: VenueBookingPayload) => {
    if (onSubmitBooking) {
      onSubmitBooking(payload);
      return;
    }
    setLocalStatus({ kind: "pending" });
    const confirmationQuery = buildContextQuery({
      date: payload.eventDate,
      city: venue.city,
      flow: flow === "both" ? "both" : null,
      guests: payload.guestCount,
    });
    router.push(`/bookings/YRD-DEMO-V001${confirmationQuery}`);
  };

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
        <img src={venue.imageUrl} alt={venue.name} />
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <header className="detail-title-block">
            <h1>{venue.name}</h1>
            <p className="detail-subtitle">
              {venue.city} · {getVenueCategoryLabel(venue.category)} · Up to {venue.capacity} guests
            </p>
            <p className="detail-address">
              <MapPin size={15} aria-hidden="true" />
              <span>{venue.address}</span>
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

          <section className="detail-section" aria-labelledby="venue-calendar-title">
            <div className="calendar-header-row">
              <div>
                <h2 id="venue-calendar-title">December 2026</h2>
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

            <div className="calendar-grid" role="grid" aria-label="December 2026 availability">
              {WEEKDAY_HEADERS.map((wd, idx) => (
                <div key={`${wd}-${idx}`} className="calendar-weekday" role="columnheader">
                  {wd}
                </div>
              ))}
              {Array.from({ length: DEC_2026_LEADING_BLANKS }, (_, i) => (
                <div key={`blank-${i}`} className="calendar-blank" aria-hidden="true" />
              ))}
              {DECEMBER_2026_DAYS.map((day) => {
                const iso = toDec2026Iso(day);
                const isBooked = venue.bookedDates.includes(iso);
                const isSelected = selectedDate === iso;
                return (
                  <button
                    key={iso}
                    ref={(el) => {
                      dayButtonRefs.current[day] = el;
                    }}
                    type="button"
                    disabled={isBooked}
                    aria-pressed={isSelected}
                    aria-label={`${formatEventDate(iso)}${isBooked ? ", unavailable" : isSelected ? ", selected" : ", available"}`}
                    className="calendar-day"
                    data-booked={isBooked}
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

          <section className="supplier-card" aria-labelledby="venue-supplier-title">
            <h2 id="venue-supplier-title">{venue.supplier.name}</h2>
            <p>
              {venue.city} · Metro Cebu · {venue.supplier.contactEmail}
            </p>
          </section>
        </div>

        <aside className="detail-rail" aria-label="Booking form">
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
    </main>
  );
}
