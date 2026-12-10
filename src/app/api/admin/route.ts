import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminEmail } from "@/lib/admin-auth";
import { flushMail } from "@/lib/yard-mail";
import { getSnapshot, sessionToken } from "@/lib/yard-service";
import { transact } from "@/lib/yard-store";

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("toggle_pause"), listingId: z.string().min(1) }),
  z.object({ action: z.literal("toggle_publish"), listingId: z.string().min(1) }),
  z.object({ action: z.literal("verify_user"), userId: z.string().min(1) }),
  z.object({ action: z.literal("resolve_dispute"), requestId: z.string().min(1) }),
  z.object({ action: z.literal("flush_mail") }),
]);

async function buildAdminSnapshot() {
  const publicSnapshot = await getSnapshot(await sessionToken());

  return transact((state) => {
    const mergedBusinesses = new Map(publicSnapshot.businesses.map((b) => [b.id, b]));
    for (const b of state.businesses) {
      mergedBusinesses.set(b.id, b);
    }
    const allBusinesses = [...mergedBusinesses.values()];

    const mergedListings = new Map(publicSnapshot.listings.map((l) => [l.id, l]));
    for (const l of state.listings) {
      mergedListings.set(l.id, l);
    }
    const allListings = [...mergedListings.values()];

    const businessById = new Map(allBusinesses.map((b) => [b.id, b]));
    const listingById = new Map(allListings.map((l) => [l.id, l]));

    const confirmedVolumeCentavos = state.requests.reduce((sum, req) => {
      if (req.status !== "confirmed" && req.status !== "completed") {
        return sum;
      }
      const quote = req.confirmedQuote ?? req.quote;
      return sum + (quote ? quote.rental + quote.delivery : 0);
    }, 0);

    const statusCounts: Record<string, number> = {};
    let disputedCount = 0;
    for (const req of state.requests) {
      statusCounts[req.status] = (statusCounts[req.status] ?? 0) + 1;
      if (req.disputed) {
        disputedCount += 1;
      }
    }

    const users = state.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      verified: u.verified,
      savedCount: u.saved.length,
      businessCount: allBusinesses.filter((b) => b.ownerId === u.id).length,
      requestCount: state.requests.filter((r) => r.organizerId === u.id).length,
    }));

    const businesses = allBusinesses.map((b) => ({
      id: b.id,
      name: b.name,
      city: b.city,
      email: b.email,
      phone: b.phone,
      coverage: b.coverage,
      listingCount: allListings.filter((l) => l.businessId === b.id).length,
      requestCount: state.requests.filter((r) => r.businessId === b.id).length,
    }));

    const listings = allListings.map((l) => ({
      id: l.id,
      slug: l.slug,
      name: l.name,
      kind: l.kind,
      city: l.city,
      category: l.category,
      businessId: l.businessId,
      businessName: businessById.get(l.businessId)?.name ?? "Unknown business",
      rate: l.rate,
      stock: l.stock,
      unit: l.unit,
      published: l.published,
      paused: l.paused,
      blockedDays: Object.keys(l.blocks).length,
    }));

    const requests = [...state.requests]
      .sort((a, b) => b.created.localeCompare(a.created))
      .map((r) => {
        const listing = listingById.get(r.listingId);
        const quote = r.confirmedQuote ?? r.quote;
        return {
          id: r.id,
          listingId: r.listingId,
          listingName: listing?.name ?? "Listing",
          listingSlug: listing?.slug ?? "",
          listingKind: listing?.kind ?? "venue",
          businessName: businessById.get(r.businessId)?.name ?? "Unknown business",
          organizerName: r.name,
          organizerEmail: r.email,
          date: r.date,
          endDate: r.endDate ?? "",
          city: r.city,
          status: r.status,
          direct: r.direct,
          disputed: r.disputed,
          totalCentavos: quote ? quote.rental + quote.delivery : null,
          created: r.created,
        };
      });

    const emailJobs = [...state.emailJobs]
      .reverse()
      .slice(0, 50)
      .map((job) => ({
        id: job.id,
        to: job.to,
        subject: job.subject,
        sent: job.sent,
        retryAt: job.retryAt,
      }));

    return {
      metrics: {
        totalUsers: state.users.length,
        verifiedUsers: state.users.filter((u) => u.verified).length,
        totalBusinesses: allBusinesses.length,
        totalListings: allListings.length,
        liveListings: allListings.filter((l) => l.published && !l.paused).length,
        pausedListings: allListings.filter((l) => l.paused).length,
        draftListings: allListings.filter((l) => !l.published).length,
        totalRequests: state.requests.length,
        disputedRequests: disputedCount,
        confirmedVolumeCentavos,
        pendingEmails: state.emailJobs.filter((j) => !j.sent).length,
        statusCounts,
      },
      users,
      businesses,
      listings,
      requests,
      emailJobs,
    };
  });
}

async function requireAdmin() {
  const publicSnapshot = await getSnapshot(await sessionToken());
  if (!publicSnapshot.user) {
    return {
      error: NextResponse.json(
        { error: "Sign in to access the admin console.", code: "unauthenticated" },
        { status: 401 },
      ),
    };
  }
  if (!isAdminEmail(publicSnapshot.user.email)) {
    return {
      error: NextResponse.json(
        { error: "Admin access is restricted to authorized accounts.", code: "forbidden" },
        { status: 403 },
      ),
    };
  }
  return { publicSnapshot };
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return auth.error;
    }
    const snapshot = await buildAdminSnapshot();
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    // oxlint-disable-next-line no-console -- Server-side diagnostics contain no payloads.
    console.error("Admin snapshot failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Unable to load admin data." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || (origin !== request.nextUrl.origin && origin !== process.env.APP_URL)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const auth = await requireAdmin();
    if ("error" in auth) {
      return auth.error;
    }
    const parsed = adminActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid admin action." },
        { status: 400 },
      );
    }

    const command = parsed.data;
    if (command.action === "flush_mail") {
      await flushMail();
    } else {
      const publicSnapshot = await getSnapshot(await sessionToken());
      await transact((state) => {
        if (command.action === "toggle_pause" || command.action === "toggle_publish") {
          let listing = state.listings.find((l) => l.id === command.listingId);
          if (!listing) {
            const seeded = publicSnapshot.listings.find((l) => l.id === command.listingId);
            if (seeded) {
              listing = { ...seeded, blocks: { ...seeded.blocks } };
              state.listings.push(listing);
            }
          }
          if (listing) {
            if (command.action === "toggle_pause") {
              listing.paused = !listing.paused;
            } else {
              listing.published = !listing.published;
            }
          }
        } else if (command.action === "verify_user") {
          const user = state.users.find((u) => u.id === command.userId);
          if (user) {
            user.verified = true;
          }
        } else if (command.action === "resolve_dispute") {
          const req = state.requests.find((r) => r.id === command.requestId);
          if (req && req.disputed) {
            req.disputed = "";
            req.history.push({
              at: new Date().toISOString(),
              message: "Dispute marked resolved by admin.",
            });
          }
        }
      });
    }

    const snapshot = await buildAdminSnapshot();
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // oxlint-disable-next-line no-console -- Server-side diagnostics contain no payloads.
    console.error("Admin action failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Unable to complete admin action." }, { status: 500 });
  }
}
