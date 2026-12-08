import { z } from "zod";

export const METRO_CEBU_CITIES = [
  "Cebu City",
  "Mandaue",
  "Lapu-Lapu",
  "Talisay",
] as const;

export const EQUIPMENT_CATEGORIES = [
  "chairs",
  "tents",
  "sound",
  "lighting",
] as const;

export const BOOKING_STATUS_FILTERS = [
  "all",
  "confirmed",
  "cancelled",
] as const;

/**
 * Returns today's date in YYYY-MM-DD format in the Asia/Manila timezone.
 */
export function getManilaCurrentDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Verifies that a YYYY-MM-DD string represents an actual calendar date.
 */
export function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

export const uuidSchema = z.uuid("Invalid listing ID format.");

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .refine(isRealCalendarDate, "Invalid calendar date.");

export const eventDateSchema = dateStringSchema.refine(
  (value) => value >= getManilaCurrentDate(),
  "Event date must be on or after today (Asia/Manila).",
);

export const citySchema = z.enum(METRO_CEBU_CITIES, {
  error: "Unsupported city filter.",
});

export const venueCategorySchema = z.enum(["gardens", "lofts", "pavilions"], {
  error: "Unsupported venue category.",
});

export const equipmentCategorySchema = z.enum(EQUIPMENT_CATEGORIES, {
  error: "Unsupported equipment category.",
});

export const bookingStatusFilterSchema = z.enum(BOOKING_STATUS_FILTERS, {
  error: "Unsupported booking status filter.",
});

export const bookingReferenceSchema = z
  .string()
  .trim()
  .regex(
    /^YRD-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}$/,
    "Invalid booking reference format.",
  );

export const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug is required.")
  .max(120, "Slug is too long.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format.");

const positiveIntQuerySchema = z
  .string()
  .regex(/^[1-9]\d*$/, "Must be a positive integer.")
  .transform((val) => Number.parseInt(val, 10))
  .refine(
    (num) => Number.isSafeInteger(num) && num > 0,
    "Must be a positive integer.",
  );

export const venuesQuerySchema = z.object({
  date: dateStringSchema.optional(),
  city: citySchema.optional(),
  guests: positiveIntQuerySchema.optional(),
});

export const equipmentQuerySchema = z.object({
  date: dateStringSchema.optional(),
  city: citySchema.optional(),
  category: equipmentCategorySchema.optional(),
  qty: positiveIntQuerySchema.optional(),
});

export const equipmentDetailQuerySchema = z.object({
  date: dateStringSchema.optional(),
});

export const bookingsQuerySchema = z.object({
  status: bookingStatusFilterSchema.default("all"),
});

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val.length === 0 ? null : val))
  .nullable()
  .optional()
  .transform((val) => val ?? null);

const baseBookingFields = {
  listingId: uuidSchema,
  eventDate: eventDateSchema,
  organizerName: z.string().trim().min(1, "Organizer name is required.").max(200),
  organizerCompany: optionalTrimmedString,
  organizerEmail: z
    .string()
    .trim()
    .email("Valid organizer email is required.")
    .max(254),
  organizerPhone: z
    .string()
    .trim()
    .min(1, "Organizer phone is required.")
    .max(50),
  notes: optionalTrimmedString,
};

const venueBookingSchema = z.object({
  ...baseBookingFields,
  listingType: z.literal("venue"),
  quantity: z
    .number()
    .int("Quantity must be an integer.")
    .min(1, "Quantity must be at least 1.")
    .optional()
    .default(1),
  guestCount: z
    .number()
    .int("Guest count must be an integer.")
    .min(1, "Guest count must be a positive integer."),
  deliveryCity: z.unknown().optional(),
});

const equipmentBookingSchema = z.object({
  ...baseBookingFields,
  listingType: z.literal("equipment"),
  quantity: z
    .number()
    .int("Quantity must be an integer.")
    .min(1, "Quantity must be a positive integer."),
  guestCount: z.unknown().optional(),
  deliveryCity: z
    .string({ error: "Delivery city is required." })
    .trim()
    .min(1, "Delivery city is required."),
});

export const createBookingSchema = z.discriminatedUnion("listingType", [
  venueBookingSchema,
  equipmentBookingSchema,
]);

const nullablePatchString = z
  .string()
  .trim()
  .transform((val) => (val.length === 0 ? null : val))
  .nullable()
  .optional();

