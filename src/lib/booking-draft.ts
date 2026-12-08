import { calculateCommissionCentavos, calculateRentalDays } from "@/lib/format";
import type {
  BookingStatus,
  BookingSubmissionPayload,
  BookingSummary,
  CartItem,
  EquipmentBookingPayload,
  EquipmentDetail,
  OrganizerProfile,
  VenueBookingPayload,
  VenueDetail,
} from "@/lib/types";

export const DEMO_BOOKINGS_STORAGE_KEY = "yard:demo-bookings";
export const BOOKING_DRAFT_PREFIX = "yard:booking-draft:";
export const PLAN_BOTH_ITINERARY_KEY = "yard:plan-both-venue";
export const ORGANIZER_PROFILE_KEY = "yard:organizer-profile";
export const FAVORITES_STORAGE_KEY = "yard:favorites";
export const CART_STORAGE_KEY = "yard:equipment-cart";
export const STORAGE_SYNC_EVENT = "yard:storage-update";

function isBrowser(): boolean {
  return typeof window !== "undefined" && window.sessionStorage !== undefined;
}

function notifyStorageChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
  }
}

export function generateDemoReference(kind: "venue" | "equipment"): string {
  const prefix = kind === "venue" ? "V" : "E";
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `YRD-${prefix}${stamp}${rand}`;
}

export function createVenueBookingSummary(
  venue: VenueDetail,
  payload: VenueBookingPayload,
  reference = generateDemoReference("venue"),
): BookingSummary {
  const daysCount =
    payload.daysCount ?? calculateRentalDays(payload.eventDate, payload.endDate);
  const subtotalCentavos = venue.pricePerDayCentavos * daysCount;
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  return {
    reference,
    listingType: "venue",
    listingId: venue.id,
    listingSlug: venue.slug,
    listingName: venue.name,
    imageUrl: venue.imageUrl,
    city: venue.city,
    eventDate: payload.eventDate,
    endDate: payload.endDate && payload.endDate > payload.eventDate ? payload.endDate : undefined,
    daysCount: daysCount > 1 ? daysCount : undefined,
    quantity: 1,
    guestCount: payload.guestCount,
    deliveryCity: null,
    organizerName: payload.organizerName,
    organizerEmail: payload.organizerEmail,
    organizerPhone: payload.organizerPhone,
    organizerCompany: payload.organizerCompany ?? null,
    notes: payload.notes ?? null,
    status: "confirmed",
    subtotalCentavos,
    commissionCentavos,
    totalCentavos: subtotalCentavos + commissionCentavos,
    createdAt: new Date().toISOString(),
  };
}

export function createEquipmentBookingSummary(
  equipment: EquipmentDetail,
  payload: EquipmentBookingPayload,
  reference = generateDemoReference("equipment"),
): BookingSummary {
  const daysCount =
    payload.daysCount ?? calculateRentalDays(payload.eventDate, payload.endDate);
  const subtotalCentavos = payload.quantity * equipment.pricePerUnitCentavos * daysCount;
  const deliveryFeeCentavos =
    payload.deliveryFeeCentavos ?? equipment.deliveryFeeByCity?.[payload.deliveryCity] ?? 0;
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  return {
    reference,
    listingType: "equipment",
    listingId: equipment.id,
    listingSlug: equipment.slug,
    listingName: equipment.name,
    imageUrl: equipment.imageUrl,
    city: equipment.city,
    eventDate: payload.eventDate,
    endDate: payload.endDate && payload.endDate > payload.eventDate ? payload.endDate : undefined,
    daysCount: daysCount > 1 ? daysCount : undefined,
    quantity: payload.quantity,
    unitLabel: equipment.unitLabel,
    guestCount: null,
    deliveryCity: payload.deliveryCity,
    deliveryFeeCentavos: deliveryFeeCentavos > 0 ? deliveryFeeCentavos : undefined,
    organizerName: payload.organizerName,
    organizerEmail: payload.organizerEmail,
    organizerPhone: payload.organizerPhone,
    organizerCompany: payload.organizerCompany ?? null,
    notes: payload.notes ?? null,
    status: "confirmed",
    subtotalCentavos,
    commissionCentavos,
    totalCentavos: subtotalCentavos + deliveryFeeCentavos + commissionCentavos,
    createdAt: new Date().toISOString(),
  };
}

