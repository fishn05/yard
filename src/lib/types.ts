export type MetroCebuCity = "Cebu City" | "Mandaue" | "Lapu-Lapu" | "Talisay";

export type VenueCategory = "gardens" | "lofts" | "pavilions";

export type EquipmentCategory = "chairs" | "tents" | "sound" | "lighting";

export interface SupplierInfo {
  id: string;
  name: string;
  contactEmail: string;
}

export interface ReviewItem {
  id: string;
  author: string;
  date: string;
  rating: number;
  comment: string;
}

export interface CartItem {
  listingId: string;
  listingSlug: string;
  listingName: string;
  imageUrl: string;
  quantity: number;
  unitLabel: string;
  pricePerUnitCentavos: number;
}

export interface OrganizerProfile {
  organizerName: string;
  organizerCompany?: string;
  organizerEmail: string;
  organizerPhone: string;
}

export interface VenueSummary {
  id: string;
  slug: string;
  name: string;
  city: MetroCebuCity;
  category: VenueCategory;
  imageUrl: string;
  capacity: number;
  pricePerDayCentavos: number;
  bookedDates: Array<string>;
  rating: number;
  reviewCount: number;
  verifiedSupplier: boolean;
  lat?: number;
  lng?: number;
}

export interface VenueDetail extends VenueSummary {
  imageUrls: Array<string>;
  description: string;
  address: string;
  amenities: Array<string>;
  supplier: SupplierInfo;
  reviews: Array<ReviewItem>;
  houseRules: Array<string>;
  cancellationPolicy: string;
  isPaused?: boolean;
  blockedDates?: Array<string>;
}

export interface EquipmentSummary {
  id: string;
  slug: string;
  name: string;
  city: MetroCebuCity;
  imageUrl: string;
  category: EquipmentCategory;
  serviceCities: Array<MetroCebuCity>;
  unitLabel: string;
  minOrderQuantity: number;
  quantityTotal: number;
  pricePerUnitCentavos: number;
  remainingQuantity: number | null;
  reservedByDate?: Record<string, number>;
  rating: number;
  reviewCount: number;
  verifiedSupplier: boolean;
  lat?: number;
  lng?: number;
}

export interface EquipmentDetail extends EquipmentSummary {
  imageUrls: Array<string>;
  description: string;
  supplier: SupplierInfo;
  reviews: Array<ReviewItem>;
  houseRules: Array<string>;
  cancellationPolicy: string;
  deliveryFeeByCity?: Partial<Record<MetroCebuCity, number>>;
  isPaused?: boolean;
}

export type ListingType = "venue" | "equipment";
export type BookingStatus = "confirmed" | "cancelled";

export interface BookingSummary {
  reference: string;
  listingType: ListingType;
  listingId: string;
  listingSlug: string;
  listingName: string;
  imageUrl: string;
  city: MetroCebuCity;
  eventDate: string;
  endDate?: string;
  daysCount?: number;
  quantity: number;
  unitLabel?: string;
  guestCount: number | null;
  deliveryCity: MetroCebuCity | null;
  deliveryFeeCentavos?: number;
  cartItems?: Array<CartItem>;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  organizerCompany: string | null;
  notes: string | null;
  status: BookingStatus;
  subtotalCentavos: number;
  commissionCentavos: number;
  totalCentavos: number;
  createdAt: string;
}

export interface VenueBookingPayload {
  listingType: "venue";
  listingId: string;
  eventDate: string;
  endDate?: string;
  daysCount?: number;
  quantity: 1;
  guestCount: number;
  deliveryCity: null;
  organizerName: string;
  organizerCompany?: string;
  organizerEmail: string;
  organizerPhone: string;
  notes?: string;
}

export interface EquipmentBookingPayload {
  listingType: "equipment";
  listingId: string;
  eventDate: string;
  endDate?: string;
  daysCount?: number;
  quantity: number;
  guestCount: null;
  deliveryCity: MetroCebuCity;
  deliveryFeeCentavos?: number;
  organizerName: string;
  organizerCompany?: string;
  organizerEmail: string;
  organizerPhone: string;
  notes?: string;
}

export type BookingSubmissionPayload = VenueBookingPayload | EquipmentBookingPayload;

export type BookingFormStatus =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "success"; bookingReference: string }
  | { kind: "conflict"; message: string }
  | { kind: "error"; message: string };

export type AsyncViewState<T> =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "empty" }
  | { kind: "ready"; data: T };

export type CancelDialogState =
  | { kind: "closed" }
  | { kind: "confirming"; booking: BookingSummary }
  | { kind: "pending"; booking: BookingSummary }
  | { kind: "error"; booking: BookingSummary; message: string };
