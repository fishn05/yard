"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CancelBookingDialog, ModifyBookingDialog } from "@/components/cancel-booking-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  loadDemoBookings,
  saveDemoBooking,
  STORAGE_SYNC_EVENT,
  updateDemoBooking,
  updateDemoBookingStatus,
} from "@/lib/booking-draft";
import {
  calculateRentalDays,
  formatDateRange,
  formatPesos,
  pluralizeUnit,
} from "@/lib/format";
import type { AsyncViewState, BookingSummary, CancelDialogState } from "@/lib/types";

export type BookingTab = "all" | "confirmed" | "cancelled";
export type BookingSort = "upcoming" | "recent";

export interface BookingsListViewProps {
  bookings: ReadonlyArray<BookingSummary>;
  initialTab?: BookingTab;
  viewState?: AsyncViewState<ReadonlyArray<BookingSummary>>;
  cancelDialogState?: CancelDialogState;
  onTabChange?: (tab: BookingTab) => void;
  onCancelBooking?: (reference: string) => Promise<void> | void;
}

const TABS: ReadonlyArray<{ id: BookingTab; label: string }> = [
  { id: "all", label: "All bookings" },
  { id: "confirmed", label: "Confirmed" },
  { id: "cancelled", label: "Cancelled" },
];

const CANCELLED_REFS_KEY = "yard:cancelled-refs";

let storageRevision = 1;

function subscribeToStorage(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleUpdate = () => {
    storageRevision += 1;
    callback();
  };
  window.addEventListener(STORAGE_SYNC_EVENT, handleUpdate);
  window.addEventListener("storage", handleUpdate);
  return () => {
    window.removeEventListener(STORAGE_SYNC_EVENT, handleUpdate);
    window.removeEventListener("storage", handleUpdate);
  };
}

function getStorageRevision(): number {
  return storageRevision;
}