export const modifyBookingSchema = z.object({
  eventDate: eventDateSchema.optional(),
  guestCount: z
    .number()
    .int("Guest count must be an integer.")
    .min(1, "Guest count must be a positive integer.")
    .nullable()
    .optional(),
  quantity: z
    .number()
    .int("Quantity must be an integer.")
    .min(1, "Quantity must be a positive integer.")
    .optional(),
  notes: nullablePatchString,
});

const baseHostListingFields = {
  name: z.string().trim().min(2, "Title must be at least 2 characters.").max(140),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(2000),
  city: citySchema,
  imageUrl: z.string().trim().min(1, "Cover image is required.").max(500),
  supplierName: z.string().trim().min(1, "Supplier name is required.").max(160),
  supplierEmail: z
    .string()
    .trim()
    .email("Valid supplier email is required.")
    .max(254),
};

const createHostVenueSchema = z.object({
  ...baseHostListingFields,
  listingType: z.literal("venue"),
  category: venueCategorySchema.default("gardens"),
  address: z.string().trim().min(3, "Street address is required.").max(250),
  capacity: z
    .number()
    .int("Capacity must be an integer.")
    .min(1, "Capacity must be at least 1.")
    .max(10_000),
  pricePerDayCentavos: z
    .number()
    .int("Daily rate must be an integer in centavos.")
    .min(100, "Daily rate must be at least ₱1.00."),
  amenities: z
    .array(z.string().trim().min(1).max(80))
    .max(24)
    .optional()
    .default([]),
});

const createHostEquipmentSchema = z.object({
  ...baseHostListingFields,
  listingType: z.literal("equipment"),
  category: equipmentCategorySchema,
  serviceCities: z
    .array(citySchema)
    .min(1, "Select at least one delivery city."),
  unitLabel: z.string().trim().min(1, "Unit label is required.").max(40),
  minOrderQuantity: z
    .number()
    .int("Minimum order must be an integer.")
    .min(1, "Minimum order must be at least 1."),
  quantityTotal: z
    .number()
    .int("Stock quantity must be an integer.")
    .min(1, "Stock quantity must be at least 1."),
  pricePerUnitCentavos: z
    .number()
    .int("Unit rate must be an integer in centavos.")
    .min(100, "Unit rate must be at least ₱1.00."),
});

export const createHostListingSchema = z
  .discriminatedUnion("listingType", [
    createHostVenueSchema,
    createHostEquipmentSchema,
  ])
  .refine(
    (data) =>
      data.listingType !== "equipment" ||
      data.minOrderQuantity <= data.quantityTotal,
    {
      message: "Minimum order quantity cannot exceed total stock.",
      path: ["minOrderQuantity"],
    },
  );

export const updateHostListingSchema = z.object({
  listingType: z.enum(["venue", "equipment"]).optional(),
  isPaused: z.boolean().optional(),
  pricePerDayCentavos: z
    .number()
    .int("Daily rate must be an integer in centavos.")
    .min(100)
    .optional(),
  pricePerUnitCentavos: z
    .number()
    .int("Unit rate must be an integer in centavos.")
    .min(100)
    .optional(),
  capacity: z.number().int().min(1).max(10_000).optional(),
  quantityTotal: z.number().int().min(1).optional(),
  toggleBlockedDate: dateStringSchema.optional(),
});

export type VenuesQuery = z.infer<typeof venuesQuerySchema>;
export type EquipmentQuery = z.infer<typeof equipmentQuerySchema>;
export type EquipmentDetailQuery = z.infer<typeof equipmentDetailQuerySchema>;
export type BookingsQuery = z.infer<typeof bookingsQuerySchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ModifyBookingInput = z.infer<typeof modifyBookingSchema>;
export type CreateHostListingInput = z.infer<typeof createHostListingSchema>;
export type UpdateHostListingInput = z.infer<typeof updateHostListingSchema>;

/**
 * Converts URLSearchParams into a plain string record for Zod validation.
 */
export function searchParamsToRecord(searchParams: URLSearchParams) {
  return Object.fromEntries(searchParams.entries());
}

/**
 * Formats the first Zod validation issue into a concise error message.
 */
export function formatZodError(error: z.ZodError): string {
  const firstIssue = error.issues[0];
  return firstIssue?.message ?? "Invalid request parameters.";
}
