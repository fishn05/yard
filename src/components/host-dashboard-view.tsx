"use client";

import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  PauseCircle,
  Pencil,
  PlayCircle,
} from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  DEMO_BOOKINGS_STORAGE_KEY,
  loadDemoBookings,
  STORAGE_SYNC_EVENT,
} from "@/lib/booking-draft";
import { formatDateRange, formatEventDate, formatPesos } from "@/lib/format";
import {
  HOST_EQUIPMENT_KEY,
  HOST_OVERRIDES_KEY,
  HOST_VENUES_KEY,
  mergeHostEquipment,
  mergeHostVenues,
  toggleHostBlockedDate,
  updateHostOverride,
} from "@/lib/host-storage";
import type { HostEquipmentView, HostVenueView } from "@/lib/host-storage";
import type { BookingSummary } from "@/lib/types";

type DashboardTab = "reservations" | "listings" | "calendar";

export interface HostDashboardViewProps {
  initialVenues: ReadonlyArray<HostVenueView>;
  initialEquipment: ReadonlyArray<HostEquipmentView>;
  initialBookings: ReadonlyArray<BookingSummary>;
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

const getHostStorageVersion = (): string => {
  if (typeof window === "undefined") {
    return "ssr";
  }
  try {
    const v = window.sessionStorage.getItem(HOST_VENUES_KEY) ?? "";
    const e = window.sessionStorage.getItem(HOST_EQUIPMENT_KEY) ?? "";
    const o = window.sessionStorage.getItem(HOST_OVERRIDES_KEY) ?? "";
    const b = window.sessionStorage.getItem(DEMO_BOOKINGS_STORAGE_KEY) ?? "";
    return `${v.length}:${e.length}:${o.length}:${b.length}:${o}:${b}`;
  } catch {
    return "err";
  }
};

const getServerStorageVersion = (): string => "ssr";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

interface CalendarMonthData {
  label: string;
  leadingBlanks: number;
  days: Array<{ day: number; iso: string }>;
}

function buildCalendarMonth(year: number, monthIndex: number): CalendarMonthData {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const label = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(firstDay);

  const days: Array<{ day: number; iso: string }> = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    days.push({ day: d, iso });
  }

  return {
    label,
    leadingBlanks: firstDay.getUTCDay(),
    days,
  };
}

