import Link from "next/link";
import { buildContextQuery, formatEventDate, formatPesos, pluralizeUnit } from "@/lib/format";
import type { BookingSummary } from "@/lib/types";

export interface BookingConfirmationViewProps {
  booking: BookingSummary;
  flow?: string | null;
}

export function BookingConfirmationView({ booking, flow }: BookingConfirmationViewProps) {
  const isVenue = booking.listingType === "venue";
  const isCancelled = booking.status === "cancelled";

  const statusBadge = isCancelled ? "BOOKING CANCELLED" : "BOOKING CONFIRMED";
  const heading = isCancelled
    ? isVenue
      ? "This venue booking was cancelled."
      : "This equipment booking was cancelled."
    : isVenue
      ? "Your space is booked."
      : "Your equipment is booked.";

  const subheading = isCancelled
    ? isVenue
      ? "The venue has been released and is available again for this date."
      : "The reserved equipment units have been released back to stock."
    : "Your event is taking shape. Keep this reference for your booking.";

  const equipmentHandoffHref = `/equipment${buildContextQuery({
    date: booking.eventDate,
    city: booking.city,
    flow: "both",
  })}`;

  const bookMoreHref = `/equipment${buildContextQuery({
    date: booking.eventDate,
    city: booking.deliveryCity ?? booking.city,
  })}`;

  return (
    <main id="main-content" className="page-shell container">
      <div className="confirmation-shell">
        <header className="confirmation-header">
          <span
            className={`status-pill ${isCancelled ? "status-pill-cancelled" : "status-pill-confirmed"}`}
          >
            {statusBadge}
          </span>
          <h1>{heading}</h1>
          <p>{subheading}</p>
        </header>

        <section className="confirmation-card" aria-labelledby="conf-listing-title">
          <div className="confirmation-card-top">
            <div>
              <h2 id="conf-listing-title">{booking.listingName}</h2>
              <p className="confirmation-ref">{booking.reference}</p>
            </div>
            <Link
              href={
                isVenue
                  ? `/venues/${booking.listingSlug}`
                  : `/equipment/${booking.listingSlug}`
              }
              className="secondary-button-pill"
            >
              View listing
            </Link>
          </div>

          <dl className="confirmation-details-grid">
            <div>
              <dt>Event date</dt>
              <dd>{formatEventDate(booking.eventDate)}</dd>
            </div>
            <div>
              <dt>{isVenue ? "Venue city" : "Delivery city"}</dt>
              <dd>{isVenue ? booking.city : booking.deliveryCity ?? booking.city}</dd>
            </div>
            <div>
              <dt>{isVenue ? "Guests" : "Quantity"}</dt>
              <dd>
                {isVenue
                  ? `${booking.guestCount ?? 1} guests`
                  : `${booking.quantity} ${pluralizeUnit(
                      booking.unitLabel ?? "unit",
                      booking.quantity,
                    )}`}
              </dd>
            </div>
            <div>
              <dt>Organizer</dt>
              <dd>
                {booking.organizerName}
                {booking.organizerCompany ? ` · ${booking.organizerCompany}` : ""}
              </dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {booking.organizerEmail} · {booking.organizerPhone}
              </dd>
            </div>
            {booking.notes ? (
              <div>
                <dt>Notes</dt>
                <dd>{booking.notes}</dd>
              </div>
            ) : null}
          </dl>

          <hr className="detail-divider" />

          <div className="fee-breakdown" aria-label="Booking totals">
            <div className="fee-row">
              <span>Rental subtotal</span>
              <span>{formatPesos(booking.subtotalCentavos)}</span>
            </div>
            <div className="fee-row">
              <span>Platform fee · 10%</span>
              <span>{formatPesos(booking.commissionCentavos)}</span>
            </div>
            <div className="fee-row fee-row-total">
              <span>Booking total</span>
              <span>{formatPesos(booking.totalCentavos)}</span>
            </div>
          </div>

          <p className="booking-demo-note">No payment was collected for this demo booking.</p>
        </section>

        {!isCancelled ? (
          isVenue ? (
            <section className="confirmation-next-card" aria-labelledby="conf-next-title">
              <p className="eyebrow">NEED EQUIPMENT TOO?</p>
              <h2 id="conf-next-title">
                {flow === "both" ? "Next: make it event-ready." : "Now, make it event-ready."}
              </h2>
              <p>Browse chairs, tents, sound and lighting for your date and city.</p>
              <div className="confirmation-next-actions">
                <Link href={equipmentHandoffHref} className="primary-button-pill">
                  Browse equipment
                </Link>
                <span className="confirmation-hint">
                  Your date and city stay editable in search.
                </span>
              </div>
            </section>
          ) : (
            <section className="confirmation-next-card" aria-labelledby="conf-more-title">
              <p className="eyebrow">KEEP PLANNING</p>
              <h2 id="conf-more-title">Add the finishing touches.</h2>
              <p>
                Browse more rental items for the same event. Each item is booked separately.
              </p>
              <div className="confirmation-next-actions">
                <Link href={bookMoreHref} className="primary-button-pill">
                  Book more equipment
                </Link>
                <span className="confirmation-hint">
                  Your date and city stay editable in search.
                </span>
              </div>
            </section>
          )
        ) : null}

        <div className="confirmation-footer-row">
          <Link href="/bookings" className="secondary-button-pill">
            View my bookings
          </Link>
          {isVenue && !isCancelled ? (
            <span className="confirmation-hint">Only needed a venue? You’re all set.</span>
          ) : null}
        </div>
      </div>
    </main>
  );
}
