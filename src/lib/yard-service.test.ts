import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execute, getSnapshot } from "./yard-service";
import { transact } from "./yard-store";
import { getEventDates } from "./event-range";
import { calculateRentalDays } from "./format";
import { commandSchema, listingSchema } from "./yard-model";

let directory = "";
const date = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
const nextDate = new Date(Date.now() + 31 * 86_400_000).toISOString().slice(0, 10);
const day = (offset: number) =>
  new Date(Date.parse(date + "T00:00:00Z") + offset * 86_400_000).toISOString().slice(0, 10);
const expires = new Date(Date.now() + 86_400_000).toISOString();
before(async () => {
  delete process.env.DATABASE_URL;
  delete process.env.RESEND_API_KEY;
  Object.assign(process.env, { NODE_ENV: "test" });
  directory = await mkdtemp(path.join(tmpdir(), "yard-flow-test-"));
  process.env.YARD_DATA_DIR = directory;
});
after(async () => {
  await rm(directory, { recursive: true, force: true });
});
async function account(name: string) {
  const result = await execute({
    action: "signup",
    name,
    email: name.toLowerCase() + "@example.com",
    password: "long-test-password-2026",
  });
  assert.ok(result.session);
  assert.ok(result.developmentLink);
  const token = new URL(result.developmentLink).searchParams.get("token");
  assert.ok(token);
  const verified = await execute({ action: "verify", token });
  assert.ok(verified.session);
  return verified.session;
}
void test("request, quote, atomic acceptance, revision and cancellation with scoped access", async () => {
  const owner = await account("Owner");
  const one = await account("OrganizerOne");
  const two = await account("OrganizerTwo");
  await execute(
    {
      action: "business",
      business: {
        name: "Test rentals",
        description: "Real test business",
        city: "Cebu City",
        email: "rentals@example.com",
        phone: "",
        address: "",
        website: "",
        hours: "",
        coverage: ["Cebu City"],
      },
    },
    owner,
  );
  const snapshot = await getSnapshot(owner);
  const business = snapshot.businesses.find((b) => b.ownerId === snapshot.user?.id);
  assert.ok(business);
  const listing = listingSchema.parse({
    id: "test-listing",
    businessId: business.id,
    kind: "equipment",
    slug: "test-chairs",
    name: "Test chairs",
    description: "Chairs for the test event",
    city: "Cebu City",
    category: "chairs",
    imageUrl: "/images/stock/b385a.png",
    rate: 3500,
    stock: 10,
    minimum: 1,
    capacity: 1,
    address: "",
    unit: "chair",
    coverage: ["Cebu City"],
    policies: "",
    delivery: "",
    care: "",
    published: true,
    paused: false,
    blocks: {},
  });
  await execute({ action: "listing", listing }, owner);
  await assert.rejects(
    execute({ action: "listing", listing: { ...listing, name: "Stolen" } }, one),
    /cannot edit/,
  );
  const makeRequest = (session: string) =>
    execute(
      {
        action: "request",
        listingId: listing.id,
        date,
        quantity: 6,
        guests: 50,
        city: "Cebu City",
        name: "Organizer",
        phone: "09175550123",
        notes: "Test event",
      },
      session,
    );
  const a = await makeRequest(one),
    b = await makeRequest(two);
  assert.ok(a.href);
  assert.ok(b.href);
  const aid = a.href.split("/").pop()!,
    bid = b.href.split("/").pop()!;
  assert.equal((await getSnapshot(owner)).reserved[listing.id]?.[date] || 0, 0);
  await assert.rejects(
    execute(
      {
        action: "quote",
        id: aid,
        rental: 21_000,
        delivery: 5000,
        terms: "Collection arranged directly",
        expires,
      },
      two,
    ),
    /not found/,
  );
  await execute(
    {
      action: "quote",
      id: aid,
      rental: 21_000,
      delivery: 5000,
      terms: "Collection arranged directly",
      expires,
    },
    owner,
  );
  await execute(
    { action: "quote", id: bid, rental: 21_000, delivery: 5000, terms: "", expires },
    owner,
  );
  assert.equal((await getSnapshot(owner)).reserved[listing.id]?.[date] || 0, 0);
  await assert.rejects(
    execute({ action: "transition", id: aid, to: "accept", version: 1 }, owner),
    /cannot be accepted/,
  );
  const results = await Promise.allSettled([
    execute({ action: "transition", id: aid, to: "accept", version: 1 }, one),
    execute({ action: "transition", id: bid, to: "accept", version: 1 }, two),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await getSnapshot(owner)).reserved[listing.id][date], 6);
  const state = await getSnapshot(owner);
  const confirmed = state.requests.find((r) => r.status === "confirmed")!;
  const winningSession = confirmed.id === aid ? one : two;
  await assert.rejects(
    execute({ action: "availability", listingId: listing.id, date, blocked: 5 }, owner),
    /already reserved/,
  );
  await execute(
    {
      action: "revise",
      id: confirmed.id,
      date: nextDate,
      quantity: 6,
      guests: 50,
      note: "New date",
    },
    winningSession,
  );
  await assert.rejects(
    execute({ action: "transition", id: confirmed.id, to: "accept", version: 1 }, winningSession),
    /revised quote/,
  );
  assert.equal((await getSnapshot(owner)).reserved[listing.id][date], 6);
  await execute(
    {
      action: "quote",
      id: confirmed.id,
      rental: 25_000,
      delivery: 0,
      terms: "Revised date",
      expires,
    },
    owner,
  );
  const beforeAccept = await getSnapshot(owner);
  assert.equal(
    beforeAccept.requests.find((r) => r.id === confirmed.id)?.confirmedQuote?.rental,
    21_000,
  );
  assert.equal(beforeAccept.reserved[listing.id][date], 6);
  await execute(
    { action: "transition", id: confirmed.id, to: "accept", version: 2 },
    winningSession,
  );
  const afterAccept = await getSnapshot(owner);
  assert.equal(afterAccept.reserved[listing.id][date] || 0, 0);
  assert.equal(afterAccept.reserved[listing.id][nextDate], 6);
  await execute(
    {
      action: "revise",
      id: confirmed.id,
      date,
      quantity: 6,
      guests: 50,
      note: "Another proposed date",
    },
    winningSession,
  );
  await execute({ action: "transition", id: confirmed.id, to: "reject_revision" }, winningSession);
  const kept = (await getSnapshot(owner)).requests.find((r) => r.id === confirmed.id)!;
  assert.equal(kept.date, nextDate);
  assert.equal(kept.quote?.rental, 25_000);
  assert.equal(kept.revision, null);
  await execute({ action: "transition", id: confirmed.id, to: "cancel" }, winningSession);
  assert.equal((await getSnapshot(owner)).reserved[listing.id]?.[nextDate] || 0, 0);
  assert.deepEqual((await getSnapshot()).requests, []);
  await execute({ action: "save", id: listing.id, ensure: true }, one);
  await execute({ action: "save", id: listing.id, ensure: true }, one);
  assert.deepEqual((await getSnapshot(one)).user?.saved, [listing.id]);
  const unaccepted = (await getSnapshot(owner)).requests.find((r) => r.status === "quoted")!;
  await transact((s) => {
    const r = s.requests.find((r) => r.id === unaccepted.id)!;
    r.quote!.expires = new Date(Date.now() - 1000).toISOString();
  });
  assert.equal(
    (await getSnapshot(owner)).requests.find((r) => r.id === unaccepted.id)?.status,
    "expired",
  );
  const persisted = await readFile(path.join(directory, "workspace.json"), "utf8");
  assert.ok(!persisted.includes("long-test-password-2026"));
});