export function HostDashboardView({
  initialVenues,
  initialEquipment,
  initialBookings,
}: HostDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("reservations");
  const [serverVenues, setServerVenues] = useState<Array<HostVenueView>>([...initialVenues]);
  const [serverEquipment, setServerEquipment] = useState<Array<HostEquipmentView>>([
    ...initialEquipment,
  ]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRatePesos, setEditRatePesos] = useState("");
  const [editCapacity, setEditCapacity] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [selectedVenueId, setSelectedVenueId] = useState<string>(initialVenues[0]?.id ?? "");
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>({
    year: 2026,
    month: 11, // December 2026
  });

  const storageVersion = useSyncExternalStore(
    subscribeStorage,
    getHostStorageVersion,
    getServerStorageVersion,
  );

  const venues = useMemo(() => {
    if (storageVersion === "ssr") {
      return serverVenues;
    }
    return mergeHostVenues(serverVenues);
  }, [serverVenues, storageVersion]);

  const equipment = useMemo(() => {
    if (storageVersion === "ssr") {
      return serverEquipment;
    }
    return mergeHostEquipment(serverEquipment);
  }, [serverEquipment, storageVersion]);

  const bookings = useMemo(() => {
    if (storageVersion === "ssr" || typeof window === "undefined") {
      return [...initialBookings];
    }
    const localBookings = loadDemoBookings();
    const seen = new Set<string>();
    const merged: Array<BookingSummary> = [];
    for (const item of [...localBookings, ...initialBookings]) {
      if (!seen.has(item.reference)) {
        seen.add(item.reference);
        merged.push(item);
      }
    }
    return merged;
  }, [initialBookings, storageVersion]);

  const activeListingsCount =
    venues.filter((v) => !v.isPaused).length + equipment.filter((e) => !e.isPaused).length;
  const confirmedBookings = bookings.filter((b) => b.status === "confirmed");
  const confirmedRevenueCentavos = confirmedBookings.reduce(
    (sum, b) => sum + b.subtotalCentavos,
    0,
  );

  const handleTogglePause = async (
    listingType: "venue" | "equipment",
    id: string,
    name: string,
    currentlyPaused: boolean,
  ) => {
    const nextPaused = !currentlyPaused;
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/host/listings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingType, isPaused: nextPaused }),
      });
      if (res.ok) {
        if (listingType === "venue") {
          setServerVenues((prev) =>
            prev.map((v) => (v.id === id ? { ...v, isPaused: nextPaused } : v)),
          );
        } else {
          setServerEquipment((prev) =>
            prev.map((e) => (e.id === id ? { ...e, isPaused: nextPaused } : e)),
          );
        }
        setStatusMessage(`${name} is now ${nextPaused ? "paused" : "active"}.`);
        return;
      }
    } catch {
      // Fall back to sessionStorage override
    }

    updateHostOverride(id, { isPaused: nextPaused });
    setStatusMessage(`${name} is now ${nextPaused ? "paused" : "active"}.`);
  };

  const handleSaveEdit = async (
    listingType: "venue" | "equipment",
    id: string,
    name: string,
  ) => {
    const ratePesos = Number.parseInt(editRatePesos, 10);
    const capOrStock = Number.parseInt(editCapacity, 10);
    if (!Number.isFinite(ratePesos) || ratePesos <= 0 || !Number.isFinite(capOrStock) || capOrStock <= 0) {
      setStatusMessage("Please enter valid positive numbers for rate and capacity/stock.");
      return;
    }

    const priceCentavos = ratePesos * 100;
    try {
      const res = await fetch(`/api/host/listings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          listingType === "venue"
            ? { listingType, pricePerDayCentavos: priceCentavos, capacity: capOrStock }
            : { listingType, pricePerUnitCentavos: priceCentavos, quantityTotal: capOrStock },
        ),
      });
      if (res.ok) {
        if (listingType === "venue") {
          setServerVenues((prev) =>
            prev.map((v) =>
              v.id === id
                ? { ...v, pricePerDayCentavos: priceCentavos, capacity: capOrStock }
                : v,
            ),
          );
        } else {
          setServerEquipment((prev) =>
            prev.map((e) =>
              e.id === id
                ? { ...e, pricePerUnitCentavos: priceCentavos, quantityTotal: capOrStock }
                : e,
            ),
          );
        }
        setEditingId(null);
        setStatusMessage(`Updated pricing and capacity for ${name}.`);
        return;
      }
    } catch {
      // Fall back to sessionStorage override
    }

    updateHostOverride(id, { priceCentavos, capacityOrStock: capOrStock });
    setEditingId(null);
    setStatusMessage(`Updated pricing and capacity for ${name}.`);
  };

  const selectedVenue = venues.find((v) => v.id === selectedVenueId) ?? venues[0] ?? null;
  const monthData = buildCalendarMonth(calendarMonth.year, calendarMonth.month);

  const handleToggleDate = async (isoDate: string) => {
    if (!selectedVenue) {
      return;
    }
    const isBlocked = selectedVenue.bookedDates.includes(isoDate);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/host/listings/${encodeURIComponent(selectedVenue.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingType: "venue", toggleBlockedDate: isoDate }),
      });
      if (res.ok) {
        setServerVenues((prev) =>
          prev.map((v) => {
            if (v.id !== selectedVenue.id) {
              return v;
            }
            const nextDates = isBlocked
              ? v.bookedDates.filter((d) => d !== isoDate)
              : [...v.bookedDates, isoDate];
            return { ...v, bookedDates: nextDates, blockedDates: nextDates };
          }),
        );
        setStatusMessage(
          `${formatEventDate(isoDate)} ${isBlocked ? "unblocked" : "blocked"} for ${selectedVenue.name}.`,
        );
        return;
      }
    } catch {
      // Fall back to sessionStorage override
    }

    toggleHostBlockedDate(selectedVenue.id, isoDate, isBlocked);
    setStatusMessage(
      `${formatEventDate(isoDate)} ${isBlocked ? "unblocked" : "blocked"} for ${selectedVenue.name}.`,
    );
  };

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Host dashboard</span>
      </nav>

      <div className="host-subnav" role="navigation" aria-label="Hosting navigation">
        <Link
          href="/host/dashboard"
          className="host-subnav-link"
          data-active="true"
          aria-current="page"
        >
          Dashboard
        </Link>
        <Link href="/host" className="host-subnav-link">
          + Publish listing
        </Link>
      </div>

      <header className="page-heading">
        <p className="eyebrow">YARD HOSTING · METRO CEBU</p>
        <h1>Host Dashboard</h1>
        <p>Track incoming reservations, manage your listings, and block unavailable dates.</p>
      </header>

      <section className="host-stats-grid" aria-label="Hosting summary metrics">
        <article className="host-stat-card">
          <span className="results-muted">Active listings</span>
          <strong>{activeListingsCount}</strong>
        </article>
        <article className="host-stat-card">
          <span className="results-muted">Upcoming reservations</span>
          <strong>{confirmedBookings.length}</strong>
        </article>
        <article className="host-stat-card">
          <span className="results-muted">Confirmed revenue</span>
          <strong>{formatPesos(confirmedRevenueCentavos)}</strong>
        </article>
      </section>

      {statusMessage ? (
        <p className="form-status form-status-success" role="status">
          {statusMessage}
        </p>
      ) : null}

      <div className="bookings-tabs" role="tablist" aria-label="Host dashboard sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reservations"}
          className="bookings-tab"
          data-active={activeTab === "reservations"}
          onClick={() => setActiveTab("reservations")}
        >
          Reservations ({bookings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "listings"}
          className="bookings-tab"
          data-active={activeTab === "listings"}
          onClick={() => setActiveTab("listings")}
        >
          My listings ({venues.length + equipment.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "calendar"}
          className="bookings-tab"
          data-active={activeTab === "calendar"}
          onClick={() => setActiveTab("calendar")}
        >
          Availability calendar
        </button>
      </div>

      {activeTab === "reservations" ? (
        <section className="fade-in-panel" aria-label="Incoming reservations">
          {bookings.length === 0 ? (
            <div className="state-panel">
              <p className="state-title">No reservations yet</p>
              <p className="state-body">Confirmed venue and equipment bookings will appear here.</p>
            </div>
          ) : (
            <div className="bookings-stack">
              {bookings.map((booking) => (
                <article key={booking.reference} className="host-listing-row">
                  <img
                    src={booking.imageUrl}
                    alt={booking.listingName}
                    className="host-listing-media"
                  />
                  <div className="host-listing-meta">
                    <div className="listing-card-title-row">
                      <h3>{booking.listingName}</h3>
                      <span
                        className={`status-pill ${
                          booking.status === "confirmed"
                            ? "status-pill-confirmed"
                            : "status-pill-cancelled"
                        }`}
                      >
                        {booking.status === "confirmed" ? "Confirmed" : "Cancelled"}
                      </span>
                    </div>
                    <p className="listing-card-sub">
                      {booking.reference} · {formatDateRange(booking.eventDate, booking.endDate)} ·{" "}
                      {booking.listingType === "venue"
                        ? `${booking.guestCount ?? 1} guests`
                        : `${booking.quantity} ${booking.unitLabel ?? "unit"}s`}
                    </p>
                    <p className="results-muted">
                      Organizer: {booking.organizerName} ({booking.organizerEmail} ·{" "}
                      {booking.organizerPhone})
                    </p>
                  </div>
                  <div className="host-listing-actions">
                    <strong>{formatPesos(booking.subtotalCentavos)}</strong>
                    <Link
                      href={`/bookings/${booking.reference}`}
                      className="secondary-button-pill"
                    >
                      Details
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : activeTab === "listings" ? (
        <section className="fade-in-panel" aria-label="My listings">
          <div className="bookings-stack">
            {venues.map((venue) => {
              const isPaused = Boolean(venue.isPaused);
              const isEditing = editingId === venue.id;
              return (
                <article key={venue.id} className="host-listing-row">
                  <img src={venue.imageUrl} alt={venue.name} className="host-listing-media" />
                  <div className="host-listing-meta">
                    <div className="listing-card-title-row">
                      <h3>{venue.name}</h3>
                      {isPaused ? (
                        <span className="host-badge-paused">Paused</span>
                      ) : (
                        <span className="status-pill status-pill-confirmed">Active</span>
                      )}
                    </div>
                    <p className="listing-card-sub">
                      Venue · {venue.city} · Up to {venue.capacity} guests
                    </p>
                    <p className="listing-card-price">
                      {formatPesos(venue.pricePerDayCentavos)} / day
                    </p>

                    {isEditing ? (
                      <div className="form-grid-2" style={{ marginTop: "8px" }}>
                        <label className="form-field">
                          <span>Daily rate (₱)</span>
                          <input
                            type="number"
                            min={1}
                            value={editRatePesos}
                            onChange={(e) => setEditRatePesos(e.target.value)}
                          />
                        </label>
                        <label className="form-field">
                          <span>Max capacity</span>
                          <input
                            type="number"
                            min={1}
                            value={editCapacity}
                            onChange={(e) => setEditCapacity(e.target.value)}
                          />
                        </label>
                      </div>
                    ) : null}
                  </div>
                  <div className="host-listing-actions">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          className="primary-button-pill"
                          onClick={() => {
                            void handleSaveEdit("venue", venue.id, venue.name);
                          }}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          className="ghost-pill-button"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="secondary-button-pill"
                          onClick={() => {
                            void handleTogglePause("venue", venue.id, venue.name, isPaused);
                          }}
                        >
                          {isPaused ? (
                            <>
                              <PlayCircle size={15} aria-hidden="true" />
                              <span>Resume</span>
                            </>
                          ) : (
                            <>
                              <PauseCircle size={15} aria-hidden="true" />
                              <span>Pause</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="ghost-pill-button"
                          onClick={() => {
                            setEditingId(venue.id);
                            setEditRatePesos(String(Math.round(venue.pricePerDayCentavos / 100)));
                            setEditCapacity(String(venue.capacity));
                          }}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <Link href={`/venues/${venue.slug}`} className="ghost-pill-button">
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>View listing</span>
                        </Link>
                      </>
                    )}
                  </div>
                </article>
              );
            })}

            {equipment.map((item) => {
              const isPaused = Boolean(item.isPaused);
              const isEditing = editingId === item.id;
              return (
                <article key={item.id} className="host-listing-row">
                  <img src={item.imageUrl} alt={item.name} className="host-listing-media" />
                  <div className="host-listing-meta">
                    <div className="listing-card-title-row">
                      <h3>{item.name}</h3>
                      {isPaused ? (
                        <span className="host-badge-paused">Paused</span>
                      ) : (
                        <span className="status-pill status-pill-confirmed">Active</span>
                      )}
                    </div>
                    <p className="listing-card-sub">
                      Equipment · {item.city} · {item.quantityTotal} {item.unitLabel}s in stock
                    </p>
                    <p className="listing-card-price">
                      {formatPesos(item.pricePerUnitCentavos)} / {item.unitLabel} / day
                    </p>

                    {isEditing ? (
                      <div className="form-grid-2" style={{ marginTop: "8px" }}>
                        <label className="form-field">
                          <span>Daily rate (₱)</span>
                          <input
                            type="number"
                            min={1}
                            value={editRatePesos}
                            onChange={(e) => setEditRatePesos(e.target.value)}
                          />
                        </label>
                        <label className="form-field">
                          <span>Total stock</span>
                          <input
                            type="number"
                            min={1}
                            value={editCapacity}
                            onChange={(e) => setEditCapacity(e.target.value)}
                          />
                        </label>
                      </div>
                    ) : null}
                  </div>
                  <div className="host-listing-actions">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          className="primary-button-pill"
                          onClick={() => {
                            void handleSaveEdit("equipment", item.id, item.name);
                          }}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          className="ghost-pill-button"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="secondary-button-pill"
                          onClick={() => {
                            void handleTogglePause("equipment", item.id, item.name, isPaused);
                          }}
                        >
                          {isPaused ? (
                            <>
                              <PlayCircle size={15} aria-hidden="true" />
                              <span>Resume</span>
                            </>
                          ) : (
                            <>
                              <PauseCircle size={15} aria-hidden="true" />
                              <span>Pause</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="ghost-pill-button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditRatePesos(String(Math.round(item.pricePerUnitCentavos / 100)));
                            setEditCapacity(String(item.quantityTotal));
                          }}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <Link href={`/equipment/${item.slug}`} className="ghost-pill-button">
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>View listing</span>
                        </Link>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="fade-in-panel host-calendar-panel" aria-label="Availability calendar">
          {selectedVenue ? (
            <>
              <div className="form-grid-2">
                <div className="form-field">
                  <span>Select venue</span>
                  <CustomSelect
                    ariaLabel="Select venue for availability calendar"
                    variant="field"
                    value={selectedVenue.id}
                    onChange={setSelectedVenueId}
                    options={venues.map((v) => ({
                      value: v.id,
                      label: `${v.name} (${v.city})`,
                    }))}
                  />
                </div>
                <div className="form-field">
                  <span>Click any date to block or unblock</span>
                  <p className="results-muted">
                    <CalendarDays size={14} aria-hidden="true" /> Currently{" "}
                    {selectedVenue.bookedDates.length} unavailable dates on {selectedVenue.name}.
                  </p>
                </div>
              </div>

              <div className="calendar-nav-row">
                <button
                  type="button"
                  className="calendar-nav-btn"
                  aria-label="Previous month"
                  onClick={() =>
                    setCalendarMonth((prev) =>
                      prev.month === 0
                        ? { year: prev.year - 1, month: 11 }
                        : { year: prev.year, month: prev.month - 1 },
                    )
                  }
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span className="calendar-month-label">{monthData.label}</span>
                <button
                  type="button"
                  className="calendar-nav-btn"
                  aria-label="Next month"
                  onClick={() =>
                    setCalendarMonth((prev) =>
                      prev.month === 11
                        ? { year: prev.year + 1, month: 0 }
                        : { year: prev.year, month: prev.month + 1 },
                    )
                  }
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="calendar-grid" role="grid" aria-label={monthData.label}>
                {WEEKDAYS.map((wd) => (
                  <span key={wd} className="calendar-weekday">
                    {wd}
                  </span>
                ))}
                {Array.from({ length: monthData.leadingBlanks }, (_, idx) => (
                  <span key={`blank-${idx}`} className="calendar-blank" aria-hidden="true" />
                ))}
                {monthData.days.map(({ day, iso }) => {
                  const isBlocked = selectedVenue.bookedDates.includes(iso);
                  return (
                    <button
                      key={iso}
                      type="button"
                      className="calendar-day"
                      data-booked={isBlocked}
                      aria-pressed={isBlocked}
                      aria-label={`${formatEventDate(iso)}: ${isBlocked ? "Blocked, click to unblock" : "Available, click to block"}`}
                      onClick={() => {
                        void handleToggleDate(iso);
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="state-body">No venues available to manage.</p>
          )}
        </section>
      )}
    </main>
  );
}