function isBookingSummary(value: unknown): value is BookingSummary {
  if (!value || typeof value !== "object") {
    return false;
  }
  return (
    "reference" in value &&
    typeof value.reference === "string" &&
    "listingType" in value &&
    (value.listingType === "venue" || value.listingType === "equipment") &&
    "listingName" in value &&
    typeof value.listingName === "string" &&
    "eventDate" in value &&
    typeof value.eventDate === "string"
  );
}

export function loadDemoBookings(): Array<BookingSummary> {
  if (!isBrowser()) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(DEMO_BOOKINGS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isBookingSummary);
  } catch {
    return [];
  }
}

export function saveDemoBooking(
  booking: BookingSummary,
  options?: { flow?: string | null },
): string {
  if (!isBrowser()) {
    return booking.reference;
  }
  try {
    window.sessionStorage.setItem(
      `${BOOKING_DRAFT_PREFIX}${booking.reference}`,
      JSON.stringify(booking),
    );
    const existing = loadDemoBookings().filter((item) => item.reference !== booking.reference);
    window.sessionStorage.setItem(
      DEMO_BOOKINGS_STORAGE_KEY,
      JSON.stringify([booking, ...existing]),
    );
    if (options?.flow === "both" && booking.listingType === "venue") {
      window.sessionStorage.setItem(PLAN_BOTH_ITINERARY_KEY, JSON.stringify(booking));
    }
    notifyStorageChange();
  } catch {
    // Ignore storage quota or private-mode errors in demo mode
  }
  return booking.reference;
}

export function loadBookingDraft(refOrKey: string): BookingSummary | null {
  if (!isBrowser() || !refOrKey) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(`${BOOKING_DRAFT_PREFIX}${refOrKey}`);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isBookingSummary(parsed)) {
        return parsed;
      }
    }
    return loadDemoBookings().find((item) => item.reference === refOrKey) ?? null;
  } catch {
    return null;
  }
}

export function updateDemoBooking(
  reference: string,
  patch: Partial<BookingSummary>,
): BookingSummary | null {
  if (!isBrowser() || !reference) {
    return null;
  }
  try {
    let updatedItem: BookingSummary | null = null;
    const existing = loadDemoBookings();
    const nextList = existing.map((item) => {
      if (item.reference === reference) {
        updatedItem = { ...item, ...patch };
        return updatedItem;
      }
      return item;
    });
    window.sessionStorage.setItem(DEMO_BOOKINGS_STORAGE_KEY, JSON.stringify(nextList));

    const draftRaw = window.sessionStorage.getItem(`${BOOKING_DRAFT_PREFIX}${reference}`);
    if (draftRaw) {
      const parsed: unknown = JSON.parse(draftRaw);
      if (isBookingSummary(parsed)) {
        updatedItem = { ...parsed, ...patch };
        window.sessionStorage.setItem(
          `${BOOKING_DRAFT_PREFIX}${reference}`,
          JSON.stringify(updatedItem),
        );
      }
    } else if (updatedItem) {
      window.sessionStorage.setItem(
        `${BOOKING_DRAFT_PREFIX}${reference}`,
        JSON.stringify(updatedItem),
      );
    }

    notifyStorageChange();
    return updatedItem;
  } catch {
    return null;
  }
}

export function updateDemoBookingStatus(reference: string, status: BookingStatus): void {
  updateDemoBooking(reference, { status });
}

