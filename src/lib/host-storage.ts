import { STORAGE_SYNC_EVENT } from "@/lib/booking-draft";
import type { EquipmentDetail, VenueDetail } from "@/lib/types";

export const HOST_VENUES_KEY = "yard:host-venues";
export const HOST_EQUIPMENT_KEY = "yard:host-equipment";
export const HOST_OVERRIDES_KEY = "yard:host-overrides";

export interface HostListingOverride {
  isPaused?: boolean;
  priceCentavos?: number;
  capacityOrStock?: number;
  blockedDates?: Array<string>;
  unblockedDates?: Array<string>;
}

export interface HostOverrideRecord {
  listingId: string;
  override: HostListingOverride;
}

export interface HostVenueView extends VenueDetail {
  isPaused?: boolean;
  blockedDates?: Array<string>;
}

export interface HostEquipmentView extends EquipmentDetail {
  isPaused?: boolean;
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && window.sessionStorage !== undefined;
}

function notifyStorageChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
  }
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
  return base || "yard-listing";
}

export function loadHostVenues(): Array<VenueDetail> {
  if (!isBrowser()) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(HOST_VENUES_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is VenueDetail =>
        Boolean(item) && typeof item === "object" && "id" in item && "slug" in item && "name" in item,
    );
  } catch {
    return [];
  }
}

export function loadHostEquipment(): Array<EquipmentDetail> {
  if (!isBrowser()) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(HOST_EQUIPMENT_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is EquipmentDetail =>
        Boolean(item) && typeof item === "object" && "id" in item && "slug" in item && "name" in item,
    );
  } catch {
    return [];
  }
}

export function saveHostVenue(venue: VenueDetail): void {
  if (!isBrowser()) {
    return;
  }
  try {
    const existing = loadHostVenues().filter((item) => item.id !== venue.id);
    window.sessionStorage.setItem(HOST_VENUES_KEY, JSON.stringify([venue, ...existing]));
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

export function saveHostEquipment(item: EquipmentDetail): void {
  if (!isBrowser()) {
    return;
  }
  try {
    const existing = loadHostEquipment().filter((entry) => entry.id !== item.id);
    window.sessionStorage.setItem(HOST_EQUIPMENT_KEY, JSON.stringify([item, ...existing]));
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

function toStringArray(value: unknown): Array<string> | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.filter((entry): entry is string => typeof entry === "string");
}

function parseHostOverride(val: unknown): HostListingOverride | null {
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    return null;
  }
  const obj = val;
  return {
    isPaused: "isPaused" in obj && typeof obj.isPaused === "boolean" ? obj.isPaused : undefined,
    priceCentavos:
      "priceCentavos" in obj && typeof obj.priceCentavos === "number"
        ? obj.priceCentavos
        : undefined,
    capacityOrStock:
      "capacityOrStock" in obj && typeof obj.capacityOrStock === "number"
        ? obj.capacityOrStock
        : undefined,
    blockedDates: "blockedDates" in obj ? toStringArray(obj.blockedDates) : undefined,
    unblockedDates: "unblockedDates" in obj ? toStringArray(obj.unblockedDates) : undefined,
  };
}

export function loadHostOverrides(): Array<HostOverrideRecord> {
  if (!isBrowser()) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(HOST_OVERRIDES_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const items: ReadonlyArray<unknown> = parsed;
    const result: Array<HostOverrideRecord> = [];
    for (const item of items) {
      if (
        item &&
        typeof item === "object" &&
        "listingId" in item &&
        typeof item.listingId === "string" &&
        "override" in item
      ) {
        const entry = parseHostOverride(item.override);
        if (entry) {
          result.push({ listingId: item.listingId, override: entry });
        }
      }
    }
    return result;
  } catch {
    return [];
  }
}

function saveHostOverrides(overrides: ReadonlyArray<HostOverrideRecord>): void {
  if (!isBrowser()) {
    return;
  }
  try {
    window.sessionStorage.setItem(HOST_OVERRIDES_KEY, JSON.stringify(overrides));
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

export function updateHostOverride(
  listingId: string,
  patch: Partial<HostListingOverride>,
): Array<HostOverrideRecord> {
  const current = loadHostOverrides();
  const prev = current.find((item) => item.listingId === listingId)?.override ?? {};
  const next = [
    ...current.filter((item) => item.listingId !== listingId),
    { listingId, override: { ...prev, ...patch } },
  ];
  saveHostOverrides(next);
  return next;
}

export function toggleHostBlockedDate(
  venueId: string,
  isoDate: string,
  currentlyBlocked: boolean,
): Array<HostOverrideRecord> {
  const current = loadHostOverrides();
  const prev = current.find((item) => item.listingId === venueId)?.override ?? {};
  const blocked = new Set(prev.blockedDates ?? []);
  const unblocked = new Set(prev.unblockedDates ?? []);

  if (currentlyBlocked) {
    blocked.delete(isoDate);
    unblocked.add(isoDate);
  } else {
    unblocked.delete(isoDate);
    blocked.add(isoDate);
  }

  const next = [
    ...current.filter((item) => item.listingId !== venueId),
    {
      listingId: venueId,
      override: {
        ...prev,
        blockedDates: [...blocked],
        unblockedDates: [...unblocked],
      },
    },
  ];
  saveHostOverrides(next);
  return next;
}

export function mergeHostVenues(
  baseVenues: ReadonlyArray<HostVenueView>,
): Array<HostVenueView> {
  const custom = loadHostVenues();
  const overrides = loadHostOverrides();
  const seen = new Set<string>();
  const combined: Array<HostVenueView> = [];

  for (const venue of [...custom, ...baseVenues]) {
    if (seen.has(venue.id)) {
      continue;
    }
    seen.add(venue.id);
    const ov = overrides.find((item) => item.listingId === venue.id)?.override;
    const blockedSet = new Set([...(venue.bookedDates ?? []), ...(venue.blockedDates ?? [])]);
    for (const d of ov?.blockedDates ?? []) {
      blockedSet.add(d);
    }
    for (const d of ov?.unblockedDates ?? []) {
      blockedSet.delete(d);
    }

    combined.push({
      ...venue,
      isPaused: ov?.isPaused ?? venue.isPaused ?? false,
      pricePerDayCentavos: ov?.priceCentavos ?? venue.pricePerDayCentavos,
      capacity: ov?.capacityOrStock ?? venue.capacity,
      bookedDates: [...blockedSet],
      blockedDates: [...blockedSet],
    });
  }
  return combined;
}

export function mergeHostEquipment(
  baseEquipment: ReadonlyArray<HostEquipmentView>,
): Array<HostEquipmentView> {
  const custom = loadHostEquipment();
  const overrides = loadHostOverrides();
  const seen = new Set<string>();
  const combined: Array<HostEquipmentView> = [];

  for (const item of [...custom, ...baseEquipment]) {
    if (seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    const ov = overrides.find((entry) => entry.listingId === item.id)?.override;
    combined.push({
      ...item,
      isPaused: ov?.isPaused ?? item.isPaused ?? false,
      pricePerUnitCentavos: ov?.priceCentavos ?? item.pricePerUnitCentavos,
      quantityTotal: ov?.capacityOrStock ?? item.quantityTotal,
    });
  }
  return combined;
}
