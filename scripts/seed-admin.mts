import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getSnapshot } from "../src/lib/yard-service";
import { transact } from "../src/lib/yard-store";
import type { Business, Listing, YardRequest } from "../src/lib/yard-model";

function loadDotEnv() {
  try {
    const raw = readFileSync(path.join(process.cwd(), ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        continue;
      }
      const eq = trimmed.indexOf("=");
      if (eq === -1) {
        continue;
      }
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env is optional in local JSON mode.
  }
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

async function seed() {
  loadDotEnv();

  const snapshot = await getSnapshot();
  const venues = snapshot.listings.filter((l) => l.kind === "venue");
  const equipment = snapshot.listings.filter((l) => l.kind === "equipment");
  const canopy = venues.find((v) => v.slug === "canopy-pavilion") ?? venues[0];
  const palm = venues.find((v) => v.slug === "palm-garden") ?? venues[1] ?? venues[0];
  const loft = venues.find((v) => v.slug === "the-daylight-loft") ?? venues[2] ?? venues[0];
  const tent = equipment.find((e) => e.category === "tents") ?? equipment[0];
  const chairs = equipment.find((e) => e.category === "chairs") ?? equipment[1] ?? equipment[0];

  const summary = await transact((state) => {
    const upsertBusiness = (biz: Business) => {
      const idx = state.businesses.findIndex((b) => b.id === biz.id);
      if (idx === -1) {
        state.businesses.push(biz);
      } else {
        state.businesses[idx] = biz;
      }
    };

    const upsertListing = (listing: Listing) => {
      const idx = state.listings.findIndex((l) => l.id === listing.id);
      if (idx === -1) {
        state.listings.push(listing);
      } else {
        state.listings[idx] = { ...listing, paused: state.listings[idx].paused };
      }
    };

    const seededBusinesses: ReadonlyArray<Business> = [
      {
        id: "biz-seed-oakridge",
        ownerId: null,
        name: "Oakridge Events Management",
        description:
          "Air-conditioned event pavilions and corporate convention halls along Banilad, Mandaue with full AV power and ample parking.",
        city: "Mandaue",
        email: "events@oakridge-cebu.example.ph",
        phone: "+63 32 343 3310",
        address: "880 A.S. Fortuna St, Banilad, Mandaue",
        website: "",
        hours: "Mon–Sat · 9:00 AM–6:00 PM",
        coverage: ["Mandaue", "Cebu City"],
      },
      {
        id: "biz-seed-paradise",
        ownerId: null,
        name: "Paradise Garden Cebu",
        description:
          "Lush indoor-outdoor garden pavilions in Canduman designed for weddings, debuts, and family milestones.",
        city: "Mandaue",
        email: "inquiries@paradisegarden-cebu.example.ph",
        phone: "+63 917 624 1180",
        address: "Canduman Road, Mandaue",
        website: "",
        hours: "Daily · 8:00 AM–7:00 PM",
        coverage: ["Mandaue", "Cebu City"],
      },
      {
        id: "biz-seed-mactan-coastal",
        ownerId: null,
        name: "Mactan Coastal Venues",
        description:
          "Oceanfront marquees and resort-grade pavilions along Punta Engaño for destination weddings and galas.",
        city: "Lapu-Lapu",
        email: "bookings@mactancoastal.example.ph",
        phone: "+63 32 495 8820",
        address: "Punta Engaño Cove, Lapu-Lapu",
        website: "",
        hours: "Daily · 8:00 AM–8:00 PM",
        coverage: ["Lapu-Lapu"],
      },
      {
        id: "biz-seed-skyline",
        ownerId: null,
        name: "Cebu Skyline Spaces",
        description:
          "Modern air-conditioned studios and rooftop lofts in Lahug and IT Park for corporate launches, offsites, and intimate socials.",
        city: "Cebu City",
        email: "hello@cebuskylinespaces.example.ph",
        phone: "+63 917 510 4420",
        address: "Salinas Drive, Lahug, Cebu City",
        website: "",
        hours: "Mon–Sun · 9:00 AM–9:00 PM",
        coverage: ["Cebu City", "Mandaue"],
      },
      {
        id: "biz-seed-south-cebu",
        ownerId: null,
        name: "South Cebu Event Grounds",
        description:
          "Breezy seaside lawns and open garden venues in Talisay with flexible supplier access and sunset views.",
        city: "Talisay",
        email: "events@southcebugrounds.example.ph",
        phone: "+63 922 814 3090",
        address: "Laray Coastal Road, Talisay",
        website: "",
        hours: "Daily · 8:00 AM–6:00 PM",
        coverage: ["Talisay", "Cebu City"],
      },
      {
        id: "biz-seed-banquet-supply",
        ownerId: null,
        name: "Cebu Banquet Supply",
        description:
          "Metro Cebu event rental fleet for Chiavari chairs, marquee tents, and banquet setups with crew delivery.",
        city: "Cebu City",
        email: "orders@cebubahanquet.example.ph",
        phone: "+63 917 702 5511",
        address: "Gorordo Ave, Cebu City",
        website: "",
        hours: "Mon–Sun · 7:00 AM–7:00 PM",
        coverage: ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay"],
      },
      {
        id: "biz-seed-sugbo-stage",
        ownerId: null,
        name: "Sugbo Stage & Audio",
        description:
          "Live sound systems, wireless microphones, and warm architectural lighting rigs with on-site technicians.",
        city: "Lapu-Lapu",
        email: "tech@sugbostage.example.ph",
        phone: "+63 918 903 7744",
        address: "ML Quezon National Hwy, Lapu-Lapu",
        website: "",
        hours: "Daily · 8:00 AM–8:00 PM",
        coverage: ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay"],
      },
    ];

    for (const biz of seededBusinesses) {
      upsertBusiness(biz);
    }

    const seededListings: ReadonlyArray<Listing> = [
      {
        id: "list-seed-oakridge-pavilion",
        businessId: "biz-seed-oakridge",
        kind: "venue",
        slug: "oakridge-grand-pavilion",
        name: "Oakridge Grand Pavilion",
        description:
          "High-ceiling air-conditioned pavilion in Banilad built for 400-guest banquets, weddings, and corporate conventions. Includes bridal lounge and dedicated service ingress.",
        city: "Mandaue",
        category: "pavilions",
        imageUrl: "/images/stock/350ef.png",
        rate: 5_500_000,
        stock: 1,
        minimum: 1,
        capacity: 400,
        address: "880 A.S. Fortuna St, Banilad, Mandaue",
        unit: "day",
        coverage: ["Mandaue"],
        policies:
          "Standard booking includes 8 hours of air-conditioning and 4 hours ingress.\nOutside caterers and stylists welcome with corkage-free load-in.\nSecurity deposit refundable 48 hours after event teardown.",
        delivery: "",
        care: "",
        lat: 10.3418,
        lng: 123.9182,
        published: true,
        paused: false,
        blocks: { "2026-12-20": 1, "2026-12-25": 1 },
      },
      {
        id: "list-seed-paradise-garden",
        businessId: "biz-seed-paradise",
        kind: "venue",
        slug: "paradise-garden-pavilion",
        name: "Paradise Garden Pavilion",
        description:
          "Nature-framed garden hall in Canduman with manicured lawns, covered reception deck, and soft evening uplighting for weddings and milestone birthdays.",
        city: "Mandaue",
        category: "gardens",
        imageUrl: "/images/stock/beed1.png",
        rate: 2_800_000,
        stock: 1,
        minimum: 1,
        capacity: 180,
        address: "Canduman Road, Mandaue",
        unit: "day",
        coverage: ["Mandaue"],
        policies:
          "Amplified outdoor audio curfew at 10:30 PM.\nRain backup canopy deck included.\nFree on-site parking for up to 45 vehicles.",
        delivery: "",
        care: "",
        lat: 10.3612,
        lng: 123.9278,
        published: true,
        paused: false,
        blocks: { "2026-12-19": 1 },
      },
      {
        id: "list-seed-mactan-marquee",
        businessId: "biz-seed-mactan-coastal",
        kind: "venue",
        slug: "mactan-ocean-marquee",
        name: "Mactan Ocean Marquee",
        description:
          "Spacious beachfront marquee overlooking Mactan Channel, tailored for sunset weddings, gala dinners, and company retreats up to 300 guests.",
        city: "Lapu-Lapu",
        category: "pavilions",
        imageUrl: "/images/stock/3b0b2.png",
        rate: 6_800_000,
        stock: 1,
        minimum: 1,
        capacity: 300,
        address: "Punta Engaño Cove, Lapu-Lapu",
        unit: "day",
        coverage: ["Lapu-Lapu"],
        policies:
          "3-phase power hookup ready for full band and LED wall rigs.\nFireworks require prior barangay clearance.\nValet drop-off available at main beachfront gate.",
        delivery: "",
        care: "",
        lat: 10.3102,
        lng: 124.0274,
        published: true,
        paused: false,
        blocks: { "2026-12-24": 1, "2026-12-31": 1 },
      },
      {
        id: "list-seed-lahug-loft",
        businessId: "biz-seed-skyline",
        kind: "venue",
        slug: "lahug-sky-loft",
        name: "Lahug Sky Loft",
        description:
          "Sunlit glass-walled loft with skyline views over Cebu City. Ideal for product launches, creative workshops, and cocktail receptions.",
        city: "Cebu City",
        category: "lofts",
        imageUrl: "/images/stock/efd98.png",
        rate: 1_950_000,
        stock: 1,
        minimum: 1,
        capacity: 90,
        address: "Salinas Drive, Lahug, Cebu City",
        unit: "day",
        coverage: ["Cebu City"],
        policies:
          "Includes fiber Wi-Fi, 75-inch presentation display, and prep pantry.\nFreight elevator open for supplier ingress until 9:00 PM.\nNo smoke machines or open flames indoors.",
        delivery: "",
        care: "",
        lat: 10.3292,
        lng: 123.9046,
        published: true,
        paused: false,
        blocks: {},
      },
      {
        id: "list-seed-talisay-lawn",
        businessId: "biz-seed-south-cebu",
        kind: "venue",
        slug: "talisay-coastal-lawn",
        name: "Talisay Coastal Lawn",
        description:
          "Open seaside event lawn in Talisay with shaded pergola, wide tent clearance, and direct sunset views across Bohol Strait.",
        city: "Talisay",
        category: "gardens",
        imageUrl: "/images/stock/beed1.png",
        rate: 2_100_000,
        stock: 1,
        minimum: 1,
        capacity: 150,
        address: "Laray Coastal Road, Talisay",
        unit: "day",
        coverage: ["Talisay"],
        policies:
          "Open to all outside caterers, tent rentals, and live acoustic bands.\nGenerator pad available near service gate.\nTeardown wraps up within 2 hours after event end.",
        delivery: "",
        care: "",
        lat: 10.2448,
        lng: 123.8492,
        published: true,
        paused: false,
        blocks: {},
      },
      {
        id: "list-seed-itpark-hall",
        businessId: "biz-seed-skyline",
        kind: "venue",
        slug: "it-park-studio-hall",
        name: "IT Park Studio Hall",
        description:
          "Flexible acoustic-treated studio hall in the heart of Cebu IT Park for town halls, hackathons, seminars, and brand showcases.",
        city: "Cebu City",
        category: "lofts",
        imageUrl: "/images/stock/efd98.png",
        rate: 2_250_000,
        stock: 1,
        minimum: 1,
        capacity: 110,
        address: "W. Geonzon St, Cebu IT Park, Cebu City",
        unit: "day",
        coverage: ["Cebu City"],
        policies:
          "Includes dual gigabit Wi-Fi, modular stage risers, and green room.\nBasement parking validation available for organizer vehicles.",
        delivery: "",
        care: "",
        lat: 10.3304,
        lng: 123.9068,
        published: true,
        paused: false,
        blocks: {},
      },
      {
        id: "list-seed-chiavari-chairs",
        businessId: "biz-seed-banquet-supply",
        kind: "equipment",
        slug: "gold-chiavari-banquet-chairs",
        name: "Gold Chiavari Banquet Chairs",
        description:
          "Classic champagne-gold resin Chiavari chairs with ivory seat cushions for formal weddings, debuts, and gala receptions.",
        city: "Cebu City",
        category: "chairs",
        imageUrl: "/images/stock/b385a.png",
        rate: 6500,
        stock: 300,
        minimum: 20,
        capacity: 1,
        address: "Gorordo Ave, Cebu City",
        unit: "chair",
        coverage: ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay"],
        policies: "Free cancellation up to 48 hours before delivery.",
        delivery: "Delivered with cushions bagged separately; next-morning pickup between 8–11 AM.",
        care: "Avoid dragging on rough gravel; keep cushions dry during outdoor events.",
        lat: 10.3215,
        lng: 123.8985,
        published: true,
        paused: false,
        blocks: {},
      },
      {
        id: "list-seed-marquee-tent",
        businessId: "biz-seed-banquet-supply",
        kind: "equipment",
        slug: "marquee-tent-6x6",
        name: "6 × 6 m Event Marquee Tent",
        description:
          "Heavy-duty white PVC marquee tent with steel frame and concrete ballast weights, comfortably covering 4 round banquet tables.",
        city: "Mandaue",
        category: "tents",
        imageUrl: "/images/stock/d81e3.png",
        rate: 420_000,
        stock: 6,
        minimum: 1,
        capacity: 1,
        address: "Gorordo Ave, Cebu City",
        unit: "tent",
        coverage: ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay"],
        policies: "Free cancellation up to 72 hours before event date.",
        delivery: "Includes full crew installation and teardown; requires 7 × 7 m flat ground.",
        care: "No tape, staples, or open cooking grills under the canopy.",
        lat: 10.335,
        lng: 123.924,
        published: true,
        paused: false,
        blocks: {},
      },
      {
        id: "list-seed-festoon-lights",
        businessId: "biz-seed-sugbo-stage",
        kind: "equipment",
        slug: "warm-festoon-string-lights",
        name: "Warm Fairy & Festoon String Lights",
        description:
          "Weatherproof 2700K warm-white festoon bulbs and fairy-light canopy sets with dimmer control and freestanding support poles.",
        city: "Cebu City",
        category: "lighting",
        imageUrl: "/images/stock/68995.png",
        rate: 180_000,
        stock: 15,
        minimum: 1,
        capacity: 1,
        address: "ML Quezon National Hwy, Lapu-Lapu",
        unit: "set",
        coverage: ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay"],
        policies: "Free cancellation up to 48 hours before installation.",
        delivery: "Installed and tested by our lighting crew at least 2 hours before guest arrival.",
        care: "Requires access to a standard 220V outlet within 15 meters.",
        lat: 10.3152,
        lng: 123.961,
        published: true,
        paused: false,
        blocks: {},
      },
      {
        id: "list-seed-pa-wireless-kit",
        businessId: "biz-seed-sugbo-stage",
        kind: "equipment",
        slug: "dual-15-pa-wireless-mic-kit",
        name: "Dual 15\" Active PA & Wireless Mic Kit",
        description:
          "Concert-grade pair of 15-inch powered speakers on tripod stands, 12-channel digital mixer, and 4 UHF wireless microphones for speeches and bands.",
        city: "Lapu-Lapu",
        category: "sound",
        imageUrl: "/images/stock/34237.png",
        rate: 650_000,
        stock: 5,
        minimum: 1,
        capacity: 1,
        address: "ML Quezon National Hwy, Lapu-Lapu",
        unit: "kit",
        coverage: ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay"],
        policies: "Includes an on-site audio technician for up to 6 event hours.",
        delivery: "Delivered and sound-checked 2 hours prior to program start.",
        care: "Covered shelter required for the mixer console during outdoor events.",
        lat: 10.313,
        lng: 123.964,
        published: true,
        paused: false,
        blocks: {},
      },
    ];

    for (const listing of seededListings) {
      upsertListing(listing);
    }

    const ensureUser = (opts: {
      id: string;
      name: string;
      email: string;
      password: string;
      verified: boolean;
      saved: Array<string>;
    }) => {
      const existing = state.users.find(
        (u) => u.email.toLowerCase() === opts.email.toLowerCase(),
      );
      if (existing) {
        if (opts.verified && !existing.verified) {
          existing.verified = true;
        }
        return existing;
      }
      const created = {
        id: opts.id,
        name: opts.name,
        email: opts.email,
        password: hashPassword(opts.password),
        verified: opts.verified,
        saved: opts.saved,
      };
      state.users.push(created);
      return created;
    };

    const charles = ensureUser({
      id: "user-admin-charles",
      name: "Charles Argawanon",
      email: "charlesjadeargawanon@gmail.com",
      password: "yard-admin-2026",
      verified: true,
      saved: canopy ? [canopy.id] : [],
    });

    const andrea = ensureUser({
      id: "user-seed-andrea",
      name: "Andrea Villanueva",
      email: "andrea.villanueva@cebu-events.ph",
      password: "yard-seed-user-2026",
      verified: true,
      saved: palm ? [palm.id] : [],
    });

    const miguel = ensureUser({
      id: "user-seed-miguel",
      name: "Miguel Santos",
      email: "miguel.santos@mandaue-tech.ph",
      password: "yard-seed-user-2026",
      verified: true,
      saved: loft ? [loft.id] : [],
    });

    const clarisse = ensureUser({
      id: "user-seed-clarisse",
      name: "Clarisse Lim",
      email: "clarisse.lim@talisay-weddings.ph",
      password: "yard-seed-user-2026",
      verified: false,
      saved: [],
    });

    const upsertRequest = (req: YardRequest) => {
      const idx = state.requests.findIndex((r) => r.id === req.id);
      if (idx === -1) {
        state.requests.push(req);
      } else {
        state.requests[idx] = req;
      }
    };

    const expires = new Date(Date.now() + 5 * 86_400_000).toISOString();

    if (canopy) {
      const confirmedQuote = {
        rental: 2_400_000,
        delivery: 0,
        terms: "50% reservation deposit directly via bank transfer. Balance 7 days before event.",
        expires,
        version: 1,
        date: "2027-01-18",
        endDate: "2027-01-18",
        quantity: 1,
        guests: 140,
      };
      upsertRequest({
        id: "YRD-SEED-1001",
        organizerId: andrea.id,
        businessId: canopy.businessId,
        listingId: canopy.id,
        date: "2027-01-18",
        endDate: "2027-01-18",
        quantity: 1,
        guests: 140,
        city: "Lapu-Lapu",
        name: andrea.name,
        email: andrea.email,
        phone: "+63 917 555 0141",
        notes: "Annual leadership town hall and sunset dinner.",
        created: "2026-12-08T09:15:00.000Z",
        status: "confirmed",
        quote: confirmedQuote,
        confirmedQuote,
        revision: null,
        history: [
          { at: "2026-12-08T09:15:00.000Z", message: "Booking request sent." },
          { at: "2026-12-08T11:40:00.000Z", message: "Quote v1 sent by business." },
          { at: "2026-12-08T14:05:00.000Z", message: "Quote accepted and date reserved." },
        ],
        direct: false,
        acknowledged: true,
        disputed: "",
      });
    }

    if (palm) {
      upsertRequest({
        id: "YRD-SEED-1002",
        organizerId: miguel.id,
        businessId: palm.businessId,
        listingId: palm.id,
        date: "2027-02-06",
        endDate: "2027-02-07",
        quantity: 1,
        guests: 95,
        city: "Cebu City",
        name: miguel.name,
        email: miguel.email,
        phone: "+63 917 555 0198",
        notes: "Two-day product summit with outdoor welcome cocktails.",
        created: "2026-12-09T06:30:00.000Z",
        status: "quoted",
        quote: {
          rental: 3_600_000,
          delivery: 0,
          terms: "Includes garden lighting and 2-hour ingress before event.",
          expires,
          version: 1,
          date: "2027-02-06",
          endDate: "2027-02-07",
          quantity: 1,
          guests: 95,
        },
        confirmedQuote: null,
        revision: null,
        history: [
          { at: "2026-12-09T06:30:00.000Z", message: "Booking request sent." },
          { at: "2026-12-09T08:10:00.000Z", message: "Quote v1 sent by business." },
        ],
        direct: false,
        acknowledged: false,
        disputed: "",
      });
    }

    if (loft) {
      upsertRequest({
        id: "YRD-SEED-1003",
        organizerId: charles.id,
        businessId: loft.businessId,
        listingId: loft.id,
        date: "2027-01-25",
        endDate: "2027-01-25",
        quantity: 1,
        guests: 45,
        city: "Mandaue",
        name: charles.name,
        email: charles.email,
        phone: "+63 917 555 0101",
        notes: "Design workshop and afternoon demo day.",
        created: "2026-12-10T03:00:00.000Z",
        status: "pending",
        quote: null,
        confirmedQuote: null,
        revision: null,
        history: [{ at: "2026-12-10T03:00:00.000Z", message: "Booking request sent." }],
        direct: false,
        acknowledged: false,
        disputed: "",
      });
    }

    if (tent) {
      const disputedQuote = {
        rental: 600_000,
        delivery: 120_000,
        terms: "Delivery and teardown included in Mandaue.",
        expires,
        version: 1,
        date: "2027-01-22",
        endDate: "2027-01-22",
        quantity: 4,
        guests: 1,
      };
      upsertRequest({
        id: "YRD-SEED-1004",
        organizerId: andrea.id,
        businessId: tent.businessId,
        listingId: tent.id,
        date: "2027-01-22",
        endDate: "2027-01-22",
        quantity: 4,
        guests: 1,
        city: "Mandaue",
        name: andrea.name,
        email: andrea.email,
        phone: "+63 917 555 0141",
        notes: "Direct phone booking for 4 canopy tents.",
        created: "2026-12-07T10:20:00.000Z",
        status: "confirmed",
        quote: disputedQuote,
        confirmedQuote: disputedQuote,
        revision: null,
        history: [
          { at: "2026-12-07T10:20:00.000Z", message: "Direct booking recorded by business." },
          {
            at: "2026-12-08T04:15:00.000Z",
            message: "Organizer flagged delivery fee mismatch for correction.",
          },
        ],
        direct: true,
        acknowledged: false,
        disputed: "Agreed delivery fee over phone was ₱800, not ₱1,200.",
      });
    }

    if (chairs) {
      const completedQuote = {
        rental: 350_000,
        delivery: 50_000,
        terms: "Standard pickup next morning by 9 AM.",
        expires,
        version: 1,
        date: "2026-11-28",
        endDate: "2026-11-28",
        quantity: 100,
        guests: 1,
      };
      upsertRequest({
        id: "YRD-SEED-1005",
        organizerId: miguel.id,
        businessId: chairs.businessId,
        listingId: chairs.id,
        date: "2026-11-28",
        endDate: "2026-11-28",
        quantity: 100,
        guests: 1,
        city: "Cebu City",
        name: miguel.name,
        email: miguel.email,
        phone: "+63 917 555 0198",
        notes: "100 white folding chairs for outdoor ceremony.",
        created: "2026-11-12T08:00:00.000Z",
        status: "completed",
        quote: completedQuote,
        confirmedQuote: completedQuote,
        revision: null,
        history: [
          { at: "2026-11-12T08:00:00.000Z", message: "Booking request sent." },
          { at: "2026-11-12T10:00:00.000Z", message: "Quote accepted and stock reserved." },
          { at: "2026-11-29T02:00:00.000Z", message: "Marked completed." },
        ],
        direct: false,
        acknowledged: true,
        disputed: "",
      });
    }

    const ensureEmail = (job: {
      id: string;
      to: string;
      subject: string;
      text: string;
      sent: boolean;
      retryAt: number;
    }) => {
      if (!state.emailJobs.some((e) => e.id === job.id)) {
        state.emailJobs.push(job);
      }
    };

    ensureEmail({
      id: "mail-seed-1",
      to: andrea.email,
      subject: "Your booking for Canopy Pavilion is confirmed (YRD-SEED-1001)",
      text: "Your quote has been accepted and January 18, 2027 is reserved.",
      sent: true,
      retryAt: 0,
    });
    ensureEmail({
      id: "mail-seed-2",
      to: miguel.email,
      subject: "New quote ready for Palm Garden (YRD-SEED-1002)",
      text: "Palm Garden Events sent a quote for February 6–7, 2027.",
      sent: true,
      retryAt: 0,
    });
    ensureEmail({
      id: "mail-seed-3",
      to: clarisse.email,
      subject: "Verify your Yard email address",
      text: "Confirm your email address to start sending booking requests.",
      sent: false,
      retryAt: Date.now() + 60_000,
    });

    return {
      businesses: state.businesses.length,
      listings: state.listings.length,
      users: state.users.length,
      requests: state.requests.length,
      emailJobs: state.emailJobs.length,
      adminEmail: charles.email,
      adminVerified: charles.verified,
    };
  });

  // oxlint-disable-next-line no-console -- CLI seed script output.
  console.log("Seeded Yard admin data:", summary);
}

try {
  await seed();
  process.exit(0);
} catch (error: unknown) {
  // oxlint-disable-next-line no-console -- CLI seed script error.
  console.error("Seed failed:", error);
  process.exit(1);
}