void test("recovery links are single use and password reset revokes existing sessions", async () => {
  const session = await account("Recovery");
  const recovered = await execute({ action: "recover", email: "recovery@example.com" });
  assert.ok(recovered.developmentLink);
  const token = new URL(recovered.developmentLink).searchParams.get("token")!;
  await execute({ action: "reset", token, password: "new-long-password-2026" });
  assert.equal((await getSnapshot(session)).user, null);
  await assert.rejects(
    execute({ action: "reset", token, password: "another-password-2026" }),
    /invalid or expired/,
  );
  const old = await execute({
    action: "signin",
    email: "recovery@example.com",
    password: "long-test-password-2026",
  });
  assert.ok(!old.session);
  const fresh = await execute({
    action: "signin",
    email: "recovery@example.com",
    password: "new-long-password-2026",
  });
  assert.ok(fresh.session);
});

void test("inclusive multi-day ranges reserve atomically and revisions keep the original range", async () => {
  const owner = await account("RangeOwner");
  const one = await account("RangeOrganizerOne");
  const two = await account("RangeOrganizerTwo");
  await execute(
    {
      action: "business",
      business: {
        name: "Range rentals",
        description: "Multi-day rentals",
        city: "Cebu City",
        email: "range@example.com",
        phone: "",
        address: "",
        website: "",
        hours: "",
        coverage: ["Cebu City"],
      },
    },
    owner,
  );
  const snapshot = await getSnapshot(owner);
  const business = snapshot.businesses.find((item) => item.ownerId === snapshot.user?.id);
  assert.ok(business);
  const source = snapshot.listings.find((item) => item.kind === "equipment");
  assert.ok(source);
  const listing = listingSchema.parse({
    ...source,
    id: "range-equipment",
    slug: "range-equipment",
    businessId: business.id,
    stock: 10,
    minimum: 1,
    rate: 10_000,
    blocks: {},
  });
  await execute({ action: "listing", listing }, owner);
  const request = (session: string, start: number, end: number) =>
    execute(
      {
        action: "request",
        listingId: listing.id,
        date: day(start),
        endDate: day(end),
        quantity: 6,
        guests: 50,
        city: "Cebu City",
        name: "Range organizer",
        phone: "09175550123",
        notes: "Multi-day event",
      },
      session,
    );
  const a = await request(one, 0, 2);
  const b = await request(two, 1, 3);
  assert.ok(a.href);
  assert.ok(b.href);
  const aid = a.href.split("/").pop()!;
  const bid = b.href.split("/").pop()!;
  const quote = (id: string) =>
    execute(
      { action: "quote", id, rental: 180_000, delivery: 0, terms: "Three inclusive days", expires },
      owner,
    );
  await quote(aid);
  await quote(bid);
  assert.deepEqual((await getSnapshot(owner)).reserved[listing.id] || {}, {});
  const accepted = await Promise.allSettled([
    execute({ action: "transition", id: aid, to: "accept", version: 1 }, one),
    execute({ action: "transition", id: bid, to: "accept", version: 1 }, two),
  ]);
  assert.equal(accepted.filter((result) => result.status === "fulfilled").length, 1);
  const confirmed = (await getSnapshot(owner)).requests.find(
    (item) => item.listingId === listing.id && item.status === "confirmed",
  );
  assert.ok(confirmed);
  const session = confirmed.id === aid ? one : two;
  const first = confirmed.id === aid ? 0 : 1;
  for (let index = first; index <= first + 2; index++) {
    assert.equal((await getSnapshot(owner)).reserved[listing.id][day(index)], 6);
  }
  // A new end day must be checked, even when the starting day stays unchanged.
  await execute(
    { action: "availability", listingId: listing.id, date: day(first + 3), blocked: 5 },
    owner,
  );
  await assert.rejects(
    execute(
      {
        action: "revise",
        id: confirmed.id,
        date: day(first),
        endDate: day(first + 3),
        quantity: 6,
        guests: 50,
        note: "Extend the event",
      },
      session,
    ),
    /Availability changed/,
  );
  assert.equal((await getSnapshot(owner)).reserved[listing.id][day(first + 2)], 6);
  await execute(
    { action: "availability", listingId: listing.id, date: day(first + 3), blocked: 0 },
    owner,
  );
  await execute(
    {
      action: "revise",
      id: confirmed.id,
      date: day(first + 1),
      endDate: day(first + 3),
      quantity: 6,
      guests: 50,
      note: "Shift the event",
    },
    session,
  );
  await assert.rejects(
    execute({ action: "transition", id: confirmed.id, to: "accept", version: 1 }, session),
    /revised quote/,
  );
  assert.equal((await getSnapshot(owner)).reserved[listing.id][day(first)], 6);
  assert.equal((await getSnapshot(owner)).reserved[listing.id][day(first + 3)] || 0, 0);
  await quote(confirmed.id);
  await execute({ action: "transition", id: confirmed.id, to: "accept", version: 2 }, session);
  const revised = await getSnapshot(owner);
  assert.equal(revised.reserved[listing.id][day(first)] || 0, 0);
  for (let index = first + 1; index <= first + 3; index++) {
    assert.equal(revised.reserved[listing.id][day(index)], 6);
  }
  assert.equal(
    revised.requests.find((item) => item.id === confirmed.id)?.confirmedQuote?.endDate,
    day(first + 3),
  );
  await execute({ action: "transition", id: confirmed.id, to: "cancel" }, session);
  for (let index = first; index <= first + 3; index++) {
    assert.equal((await getSnapshot(owner)).reserved[listing.id]?.[day(index)] || 0, 0);
  }
  // The middle day must be available, not just the endpoints.
  await execute(
    { action: "availability", listingId: listing.id, date: day(11), blocked: 5 },
    owner,
  );
  await assert.rejects(request(one, 10, 12), /Availability changed/);
  await assert.rejects(request(one, 12, 10), /valid date range/);

  const venue = listingSchema.parse({
    ...listing,
    id: "range-venue",
    slug: "range-venue",
    kind: "venue",
    category: "gardens",
    stock: 1,
    capacity: 100,
    address: "123 Test Street",
  });
  await execute({ action: "listing", listing: venue }, owner);
  const direct = await execute(
    {
      action: "direct",
      listingId: venue.id,
      date: day(20),
      endDate: day(22),
      quantity: 1,
      guests: 50,
      city: "Cebu City",
      name: "Range organizer",
      email: "rangeorganizerone@example.com",
      phone: "09175550123",
      notes: "Direct multi-day event",
      rental: 30_000,
      delivery: 0,
    },
    owner,
  );
  assert.ok(direct.href);
  for (const index of [20, 21, 22]) {
    assert.equal((await getSnapshot(owner)).reserved[venue.id][day(index)], 1);
  }
  await assert.rejects(
    execute(
      {
        action: "direct",
        listingId: venue.id,
        date: day(21),
        endDate: day(23),
        quantity: 1,
        guests: 50,
        city: "Cebu City",
        name: "Range organizer",
        email: "rangeorganizertwo@example.com",
        phone: "09175550123",
        notes: "Overlap",
        rental: 30_000,
        delivery: 0,
      },
      owner,
    ),
    /Availability changed/,
  );
});

