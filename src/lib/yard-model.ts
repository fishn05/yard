import { z } from "zod";
import { getEventDates } from "./event-range";
import { citySchema, eventDateSchema } from "./validation";

export const businessSchema = z.object({
  id: z.string(),
  ownerId: z.string().nullable(),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000),
  city: citySchema,
  email: z.email(),
  phone: z.string().max(50),
  address: z.string().max(250),
  website: z
    .string()
    .max(500)
    .refine((v) => !v || /^https:\/\//.test(v), "Use an https:// website address."),
  hours: z.string().max(300),
  coverage: z.array(citySchema),
});
export type Business = z.infer<typeof businessSchema>;
export const listingSchema = z
  .object({
    id: z.string(),
    businessId: z.string(),
    kind: z.enum(["venue", "equipment"]),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a valid listing address."),
    name: z.string().trim().min(2).max(140),
    description: z.string().trim().min(10).max(2000),
    city: citySchema,
    category: z.string().max(40),
    imageUrl: z
      .string()
      .max(500)
      .refine(
        (v) => /^\/images\/(?:stock\/)?[\w.-]+$/.test(v) || /^https:\/\//.test(v),
        "Choose a photo or enter an https:// photo URL.",
      ),
    rate: z.number().int().min(100).max(100_000_000),
    stock: z.number().int().min(1).max(100_000),
    minimum: z.number().int().min(1),
    capacity: z.number().int().min(1).max(10_000),
    address: z.string().max(250),
    unit: z.string().min(1).max(30),
    coverage: z.array(citySchema),
    policies: z.string().max(3000),
    delivery: z.string().max(2000),
    care: z.string().max(2000),
    lat: z.number().min(-90).max(90).nullable().default(null),
    lng: z.number().min(-180).max(180).nullable().default(null),
    published: z.boolean(),
    paused: z.boolean(),
    blocks: z.record(z.string(), z.number().int().min(0)),
  })
  .refine((v) => v.minimum <= v.stock, "Minimum quantity cannot exceed total stock.")
  .refine(
    (v) => v.kind !== "venue" || v.address.trim().length > 2,
    "A venue needs a street address.",
  )
  .refine(
    (v) => v.kind !== "venue" || (v.stock === 1 && v.minimum === 1),
    "A venue reserves one date at a time.",
  )
  .refine(
    (v) =>
      (v.kind === "venue"
        ? ["gardens", "lofts", "pavilions"]
        : ["chairs", "tents", "sound", "lighting"]
      ).includes(v.category),
    "Choose a valid category.",
  )
  .refine(
    (v) => v.kind !== "equipment" || v.coverage.length > 0,
    "Select at least one service city.",
  );