export function loadPlanBothVenue(): BookingSummary | null {
  if (!isBrowser()) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(PLAN_BOTH_ITINERARY_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isBookingSummary(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPlanBothVenue(): void {
  if (!isBrowser()) {
    return;
  }
  try {
    window.sessionStorage.removeItem(PLAN_BOTH_ITINERARY_KEY);
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

export function saveOrganizerProfile(profile: OrganizerProfile): void {
  if (!isBrowser()) {
    return;
  }
  try {
    window.sessionStorage.setItem(ORGANIZER_PROFILE_KEY, JSON.stringify(profile));
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

export function loadOrganizerProfile(): OrganizerProfile | null {
  if (!isBrowser()) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(ORGANIZER_PROFILE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "organizerName" in parsed &&
      typeof parsed.organizerName === "string" &&
      "organizerEmail" in parsed &&
      typeof parsed.organizerEmail === "string" &&
      "organizerPhone" in parsed &&
      typeof parsed.organizerPhone === "string"
    ) {
      return {
        organizerName: parsed.organizerName,
        organizerEmail: parsed.organizerEmail,
        organizerPhone: parsed.organizerPhone,
        organizerCompany:
          "organizerCompany" in parsed && typeof parsed.organizerCompany === "string"
            ? parsed.organizerCompany
            : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadFavorites(): Array<string> {
  if (!isBrowser()) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export function toggleFavorite(listingId: string): Array<string> {
  const current = loadFavorites();
  const next = current.includes(listingId)
    ? current.filter((id) => id !== listingId)
    : [...current, listingId];
  if (isBrowser()) {
    try {
      window.sessionStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      notifyStorageChange();
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function isFavorite(listingId: string): boolean {
  return loadFavorites().includes(listingId);
}

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  return (
    "listingId" in value &&
    typeof value.listingId === "string" &&
    "listingSlug" in value &&
    typeof value.listingSlug === "string" &&
    "listingName" in value &&
    typeof value.listingName === "string" &&
    "quantity" in value &&
    typeof value.quantity === "number" &&
    "pricePerUnitCentavos" in value &&
    typeof value.pricePerUnitCentavos === "number"
  );
}

export function loadCart(): Array<CartItem> {
  if (!isBrowser()) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isCartItem);
  } catch {
    return [];
  }
}

function saveCart(items: Array<CartItem>): Array<CartItem> {
  if (isBrowser()) {
    try {
      window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      notifyStorageChange();
    } catch {
      // Ignore storage errors
    }
  }
  return items;
}

export function addToCart(item: CartItem): Array<CartItem> {
  const current = loadCart();
  const existing = current.find((entry) => entry.listingId === item.listingId);
  const next = existing
    ? current.map((entry) =>
        entry.listingId === item.listingId
          ? { ...entry, quantity: entry.quantity + item.quantity }
          : entry,
      )
    : [...current, item];
  return saveCart(next);
}

export function updateCartQty(listingId: string, quantity: number): Array<CartItem> {
  if (quantity <= 0) {
    return removeFromCart(listingId);
  }
  const next = loadCart().map((entry) =>
    entry.listingId === listingId ? { ...entry, quantity } : entry,
  );
  return saveCart(next);
}

export function removeFromCart(listingId: string): Array<CartItem> {
  const next = loadCart().filter((entry) => entry.listingId !== listingId);
  return saveCart(next);
}

export function clearCart(): void {
  saveCart([]);
}

export type BookingSubmitResult =
  | { ok: true; booking: BookingSummary; draftKey: string }
  | { ok: false; kind: "conflict" | "error"; message: string };

export async function submitBookingWithFallback(
  payload: BookingSubmissionPayload,
  fallbackSummary: BookingSummary,
  options?: { flow?: string | null },
): Promise<BookingSubmitResult> {
  try {
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      parsed = undefined;
    }

    if (
      response.status === 201 &&
      parsed &&
      typeof parsed === "object" &&
      "booking" in parsed &&
      isBookingSummary(parsed.booking)
    ) {
      const mergedBooking: BookingSummary = {
        ...fallbackSummary,
        ...parsed.booking,
        endDate: fallbackSummary.endDate,
        daysCount: fallbackSummary.daysCount,
        deliveryFeeCentavos: fallbackSummary.deliveryFeeCentavos,
      };
      const draftKey = saveDemoBooking(mergedBooking, options);
      return { ok: true, booking: mergedBooking, draftKey };
    }

    if (response.status === 400 || response.status === 404 || response.status === 409) {
      const message =
        parsed &&
        typeof parsed === "object" &&
        "error" in parsed &&
        typeof parsed.error === "string"
          ? parsed.error
          : "Unable to complete booking.";
      return {
        ok: false,
        kind: response.status === 409 ? "conflict" : "error",
        message,
      };
    }

    const draftKey = saveDemoBooking(fallbackSummary, options);
    return { ok: true, booking: fallbackSummary, draftKey };
  } catch {
    const draftKey = saveDemoBooking(fallbackSummary, options);
    return { ok: true, booking: fallbackSummary, draftKey };
  }
}
