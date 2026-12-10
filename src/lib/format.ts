import type { EquipmentCategory, MetroCebuCity, VenueCategory } from "./types";

export const METRO_CEBU_CITIES: ReadonlyArray<MetroCebuCity> = [
  "Cebu City",
  "Mandaue",
  "Lapu-Lapu",
  "Talisay",
] as const;

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export function getCityCoordinates(city: MetroCebuCity): GeoCoordinates {
  switch (city) {
    case "Cebu City":
      return { lat: 10.3157, lng: 123.8854 };
    case "Mandaue":
      return { lat: 10.3385, lng: 123.9205 };
    case "Lapu-Lapu":
      return { lat: 10.3145, lng: 124.022 };
    case "Talisay":
      return { lat: 10.2447, lng: 123.8494 };
  }
}

export const EQUIPMENT_CATEGORIES: ReadonlyArray<{ id: EquipmentCategory; label: string }> = [
  { id: "chairs", label: "Chairs" },
  { id: "tents", label: "Tents" },
  { id: "sound", label: "Sound & PA" },
  { id: "lighting", label: "Lighting" },
];

export const VENUE_CATEGORIES: ReadonlyArray<{
  id: VenueCategory;
  label: string;
  imageUrl: string;
}> = [
  { id: "gardens", label: "Gardens & outdoor", imageUrl: "/images/stock/beed1.png" },
  { id: "lofts", label: "Lofts & studios", imageUrl: "/images/stock/efd98.png" },
  { id: "pavilions", label: "Pavilions & halls", imageUrl: "/images/stock/350ef.png" },
];

export function formatPesos(centavos: number): string {
  const pesos = Math.round(centavos / 100);
  return `₱${pesos.toLocaleString("en-PH")}`;
}

export function calculateCommissionCentavos(subtotalCentavos: number): number {
  return Math.round(subtotalCentavos * 0.1);
}

export function formatEventDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function calculateRentalDays(startIso: string, endIso?: string | null): number {
  if (!endIso || endIso <= startIso) {
    return 1;
  }
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startIso);
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endIso);
  if (!startMatch || !endMatch) {
    return 1;
  }
  const startMs = Date.UTC(Number(startMatch[1]), Number(startMatch[2]) - 1, Number(startMatch[3]));
  const endMs = Date.UTC(Number(endMatch[1]), Number(endMatch[2]) - 1, Number(endMatch[3]));
  const diffDays = Math.round((endMs - startMs) / 86_400_000);
  return Math.max(1, diffDays + 1);
}

export function formatDateRange(startIso: string, endIso?: string | null): string {
  if (!endIso || endIso === startIso) {
    return formatEventDate(startIso);
  }
  return `${formatEventDate(startIso)} – ${formatEventDate(endIso)}`;
}

export function isMetroCebuCity(value: string | null | undefined): value is MetroCebuCity {
  return METRO_CEBU_CITIES.some((city) => city === value);
}

export function isEquipmentCategory(value: string | null | undefined): value is EquipmentCategory {
  return EQUIPMENT_CATEGORIES.some((cat) => cat.id === value);
}

export function isVenueCategory(value: string | null | undefined): value is VenueCategory {
  return VENUE_CATEGORIES.some((cat) => cat.id === value);
}

export function getEquipmentCategoryLabel(category: EquipmentCategory): string {
  return EQUIPMENT_CATEGORIES.find((item) => item.id === category)?.label ?? category;
}

export function getVenueCategoryLabel(category: VenueCategory): string {
  switch (category) {
    case "gardens":
      return "Garden";
    case "lofts":
      return "Loft";
    case "pavilions":
      return "Pavilion";
  }
}

export function pluralizeUnit(unitLabel: string, count: number): string {
  if (count === 1) {
    return unitLabel;
  }
  return `${unitLabel}s`;
}

export function buildContextQuery(params: {
  date?: string | null;
  endDate?: string | null;
  city?: string | null;
  flow?: string | null;
  guests?: number | null;
  category?: string | null;
  qty?: number | null;
}): string {
  const sp = new URLSearchParams();
  if (params.date) {
    sp.set("date", params.date);
  }
  if (params.endDate && params.date) {
    sp.set("endDate", params.endDate);
  }
  if (params.city) {
    sp.set("city", params.city);
  }
  if (params.flow === "both") {
    sp.set("flow", "both");
  }
  if (params.guests && params.guests > 0) {
    sp.set("guests", String(params.guests));
  }
  if (params.category) {
    sp.set("category", params.category);
  }
  if (params.qty && params.qty > 0) {
    sp.set("qty", String(params.qty));
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}