export type Listing = z.infer<typeof listingSchema>;
export const quoteSchema = z.object({
  rental: z.number().int().min(0).max(100_000_000),
  delivery: z.number().int().min(0).max(100_000_000),
  terms: z.string().max(4000),
  expires: z.string().datetime(),
  version: z.number().int().positive(),
  date: z.string(),
  endDate: z.string().optional(),
  quantity: z.number().int().positive(),
  guests: z.number().int().positive(),
});
export type Quote = z.infer<typeof quoteSchema>;
export const requestSchema = z.object({
  id: z.string(),
  organizerId: z.string(),
  businessId: z.string(),
  listingId: z.string(),
  date: z.string(),
  endDate: z.string().optional(),
  quantity: z.number().int().positive(),
  guests: z.number().int().positive(),
  city: citySchema,
  name: z.string(),
  email: z.email(),
  phone: z.string(),
  notes: z.string(),
  created: z.string(),
  status: z.enum([
    "pending",
    "quoted",
    "confirmed",
    "withdrawn",
    "declined",
    "cancelled",
    "expired",
    "completed",
  ]),
  quote: quoteSchema.nullable(),
  confirmedQuote: quoteSchema.nullable().default(null),
  revision: z
    .object({
      date: z.string(),
      endDate: z.string().optional(),
      quantity: z.number().int().positive(),
      guests: z.number().int().positive(),
      note: z.string(),
      quoteVersion: z.number().int().default(0),
    })
    .nullable(),
  history: z.array(z.object({ at: z.string(), message: z.string() })),
  direct: z.boolean(),
  acknowledged: z.boolean(),
  disputed: z.string(),
});
export type YardRequest = z.infer<typeof requestSchema>;
export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  password: z.string(),
  verified: z.boolean(),
  saved: z.array(z.string()),
});
export type User = z.infer<typeof userSchema>;
export type PublicUser = Omit<User, "password">;
export const stateSchema = z.object({
  users: z.array(userSchema),
  businesses: z.array(businessSchema),
  listings: z.array(listingSchema),
  requests: z.array(requestSchema),
  sessions: z.array(z.object({ hash: z.string(), userId: z.string(), expires: z.number() })),
  tokens: z.array(
    z.object({
      hash: z.string(),
      userId: z.string(),
      purpose: z.enum(["verify", "reset"]),
      expires: z.number(),
    }),
  ),
  notifications: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      message: z.string(),
      href: z.string(),
      created: z.string(),
    }),
  ),
  emailJobs: z
    .array(
      z.object({
        id: z.string(),
        to: z.email(),
        subject: z.string(),
        text: z.string(),
        sent: z.boolean(),
        retryAt: z.number(),
      }),
    )
    .default([]),
  attempts: z.record(z.string(), z.object({ count: z.number(), until: z.number() })),
});
export type YardState = z.infer<typeof stateSchema>;
const requestFields = {
  listingId: z.string(),
  date: eventDateSchema,
  endDate: eventDateSchema.optional(),
  quantity: z.number().int().positive().max(100_000),
  guests: z.number().int().positive().max(10_000),
  city: citySchema,
  name: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(5).max(50),
  notes: z.string().max(4000),
};
export const commandSchema = z
  .discriminatedUnion("action", [
    z.object({
      action: z.literal("signup"),
      name: z.string().trim().min(2).max(160),
      email: z.email().max(254),
      password: z.string().min(10).max(128),
      next: z.string().max(4000).optional(),
      save: z.string().max(200).optional(),
    }),
    z.object({ action: z.literal("signin"), email: z.email(), password: z.string().max(128) }),
    z.object({ action: z.literal("signout") }),
    z.object({ action: z.literal("verify"), token: z.string().min(20).max(200) }),
    z.object({
      action: z.literal("recover"),
      email: z.email(),
      next: z.string().max(4000).optional(),
    }),
    z.object({
      action: z.literal("resend"),
      next: z.string().max(4000).optional(),
      save: z.string().max(200).optional(),
    }),
    z.object({
      action: z.literal("reset"),
      token: z.string().min(20).max(200),
      password: z.string().min(10).max(128),
    }),
    z.object({ action: z.literal("save"), id: z.string(), ensure: z.boolean().optional() }),
    z.object({
      action: z.literal("business"),
      business: businessSchema.omit({ id: true, ownerId: true }),
      id: z.string().optional(),
    }),
    z.object({ action: z.literal("listing"), listing: listingSchema }),
    z.object({ action: z.literal("request"), ...requestFields }),
    z.object({
      action: z.literal("direct"),
      ...requestFields,
      email: z.email(),
      rental: z.number().int().nonnegative(),
      delivery: z.number().int().nonnegative(),
    }),
    z.object({
      action: z.literal("quote"),
      id: z.string(),
      rental: z.number().int().min(0).max(100_000_000),
      delivery: z.number().int().min(0).max(100_000_000),
      terms: z.string().max(4000),
      expires: z.string().datetime(),
    }),
    z.object({
      action: z.literal("transition"),
      id: z.string(),
      to: z.enum([
        "accept",
        "withdraw",
        "decline",
        "cancel",
        "complete",
        "acknowledge",
        "dispute",
        "reject_revision",
      ]),
      version: z.number().int().optional(),
      note: z.string().max(4000).optional(),
    }),
    z.object({
      action: z.literal("revise"),
      id: z.string(),
      date: eventDateSchema,
      endDate: eventDateSchema.optional(),
      quantity: z.number().int().positive(),
      guests: z.number().int().positive(),
      note: z.string().max(4000),
    }),
    z.object({
      action: z.literal("availability"),
      listingId: z.string(),
      date: eventDateSchema,
      blocked: z.number().int().nonnegative().max(100_000),
    }),
  ])
  .refine(
    (command) =>
      !(
        command.action === "request" ||
        command.action === "direct" ||
        command.action === "revise"
      ) || getEventDates(command.date, command.endDate).length > 0,
    {
      message:
        "Choose valid start and end dates, with the end on or after the start. Events can span up to 366 days, including both dates.",
      path: ["endDate"],
    },
  );
export type Command = z.infer<typeof commandSchema>;
export type Catalog = {
  businesses: Array<Business>;
  listings: Array<Listing>;
  reserved: Record<string, Record<string, number>>;
};
export type YardSnapshot = Catalog & {
  user: PublicUser | null;
  requests: Array<YardRequest>;
  notifications: YardState["notifications"];
};
export const STATUS_LABELS: Record<YardRequest["status"], string> = {
  pending: "Awaiting reply",
  quoted: "Quote ready",
  confirmed: "Confirmed",
  withdrawn: "Withdrawn",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Quote expired",
  completed: "Completed",
};
