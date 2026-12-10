import { randomBytes, randomUUID, createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { listEquipment, listVenues } from "./catalog-repo";
import { transact } from "./yard-store";
import type {
  Business,
  Catalog,
  Command,
  Listing,
  PublicUser,
  User,
  YardRequest,
  YardSnapshot,
  YardState,
} from "./yard-model";
import { getEventDates } from "./event-range";
import { getManilaCurrentDate } from "./validation";

export class YardError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const fail = (message: string, status = 400): never => {
  throw new YardError(status, message);
};
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const now = () => new Date().toISOString();
const id = () => randomUUID();
const passwordHash = (password: string) => {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
};
function matches(password: string, stored: string) {
  const [salt, digest] = stored.split(":");
  if (!salt || !digest) {
    return false;
  }
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(digest, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
function publicUser(user: User): PublicUser {
  const { password: _, ...safe } = user;
  return safe;
}
function actor(state: YardState, token: string | undefined) {
  const session =
    token && state.sessions.find((s) => s.hash === hash(token) && s.expires > Date.now());
  return session ? (state.users.find((u) => u.id === session.userId) ?? null) : null;
}
function authorized(state: YardState, token?: string): User {
  const user = actor(state, token);
  if (!user) {
    return fail("Sign in to continue.", 401);
  }
  return user;
}
function verified(state: YardState, token?: string) {
  const user = authorized(state, token);
  if (!user.verified) {
    return fail("Verify your email before continuing.", 403);
  }
  return user;
}
export async function sessionToken() {
  return (await cookies()).get("yard_session")?.value;
}
export async function currentUser() {
  const token = await sessionToken();
  return transact((s) => {
    const user = actor(s, token);
    return user ? publicUser(user) : null;
  });
}
const BASE = { phone: "", address: "", website: "", hours: "", description: "", coverage: [] };

export async function baseCatalog(): Promise<Catalog> {
  const [venues, equipment] = await Promise.all([listVenues(), listEquipment()]);
  const businesses = new Map<string, Business>();
  const listings: Array<Listing> = [];
  const reserved: Catalog["reserved"] = {};
  for (const v of venues) {
    businesses.set(v.supplier.id, {
      ...BASE,
      id: v.supplier.id,
      ownerId: null,
      name: v.supplier.name,
      city: v.city,
      email: v.supplier.contactEmail,
    });
    listings.push({
      id: v.id,
      businessId: v.supplier.id,
      kind: "venue",
      slug: v.slug,
      name: v.name,
      description: v.description,
      city: v.city,
      category: v.category,
      imageUrl: v.imageUrl,
      rate: v.pricePerDayCentavos,
      stock: 1,
      minimum: 1,
      capacity: v.capacity,
      address: v.address,
      unit: "day",
      coverage: [v.city],
      policies: [v.cancellationPolicy, ...v.houseRules].filter(Boolean).join("\n"),
      delivery: "",
      care: "",
      lat: v.lat ?? null,
      lng: v.lng ?? null,
      published: true,
      paused: Boolean(v.isPaused),
      blocks: {},
    });
    reserved[v.id] = Object.fromEntries(v.bookedDates.map((d) => [d, 1]));
  }
  for (const e of equipment) {
    businesses.set(e.supplier.id, {
      ...BASE,
      id: e.supplier.id,
      ownerId: null,
      name: e.supplier.name,
      city: e.city,
      email: e.supplier.contactEmail,
      coverage: e.serviceCities,
    });
    listings.push({
      id: e.id,
      businessId: e.supplier.id,
      kind: "equipment",
      slug: e.slug,
      name: e.name,
      description: e.description,
      city: e.city,
      category: e.category,
      imageUrl: e.imageUrl,
      rate: e.pricePerUnitCentavos,
      stock: e.quantityTotal,
      minimum: e.minOrderQuantity,
      capacity: 1,
      address: "",
      unit: e.unitLabel,
      coverage: e.serviceCities,
      policies: e.cancellationPolicy,
      delivery: "",
      care: e.houseRules.join("\n"),
      lat: e.lat ?? null,
      lng: e.lng ?? null,
      published: true,
      paused: Boolean(e.isPaused),
      blocks: {},
    });
    reserved[e.id] = { ...e.reservedByDate };
  }
  return { businesses: [...businesses.values()], listings, reserved };
}
function merge(state: YardState, base: Catalog): Catalog {
  const businesses = new Map(base.businesses.map((b) => [b.id, b]));
  for (const b of state.businesses) {
    businesses.set(b.id, b);
  }
  const listings = new Map(base.listings.map((l) => [l.id, l]));
  for (const l of state.listings) {
    listings.set(l.id, l);
  }
  const reserved = structuredClone(base.reserved);
  for (const r of state.requests) {
    if (r.status === "confirmed" || r.status === "completed") {
      const dates = reserved[r.listingId] ?? {};
      for (const day of getEventDates(r.date, r.endDate)) {
        dates[day] = (dates[day] ?? 0) + r.quantity;
      }
      reserved[r.listingId] = dates;
    }
  }
  return { businesses: [...businesses.values()], listings: [...listings.values()], reserved };
}
export async function getCatalog(): Promise<Catalog> {
  const base = await baseCatalog();
  return transact((s) => {
    const c = merge(s, base);
    return { ...c, listings: c.listings.filter((l) => l.published && !l.paused) };
  });
}
function expire(s: YardState) {
  for (const r of s.requests) {
    if (r.quote && new Date(r.quote.expires).getTime() < Date.now()) {
      if (r.status === "quoted") {
        r.status = "expired";
        r.history.push({ at: now(), message: "The quote expired without a reservation." });
      } else if (
        r.status === "confirmed" &&
        r.revision &&
        r.quote.version > r.revision.quoteVersion
      ) {
        r.revision = null;
        r.history.push({
          at: now(),
          message: "The revised quote expired. The original booking remains confirmed.",
        });
      }
    }
  }
}
export async function getSnapshot(token?: string): Promise<YardSnapshot> {
  const base = await baseCatalog();
  return transact((s) => {
    expire(s);
    const u = actor(s, token);
    const c = merge(s, base);
    const mine = new Set(c.businesses.filter((b) => b.ownerId === u?.id).map((b) => b.id));
    return {
      ...c,
      businesses: c.businesses.map((b) => ({
        ...b,
        ownerId: b.ownerId === u?.id ? b.ownerId : null,
      })),
      listings: c.listings.filter((l) => (l.published && !l.paused) || mine.has(l.businessId)),
      user: u ? publicUser(u) : null,
      requests: u ? s.requests.filter((r) => r.organizerId === u.id || mine.has(r.businessId)) : [],
      notifications: u
        ? s.notifications
            .filter((n) => n.userId === u.id)
            .slice(-50)
            .reverse()
        : [],
    };
  });
}
function notify(s: YardState, userId: string | null, message: string, href: string) {
  if (userId) {
    const recipient = s.users.find((u) => u.id === userId);
    if (recipient) {
      s.emailJobs.push({
        id: id(),
        to: recipient.email,
        subject: message,
        text: message + "\n\nOpen Yard: " + (process.env.APP_URL || "http://localhost:3000") + href,
        sent: false,
        retryAt: 0,
      });
    }
    s.notifications.push({ id: id(), userId, message, href, created: now() });
  }
}
function history(r: YardRequest, message: string) {
  r.history.push({ at: now(), message });
}
export function available(c: Catalog, listing: Listing, date: string, excluding?: YardRequest) {
  const occupied = c.reserved[listing.id]?.[date] ?? 0;
  const own =
    excluding &&
    (excluding.status === "confirmed" || excluding.status === "completed") &&
    date >= excluding.date &&
    date <= (excluding.endDate || excluding.date)
      ? excluding.quantity
      : 0;
  return Math.max(0, listing.stock - occupied + own - (listing.blocks[date] ?? 0));
}
function checkStock(
  c: Catalog,
  l: Listing,
  date: string,
  quantity: number,
  guests: number,
  excluding?: YardRequest,
  endDate?: string,
) {
  const days = getEventDates(date, endDate);
  if (!days.length) {
    return fail("Choose a valid date range of up to 366 days, with the end on or after the start.");
  }
  if (date < getManilaCurrentDate()) {
    return fail("Choose an event date on or after today.");
  }
  if (!l.published || l.paused) {
    return fail("This listing is unavailable.", 409);
  }
  if (l.kind === "equipment" && quantity < l.minimum) {
    return fail("The minimum order is " + l.minimum + " " + l.unit + "s.");
  }
  if (l.kind === "venue" && guests > l.capacity) {
    return fail("Guest count exceeds this venue’s capacity.");
  }
  if (days.some((day) => quantity > available(c, l, day, excluding))) {
    return fail(
      "Availability changed. Choose another date or quantity. Your existing booking, if any, stays confirmed.",
      409,
    );
  }
}
export type CommandResult = {
  ok: true;
  session?: string;
  clearSession?: boolean;
  href?: string;
  developmentLink?: string;
  message?: string;
};
async function emailLink(
  email: string,
  purpose: "verify" | "reset",
  token: string,
  next?: string,
  save?: string,
): Promise<string | undefined> {
  const origin = process.env.APP_URL || "http://localhost:3000";
  const href =
    origin + (purpose === "verify" ? "/verify-email" : "/reset-password") + "?token=" + token;
  const continuation = new URLSearchParams();
  if (next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\")) {
    continuation.set("next", next);
  }
  if (save) {
    continuation.set("save", save);
  }
  const destination = href + (continuation.size ? "&" + continuation : "");
  if (process.env.RESEND_API_KEY && process.env.MAIL_FROM) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [email],
        subject: purpose === "verify" ? "Verify your Yard email" : "Reset your Yard password",
        text:
          "Open this link to " +
          (purpose === "verify" ? "verify your email" : "reset your password") +
          ": " +
          destination +
          "\nThis link expires in 30 minutes.",
      }),
    });
    if (!response.ok) {
      return fail("We couldn’t send the email. Please try again.", 503);
    }
    return;
  }
  if (process.env.NODE_ENV === "production") {
    return fail("Email delivery is not configured. Please contact Yard support.", 503);
  }
  return destination;
}
function newToken(s: YardState, u: User, purpose: "verify" | "reset") {
  const token = randomBytes(32).toString("hex");
  s.tokens = s.tokens.filter((t) => !(t.userId === u.id && t.purpose === purpose));
  s.tokens.push({ hash: hash(token), userId: u.id, purpose, expires: Date.now() + 30 * 60_000 });
  return token;
}
function newSession(s: YardState, u: User) {
  const token = randomBytes(32).toString("hex");
  s.sessions.push({ hash: hash(token), userId: u.id, expires: Date.now() + 7 * 86_400_000 });
  return token;
}
export async function execute(command: Command, session?: string): Promise<CommandResult> {
  const base = await baseCatalog();
  return transact(async (s) => {
    expire(s);
    s.sessions = s.sessions.filter((t) => t.expires > Date.now());
    s.tokens = s.tokens.filter((t) => t.expires > Date.now());
    if (
      command.action === "signup" ||
      command.action === "signin" ||
      command.action === "recover"
    ) {
      const email = command.email.toLowerCase();
      const key = command.action + ":" + email;
      const entry = s.attempts[key];
      if (entry && entry.until > Date.now() && entry.count >= 10) {
        return { ok: true, message: "Too many attempts. Please try again in 15 minutes." };
      }
      s.attempts[key] = {
        count: entry && entry.until > Date.now() ? entry.count + 1 : 1,
        until: Date.now() + 15 * 60_000,
      };
      const u = s.users.find((u) => u.email === email);
      if (command.action === "signin") {
        if (!u || !matches(command.password, u.password)) {
          return { ok: true, message: "Email or password is incorrect." };
        }
        return {
          ok: true,
          session: newSession(s, u),
          href: u.verified ? "/account" : "/verify-email",
        };
      }
      if (command.action === "recover") {
        if (u) {
          const token = newToken(s, u, "reset");
          const developmentLink = await emailLink(email, "reset", token, command.next);
          return {
            ok: true,
            message: "If an account exists, reset instructions have been sent.",
            developmentLink,
          };
        }
        return { ok: true, message: "If an account exists, reset instructions have been sent." };
      }
      if (u) {
        return {
          ok: true,
          message: "Unable to create this account. Try signing in or recovering your password.",
        };
      }
      const user: User = {
        id: id(),
        name: command.name,
        email,
        password: passwordHash(command.password),
        verified: false,
        saved: [],
      };
      const token = newToken(s, user, "verify");
      const developmentLink = await emailLink(email, "verify", token, command.next, command.save);
      s.users.push(user);
      return { ok: true, session: newSession(s, user), href: "/verify-email", developmentLink };
    }
    if (command.action === "reset" || command.action === "verify") {
      const purpose = command.action === "reset" ? "reset" : "verify";
      const t = s.tokens.find(
        (t) => t.hash === hash(command.token) && t.purpose === purpose && t.expires > Date.now(),
      );
      if (!t) {
        return fail("This link is invalid or expired. Request another email.");
      }
      const u = s.users.find((u) => u.id === t.userId);
      if (!u) {
        return fail("Account not found.");
      }
      s.tokens = s.tokens.filter((x) => x !== t);
      if (command.action === "reset") {
        u.password = passwordHash(command.password);
        s.sessions = s.sessions.filter((x) => x.userId !== u.id);
        return { ok: true, clearSession: true, href: "/sign-in" };
      }
      u.verified = true;
      return { ok: true, session: newSession(s, u), href: "/account" };
    }
    const u = authorized(s, session);
    if (command.action === "signout") {
      s.sessions = s.sessions.filter((t) => t.hash !== hash(session || ""));
      return { ok: true, clearSession: true, href: "/" };
    }
    if (command.action === "resend") {
      const token = newToken(s, u, "verify");
      return {
        ok: true,
        developmentLink: await emailLink(u.email, "verify", token, command.next, command.save),
        message: "Verification instructions sent.",
      };
    }
    const c = merge(s, base);
    if (command.action === "save") {
      if (
        !c.listings.some((l) => l.id === command.id && l.published) &&
        !c.businesses.some((b) => b.id === command.id)
      ) {
        return fail("Item not found.", 404);
      }
      u.saved =
        command.ensure && u.saved.includes(command.id)
          ? u.saved
          : u.saved.includes(command.id)
            ? u.saved.filter((v) => v !== command.id)
            : [...u.saved, command.id];
      return { ok: true };
    }
    verified(s, session);
    if (command.action === "business") {
      const old = command.id && s.businesses.find((b) => b.id === command.id);
      if (command.id && (!old || old.ownerId !== u.id)) {
        return fail("You cannot edit this business.", 403);
      }
      const b: Business = { ...command.business, id: old ? old.id : id(), ownerId: u.id };
      s.businesses = [...s.businesses.filter((x) => x.id !== b.id), b];
      return { ok: true, href: "/host/dashboard" };
    }
    const mine = (businessId: string) =>
      c.businesses.some((b) => b.id === businessId && b.ownerId === u.id);
    if (command.action === "listing") {
      const l = command.listing;
      if (!mine(l.businessId)) {
        return fail("You cannot edit this business’s listings.", 403);
      }
      const old = c.listings.find((x) => x.id === l.id);
      if (old && old.kind !== l.kind) {
        return fail("An existing listing’s type cannot change.");
      }
      if (old && old.businessId !== l.businessId) {
        return fail("Listing ownership cannot change.", 403);
      }
      if (
        s.listings.some((x) => x.slug === l.slug && x.id !== l.id) ||
        base.listings.some((x) => x.slug === l.slug && x.id !== l.id)
      ) {
        return fail("Another listing uses this address. Please change the title.");
      }
      const maxReserved = Math.max(
        0,
        ...Object.entries(c.reserved[l.id] ?? {})
          .filter(([date]) => date >= getManilaCurrentDate())
          .map(([, n]) => n),
      );
      const effectiveBlocks = old?.blocks ?? l.blocks;
      const constrainedDates = new Set([
        ...Object.keys(c.reserved[l.id] ?? {}),
        ...Object.keys(effectiveBlocks),
      ]);
      const cannotFit = [...constrainedDates].some(
        (date) =>
          date >= getManilaCurrentDate() &&
          (c.reserved[l.id]?.[date] ?? 0) + (effectiveBlocks[date] ?? 0) > l.stock,
      );
      if (l.stock < maxReserved || cannotFit) {
        return fail("Stock cannot be less than existing reservations and blocked units.");
      }
      s.listings = [
        ...s.listings.filter((x) => x.id !== l.id),
        { ...l, blocks: old?.blocks ?? {} },
      ];
      return { ok: true, href: "/host/listings" };
    }
    if (command.action === "availability") {
      const l = c.listings.find((l) => l.id === command.listingId);
      if (!l || !mine(l.businessId)) {
        return fail("Listing not found.", 404);
      }
      const reserved = c.reserved[l.id]?.[command.date] ?? 0;
      if (command.blocked + reserved > l.stock) {
        return fail("This would block stock already reserved by a confirmed booking.", 409);
      }
      l.blocks[command.date] = command.blocked;
      s.listings = [...s.listings.filter((x) => x.id !== l.id), l];
      return { ok: true };
    }
    if (command.action === "request" || command.action === "direct") {
      const l = c.listings.find((l) => l.id === command.listingId);
      if (!l) {
        return fail("Listing not found.", 404);
      }
      if (command.action === "direct" && !mine(l.businessId)) {
        return fail("You cannot record bookings for this listing.", 403);
      }
      if (command.action === "request" && mine(l.businessId)) {
        return fail("Switch to an organizer account to request another business’s listing.");
      }
      let organizer = u;
      if (command.action === "direct") {
        const found = s.users.find((x) => x.email === command.email.toLowerCase() && x.verified);
        if (!found) {
          return fail(
            "The organizer needs a verified Yard account so they can acknowledge this record.",
          );
        }
        organizer = found;
      }
      const quantity = l.kind === "venue" ? 1 : command.quantity;
      if (l.kind === "equipment" && !l.coverage.includes(command.city)) {
        return fail("This business does not list delivery to that city.");
      }
      checkStock(c, l, command.date, quantity, command.guests, undefined, command.endDate);
      if (
        s.requests.some(
          (r) =>
            r.organizerId === organizer.id &&
            r.listingId === l.id &&
            r.date <= (command.endDate || command.date) &&
            (r.endDate || r.date) >= command.date &&
            ["pending", "quoted", "confirmed"].includes(r.status),
        )
      ) {
        return fail("You already have an active request for this listing and date.", 409);
      }
      const reference = "YRD-" + randomBytes(5).toString("hex").toUpperCase();
      const direct = command.action === "direct";
      const r: YardRequest = {
        id: reference,
        organizerId: organizer.id,
        businessId: l.businessId,
        listingId: l.id,
        date: command.date,
        endDate: command.endDate,
        quantity,
        guests: command.guests,
        city: l.kind === "venue" ? l.city : command.city,
        name: command.name,
        email: organizer.email,
        phone: command.phone,
        notes: command.notes,
        created: now(),
        status: direct ? "confirmed" : "pending",
        quote:
          command.action === "direct"
            ? {
                rental: command.rental,
                delivery: command.delivery,
                terms: "Booking arranged directly with the business.",
                expires: new Date(Date.now() + 86_400_000).toISOString(),
                version: 1,
                date: command.date,
                endDate: command.endDate,
                quantity,
                guests: command.guests,
              }
            : null,
        confirmedQuote: null,
        revision: null,
        history: [
          {
            at: now(),
            message: direct
              ? "Business recorded this direct booking. Stock reserved; organizer acknowledgment requested."
              : "Request sent. No stock reserved.",
          },
        ],
        direct,
        acknowledged: false,
        disputed: "",
      };
      if (direct) {
        r.confirmedQuote = structuredClone(r.quote);
      }
      s.requests.unshift(r);
      notify(
        s,
        c.businesses.find((b) => b.id === l.businessId)?.ownerId ?? null,
        "New request for " + l.name,
        "/host/requests/" + r.id,
      );
      notify(
        s,
        organizer.id,
        direct ? "Check the booking recorded by your business." : "Your request has been sent.",
        "/requests/" + r.id,
      );
      return { ok: true, href: (direct ? "/host/requests/" : "/requests/") + r.id };
    }
    const r = s.requests.find((r) => r.id === command.id);
    if (!r) {
      return fail("Request not found.", 404);
    }
    const owner = mine(r.businessId),
      organizer = r.organizerId === u.id;
    if (!owner && !organizer) {
      return fail("Request not found.", 404);
    }
    const l = c.listings.find((l) => l.id === r.listingId);
    if (!l) {
      return fail("Listing not found.", 404);
    }
    if (command.action === "quote") {
      if (!owner) {
        return fail("Only the business can send a quote.", 403);
      }
      if (
        !["pending", "quoted", "expired"].includes(r.status) &&
        !(r.status === "confirmed" && r.revision)
      ) {
        return fail("This request cannot receive a quote in its current state.", 409);
      }
      if (new Date(command.expires).getTime() <= Date.now()) {
        return fail("Choose a future quote expiry.");
      }
      const details = r.revision ?? {
        date: r.date,
        endDate: r.endDate,
        quantity: r.quantity,
        guests: r.guests,
      };
      checkStock(c, l, details.date, details.quantity, details.guests, r, details.endDate);
      r.quote = {
        rental: command.rental,
        delivery: l.kind === "venue" ? 0 : command.delivery,
        terms: command.terms,
        expires: command.expires,
        version: (r.quote?.version ?? 0) + 1,
        ...details,
      };
      if (r.status !== "confirmed") {
        r.status = "quoted";
      }
      history(
        r,
        "Business sent quote version " + r.quote.version + ". Organizer acceptance is required.",
      );
      notify(s, r.organizerId, "A quote is ready for " + l.name, "/requests/" + r.id);
    } else if (command.action === "revise") {
      if (!organizer || !["quoted", "confirmed"].includes(r.status)) {
        return fail("This booking cannot be changed now.", 409);
      }
      const quantity = l.kind === "venue" ? 1 : command.quantity;
      checkStock(c, l, command.date, quantity, command.guests, r, command.endDate);
      r.revision = {
        date: command.date,
        endDate: command.endDate,
        quantity,
        guests: command.guests,
        note: command.note,
        quoteVersion: r.quote?.version ?? 0,
      };
      if (r.status === "quoted") {
        r.status = "pending";
      }
      history(
        r,
        "Organizer requested a change. " +
          (r.status === "confirmed"
            ? "The original reservation remains in place."
            : "No stock is held."),
      );
      notify(
        s,
        c.businesses.find((b) => b.id === r.businessId)?.ownerId ?? null,
        "Change requested for " + l.name,
        "/host/requests/" + r.id,
      );
    } else if (command.action === "transition") {
      switch (command.to) {
        case "reject_revision": {
          if (r.status !== "confirmed" || !r.revision) {
            return fail("There is no pending revision.", 409);
          }
          r.revision = null;
          r.quote = structuredClone(r.confirmedQuote);
          history(r, "The proposed change was declined. The original booking stays confirmed.");
          break;
        }
        case "accept": {
          if (
            !organizer ||
            !r.quote ||
            !(r.status === "quoted" || (r.status === "confirmed" && r.revision))
          ) {
            return fail("This quote cannot be accepted.", 409);
          }
          if (r.quote.version !== command.version) {
            return fail("The business revised this quote. Refresh and review it again.", 409);
          }
          if (new Date(r.quote.expires).getTime() < Date.now()) {
            return fail("This quote has expired.", 409);
          }
          if (
            r.revision &&
            (r.quote.version <= r.revision.quoteVersion ||
              r.quote.date !== r.revision.date ||
              (r.quote.endDate || r.quote.date) !== (r.revision.endDate || r.revision.date) ||
              r.quote.quantity !== r.revision.quantity ||
              r.quote.guests !== r.revision.guests)
          ) {
            return fail("Wait for the business’s revised quote.", 409);
          }
          checkStock(c, l, r.quote.date, r.quote.quantity, r.quote.guests, r, r.quote.endDate);
          r.date = r.quote.date;
          r.endDate = r.quote.endDate;
          r.quantity = r.quote.quantity;
          r.guests = r.quote.guests;
          r.status = "confirmed";
          r.confirmedQuote = structuredClone(r.quote);
          r.revision = null;
          history(
            r,
            "Organizer accepted the quote. Availability rechecked and reservation confirmed.",
          );
          break;
        }
        case "withdraw":
          if (!organizer || !["pending", "quoted", "expired"].includes(r.status)) {
            return fail("This request cannot be withdrawn.", 409);
          }
          r.status = "withdrawn";
          history(r, "Organizer withdrew the request. No stock was reserved.");
          break;
        case "decline":
          if (!(owner || organizer) || !["pending", "quoted"].includes(r.status)) {
            return fail("This request cannot be declined.", 409);
          }
          r.status = "declined";
          history(r, "Request declined. No stock reserved.");
          break;
        case "cancel":
          if (r.status !== "confirmed") {
            return fail("Only a confirmed booking can be cancelled.", 409);
          }
          r.status = "cancelled";
          r.revision = null;
          history(
            r,
            "Booking cancelled. Reserved availability released. Any refund is arranged directly.",
          );
          break;
        case "complete":
          if (
            !owner ||
            r.status !== "confirmed" ||
            (r.endDate || r.date) > getManilaCurrentDate()
          ) {
            return fail(
              "Only the business can mark an event completed, on or after its final event date.",
              409,
            );
          }
          r.status = "completed";
          history(r, "Business recorded fulfilment. This does not record a rental payment.");
          break;
        case "acknowledge":
          if (!organizer || !r.direct) {
            return fail("No acknowledgment is needed.");
          }
          r.acknowledged = true;
          history(r, "Organizer acknowledged the direct-booking record.");
          break;
        case "dispute":
          if (!organizer || !r.direct || !command.note?.trim()) {
            return fail("Describe the details that need correcting.");
          }
          r.disputed = command.note;
          history(r, "Organizer reported a mismatch: " + command.note);
          break;
      }
      notify(s, r.organizerId, "Booking update: " + l.name + " · " + r.status, "/requests/" + r.id);
      notify(
        s,
        c.businesses.find((b) => b.id === r.businessId)?.ownerId ?? null,
        "Booking update: " + l.name + " · " + r.status,
        "/host/requests/" + r.id,
      );
    }
    return { ok: true };
  });
}