function loadCancelledRefs(): Set<string> {
  if (typeof window === "undefined" || window.sessionStorage === undefined) {
    return new Set();
  }
  try {
    const raw = window.sessionStorage.getItem(CANCELLED_REFS_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(parsed.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set();
  }
}

function saveCancelledRef(reference: string): void {
  if (typeof window === "undefined" || window.sessionStorage === undefined) {
    return;
  }
  try {
    const existing = loadCancelledRefs();
    existing.add(reference);
    window.sessionStorage.setItem(CANCELLED_REFS_KEY, JSON.stringify(Array.from(existing)));
  } catch {
    // Ignore storage errors in demo mode
  }
}

export function BookingsListView({
  bookings: initialBookings,
  initialTab = "all",
  viewState,
  cancelDialogState,
  onTabChange,
  onCancelBooking,
}: BookingsListViewProps) {
  const router = useRouter();
  const revision = useSyncExternalStore(
    subscribeToStorage,
    getStorageRevision,
    () => 0,
  );
  const [cancelledRefsInSession, setCancelledRefsInSession] = useState<ReadonlyArray<string>>([]);
  const [activeTab, setActiveTab] = useState<BookingTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<BookingSort>("upcoming");
  const [localDialogState, setLocalDialogState] = useState<CancelDialogState>({ kind: "closed" });
  const [modifyTarget, setModifyTarget] = useState<BookingSummary | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [findRef, setFindRef] = useState("");
  const [findEmail, setFindEmail] = useState("");
  const [findError, setFindError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const findTriggerRef = useRef<HTMLButtonElement | null>(null);
  const findRefInputRef = useRef<HTMLInputElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!findOpen) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      findRefInputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [findOpen]);

  const bookings = useMemo<ReadonlyArray<BookingSummary>>(() => {
    const demoBookings = revision > 0 ? loadDemoBookings() : [];
    const cancelledRefs = revision > 0 ? loadCancelledRefs() : new Set<string>();
    for (const ref of cancelledRefsInSession) {
      cancelledRefs.add(ref);
    }

    const mergedByRef = new Map<string, BookingSummary>();
    for (const demo of demoBookings) {
      mergedByRef.set(
        demo.reference,
        cancelledRefs.has(demo.reference) ? { ...demo, status: "cancelled" } : demo,
      );
    }
    for (const base of initialBookings) {
      if (!mergedByRef.has(base.reference)) {
        mergedByRef.set(
          base.reference,
          cancelledRefs.has(base.reference) ? { ...base, status: "cancelled" } : base,
        );
      }
    }

    return Array.from(mergedByRef.values());
  }, [initialBookings, cancelledRefsInSession, revision]);

  const effectiveDialogState = cancelDialogState ?? localDialogState;

  const tabCounts = useMemo(() => {
    let confirmed = 0;
    let cancelled = 0;
    for (const booking of bookings) {
      if (booking.status === "confirmed") {
        confirmed += 1;
      } else {
        cancelled += 1;
      }
    }
    return {
      all: bookings.length,
      confirmed,
      cancelled,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const matching = bookings.filter((b) => {
      if (activeTab !== "all" && b.status !== activeTab) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        b.reference.toLowerCase().includes(normalizedQuery) ||
        b.listingName.toLowerCase().includes(normalizedQuery)
      );
    });

    return [...matching].sort((a, b) => {
      if (sortBy === "recent") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return a.eventDate.localeCompare(b.eventDate) || b.createdAt.localeCompare(a.createdAt);
    });
  }, [bookings, activeTab, searchQuery, sortBy]);

  const resolvedState: AsyncViewState<ReadonlyArray<BookingSummary>> =
    viewState ??
    (filteredBookings.length === 0 ? { kind: "empty" } : { kind: "ready", data: filteredBookings });

  const handleTabSelect = (tab: BookingTab) => {
    setActiveTab(tab);
    setBannerMessage(null);
    onTabChange?.(tab);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    handleTabSelect(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleConfirmCancel = async (reference: string) => {
    if (localDialogState.kind === "pending") {
      return;
    }
    const target = bookings.find((b) => b.reference === reference);
    if (!target) {
      return;
    }
    setLocalDialogState({ kind: "pending", booking: target });
    try {
      await onCancelBooking?.(reference);
      updateDemoBookingStatus(reference, "cancelled");
      saveCancelledRef(reference);
      setCancelledRefsInSession((prev) => (prev.includes(reference) ? prev : [...prev, reference]));
      setLocalDialogState({ kind: "closed" });
      setBannerMessage(
        `${target.listingName} (${target.reference}) was cancelled and availability was restored.`,
      );
      triggerRef.current?.focus();
    } catch (error) {
      setLocalDialogState({
        kind: "error",
        booking: target,
        message: error instanceof Error ? error.message : "Unable to cancel booking right now.",
      });
    }
  };

  const handleDismissDialog = () => {
    setLocalDialogState({ kind: "closed" });
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  const handleSaveModify = (reference: string, patch: Partial<BookingSummary>) => {
    const target = bookings.find((b) => b.reference === reference);
    if (!target) {
      setModifyTarget(null);
      return;
    }
    const updated = updateDemoBooking(reference, patch);
    if (!updated) {
      saveDemoBooking({ ...target, ...patch });
    }
    setModifyTarget(null);
    setBannerMessage(`${target.listingName} (${target.reference}) was updated.`);
  };

  const handleFindSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedRef = findRef.trim().toUpperCase();
    const normalizedEmail = findEmail.trim().toLowerCase();
    if (!normalizedRef || !normalizedEmail) {
      setFindError("Enter both your booking reference and organizer email.");
      return;
    }
    const match = bookings.find(
      (b) =>
        b.reference.trim().toUpperCase() === normalizedRef &&
        b.organizerEmail.trim().toLowerCase() === normalizedEmail,
    );
    if (!match) {
      setFindError("No booking found matching that reference and email.");
      return;
    }
    setFindError(null);
    setFindOpen(false);
    router.push(`/bookings/${match.reference}?status=${match.status}`);
  };

  const handleCloseFind = () => {
    setFindOpen(false);
    setFindError(null);
    window.requestAnimationFrame(() => {
      findTriggerRef.current?.focus();
    });
  };

  const hasSearchQuery = searchQuery.trim().length > 0;

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>My bookings</span>
      </nav>

      <header
        className="page-heading"
        style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "12px" }}
      >
        <div>
          <h1>My bookings</h1>
          <p>Keep track of the spaces and equipment for your events.</p>
        </div>
        <button
          ref={findTriggerRef}
          type="button"
          className="secondary-button-pill"
          onClick={() => {
            setFindError(null);
            setFindOpen(true);
          }}
        >
          <Search size={15} aria-hidden="true" />
          Find a booking
        </button>
      </header>

      <div className="bookings-tabs" role="tablist" aria-label="Filter bookings by status">
        {TABS.map((tab, index) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className="bookings-tab"
              data-active={selected}
              onClick={() => handleTabSelect(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label} ({tabCounts[tab.id]})
            </button>
          );
        })}
      </div>

      <div className="list-toolbar" role="search" aria-label="Search and sort bookings">
        <div style={{ position: "relative", flex: "1 1 260px", display: "flex", alignItems: "center" }}>
          <Search
            size={16}
            aria-hidden="true"
            style={{ position: "absolute", left: "14px", color: "var(--ds-color-muted)", pointerEvents: "none" }}
          />
          <input
            id="bookings-search-input"
            type="search"
            className="list-search-input"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by reference or listing name"
            aria-label="Search bookings by reference or listing name"
            style={{ width: "100%", paddingLeft: "38px" }}
          />
        </div>
        <CustomSelect
          id="bookings-sort-select"
          variant="toolbar"
          ariaLabel="Sort bookings"
          value={sortBy}
          onChange={(value) => setSortBy(value === "recent" ? "recent" : "upcoming")}
          options={[
            { value: "upcoming", label: "Upcoming first" },
            { value: "recent", label: "Most recent" },
          ]}
        />
      </div>

      {bannerMessage ? (
        <div
          className="form-status form-status-success"
          role="status"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}
        >
          <span>{bannerMessage}</span>
          <button
            type="button"
            className="banner-dismiss-btn"
            aria-label="Dismiss message"
            onClick={() => setBannerMessage(null)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {resolvedState.kind === "loading" ? (
        <section
          className="skeleton-grid"
          aria-busy="true"
          aria-live="polite"
          aria-label="Loading bookings"
        >
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton-card" aria-hidden="true">
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line" />
            </div>
          ))}
        </section>
      ) : resolvedState.kind === "error" ? (
        <section className="state-panel state-panel-error" role="alert">
          <p className="state-title">Unable to load bookings right now</p>
          <p className="state-body">{resolvedState.message}</p>
        </section>
      ) : resolvedState.kind === "empty" ? (
        <section className="state-panel" aria-live="polite">
          <span className="empty-icon">
            <CalendarDays size={24} aria-hidden="true" />
          </span>
          <h2>
            {hasSearchQuery
              ? `No bookings match “${searchQuery.trim()}”`
              : activeTab === "all"
                ? "No bookings yet"
                : activeTab === "confirmed"
                  ? "No confirmed bookings"
                  : "No cancelled bookings"}
          </h2>
          <p>
            {hasSearchQuery
              ? "Try another reference code or listing name, or clear your search filter."
              : "When you reserve a venue or rental equipment, your booking details and reference code will appear here."}
          </p>
          <div className="state-actions">
            {hasSearchQuery ? (
              <button
                type="button"
                className="primary-button-pill"
                onClick={() => setSearchQuery("")}
              >
                Clear search
              </button>
            ) : (
              <>
                <Link href="/venues" className="primary-button-pill">
                  Browse venues
                </Link>
                <Link href="/equipment" className="secondary-button-pill">
                  Browse equipment
                </Link>
              </>
            )}
          </div>
        </section>
      ) : (
        <div className="bookings-list" aria-label="Reservations">
          {resolvedState.data.map((booking) => {
            const isVenue = booking.listingType === "venue";
            const isConfirmed = booking.status === "confirmed";
            const daysCount =
              booking.daysCount ?? calculateRentalDays(booking.eventDate, booking.endDate);
            const dateDisplay = formatDateRange(booking.eventDate, booking.endDate);
            const daysSuffix = daysCount > 1 ? ` (${daysCount} days)` : "";
            const isCartBundle = Boolean(booking.cartItems && booking.cartItems.length > 0);
            const detailSummary = isVenue
              ? `${dateDisplay}${daysSuffix} · ${booking.city} · ${booking.guestCount ?? 1} guests`
              : isCartBundle && booking.cartItems
                ? `${dateDisplay}${daysSuffix} · ${booking.deliveryCity ?? booking.city} · ${booking.cartItems.length} bundled items (${booking.quantity} units)`
                : `${dateDisplay}${daysSuffix} · ${booking.deliveryCity ?? booking.city} · ${booking.quantity} ${pluralizeUnit(
                    booking.unitLabel ?? "unit",
                    booking.quantity,
                  )}`;

            return (
              <article key={booking.reference} className="booking-row-card">
                <div className="booking-row-media">
                  <img src={booking.imageUrl} alt={booking.listingName} />
                </div>

                <div className="booking-row-info">
                  <div className="booking-row-top">
                    <span
                      className={`status-pill ${
                        isConfirmed ? "status-pill-confirmed" : "status-pill-cancelled"
                      }`}
                    >
                      {isConfirmed ? "CONFIRMED" : "CANCELLED"}
                    </span>
                    <span className="booking-row-ref">{booking.reference}</span>
                  </div>
                  <h2>{booking.listingName}</h2>
                  <p className="booking-row-meta">{detailSummary}</p>
                </div>

                <div className="booking-row-actions">
                  <p className="booking-row-total">{formatPesos(booking.totalCentavos)}</p>
                  <div className="booking-row-buttons">
                    <Link
                      href={`/bookings/${booking.reference}?status=${booking.status}`}
                      className="secondary-button-pill"
                    >
                      View details
                    </Link>
                    {isConfirmed ? (
                      <>
                        <button
                          type="button"
                          className="secondary-button-pill"
                          onClick={(event) => {
                            triggerRef.current = event.currentTarget;
                            setModifyTarget(booking);
                          }}
                        >
                          Modify
                        </button>
                        <button
                          type="button"
                          className="danger-outline-pill"
                          onClick={(event) => {
                            triggerRef.current = event.currentTarget;
                            setLocalDialogState({ kind: "confirming", booking });
                          }}
                        >
                          Cancel booking
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="bookings-browse-footer">
        <Link href="/venues" className="secondary-button-pill">
          Browse venues
        </Link>
        <Link href="/equipment" className="secondary-button-pill">
          Browse equipment
        </Link>
      </div>

      <CancelBookingDialog
        state={effectiveDialogState}
        onConfirm={(ref) => {
          void handleConfirmCancel(ref);
        }}
        onDismiss={handleDismissDialog}
      />

      <ModifyBookingDialog
        booking={modifyTarget}
        onSave={handleSaveModify}
        onDismiss={() => setModifyTarget(null)}
      />

      {findOpen ? (
        <div
          className="modal-scrim"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseFind();
            }
          }}
        >
          <div
            className="modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="find-booking-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                handleCloseFind();
              }
            }}
          >
            <h2 id="find-booking-title">Find a booking</h2>
            <p className="modal-description">
              Enter your booking reference and organizer email to open your reservation details.
            </p>
            <form onSubmit={handleFindSubmit} className="booking-form" style={{ marginTop: "8px" }}>
              <label className="booking-field">
                <span>Booking reference</span>
                <input
                  ref={findRefInputRef}
                  type="text"
                  value={findRef}
                  onChange={(e) => setFindRef(e.target.value)}
                  placeholder="e.g. YRD-DEMO-V001"
                  required
                />
              </label>
              <label className="booking-field">
                <span>Organizer email</span>
                <input
                  type="email"
                  value={findEmail}
                  onChange={(e) => setFindEmail(e.target.value)}
                  placeholder="e.g. marco@cebuops.ph"
                  required
                />
              </label>
              {findError ? (
                <div className="form-status form-status-error" role="alert">
                  {findError}
                </div>
              ) : null}
              <div className="modal-actions">
                <button type="button" className="secondary-button-pill" onClick={handleCloseFind}>
                  Close
                </button>
                <button type="submit" className="primary-button-pill">
                  Find booking
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}