void test("event ranges handle calendar boundaries and reject invalid input", () => {
  assert.deepEqual(getEventDates("2028-02-28", "2028-03-01"), [
    "2028-02-28",
    "2028-02-29",
    "2028-03-01",
  ]);
  assert.deepEqual(getEventDates("2027-12-31", "2028-01-01"), ["2027-12-31", "2028-01-01"]);
  assert.deepEqual(getEventDates("2027-01-01"), ["2027-01-01"]);
  assert.deepEqual(getEventDates("2027-01-01", "2027-01-01"), ["2027-01-01"]);
  assert.equal(calculateRentalDays("2028-02-28", "2028-03-01"), 3);
  assert.deepEqual(getEventDates("2027-02-29", "2027-03-01"), []);
  assert.deepEqual(getEventDates("2027-01-03", "2027-01-01"), []);
  assert.deepEqual(getEventDates("2027-01-01", "2028-01-02"), []);
  const base = {
    action: "request",
    listingId: "range-equipment",
    date,
    quantity: 1,
    guests: 1,
    city: "Cebu City",
    name: "Organizer",
    phone: "09175550123",
    notes: "",
  };
  assert.equal(commandSchema.safeParse(base).success, true);
  assert.equal(commandSchema.safeParse({ ...base, endDate: nextDate }).success, true);
  assert.equal(commandSchema.safeParse({ ...base, date: nextDate, endDate: date }).success, false);
  assert.equal(commandSchema.safeParse({ ...base, endDate: "2027-02-30" }).success, false);
});
