"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useYard, SaveButton } from "./yard-provider";
import { AuthGate, ErrorMessage, ListingCard, Loading, Page, Panel, Row } from "./yard-ui";
import { EventDateFields } from "./event-date-fields";
import { formatDateRange, formatPesos, METRO_CEBU_CITIES } from "@/lib/format";
export function SavedItems() {
  return (
    <AuthGate>
      <SavedContent />
    </AuthGate>
  );
}
function SavedContent() {
  const { data } = useYard();
  const [tab, setTab] = useState("listings");
  if (!data?.user) {
    return <Loading />;
  }
  const saved = data.user.saved;
  const listings = data.listings.filter((l) => saved.includes(l.id) && l.published && !l.paused),
    businesses = data.businesses.filter((b) => saved.includes(b.id));
  return (
    <Page title="Saved" description="Keep the places and businesses you want to come back to.">
      <div className="catalog-tabs">
        <button
          type="button"
          className="secondary-button"
          aria-pressed={tab === "listings"}
          onClick={() => setTab("listings")}
        >
          Listings ({listings.length})
        </button>
        <button
          type="button"
          className="secondary-button"
          aria-pressed={tab === "businesses"}
          onClick={() => setTab("businesses")}
        >
          Businesses ({businesses.length})
        </button>
        <Link className="secondary-button" href="/requests">
          My requests
        </Link>
      </div>
      {tab === "listings" ? (
        <div className="yard-listings-grid">
          {listings.map((l) => (
            <div className="yard-saved-card" key={l.id}>
              <ListingCard listing={l} />
              <SaveButton id={l.id} />
            </div>
          ))}
        </div>
      ) : (
        businesses.map((b) => (
          <article className="request-list-row" key={b.id}>
            <div>
              <h2>{b.name}</h2>
              <p>
                {b.city} · {b.email}
              </p>
            </div>
            <Link className="secondary-button" href={"/businesses/" + b.id}>
              View business
            </Link>
            <SaveButton id={b.id} />
          </article>
        ))
      )}
      {(tab === "listings" ? !listings.length : !businesses.length) ? (
        <Panel title={tab === "listings" ? "No saved listings yet" : "No saved businesses yet"}>
          <p>Save something you like while browsing the map or a business storefront.</p>
          <Link className="primary-button" href="/map">
            Explore map
          </Link>
        </Panel>
      ) : null}
    </Page>
  );
}
export function Account() {
  return (
    <AuthGate>
      <AccountContent />
    </AuthGate>
  );
}
function AccountContent() {
  const { data, act } = useYard();
  const router = useRouter();
  const [error, setError] = useState("");
  if (!data?.user) {
    return <Loading />;
  }
  const b = data.businesses.find((b) => b.ownerId === data.user?.id);
  return (
    <Page
      title="Your Yard account"
      description="One sign-in, with organizer activity and business management kept separate."
    >
      <div className="yard-two-column">
        <div className="yard-stack">
          <Panel title="Updates">
            {data.notifications.length ? (
              <div className="notification-list">
                {data.notifications.map((n) => (
                  <Link href={n.href} key={n.id}>
                    <strong>{n.message}</strong>
                    <time>{new Date(n.created).toLocaleString("en-PH")}</time>
                  </Link>
                ))}
              </div>
            ) : (
              <p>No updates yet. Replies to your requests and booking changes will appear here.</p>
            )}
          </Panel>
          <Panel title="Choose a workspace">
            <div className="yard-actions">
              <Link className="primary-button" href="/requests">
                Organizer requests
              </Link>
              <Link className="secondary-button" href="/saved">
                Saved listings &amp; businesses
              </Link>
              <Link className="secondary-button" href={b ? "/host/dashboard" : "/host/profile"}>
                {b ? `${b.name} workspace` : "Add a business profile"}
              </Link>
            </div>
          </Panel>
        </div>
        <Panel title="Account settings">
          <dl>
            <Row label="Name" value={data.user.name} />
            <Row label="Email" value={data.user.email} />
            <Row
              label="Email status"
              value={data.user.verified ? "Verified" : "Verification needed"}
            />
          </dl>
          <div className="yard-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                const exportData = {
                  user: data.user,
                  requests: data.requests,
                  notifications: data.notifications,
                  businesses: data.businesses.filter((biz) => biz.ownerId === data.user?.id),
                };
                const url = URL.createObjectURL(
                  new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" }),
                );
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = "yard-account.json";
                anchor.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download my account activity
            </button>
            <Link className="secondary-button" href="/forgot-password">
              Change password
            </Link>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                void (async () => {
                  try {
                    await act({ action: "signout" });
                    router.push("/");
                    router.refresh();
                  } catch (error_) {
                    setError(error_ instanceof Error ? error_.message : "Unable to sign out.");
                  }
                })();
              }}
            >
              Sign out
            </button>
          </div>
          <ErrorMessage message={error} />
        </Panel>
      </div>
    </Page>
  );
}
export function BusinessRecords() {
  return (
    <AuthGate business>
      <RecordsContent />
    </AuthGate>
  );
}
function RecordsContent() {
  const { data, act } = useYard();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  if (!data?.user) {
    return <Loading />;
  }
  const owned = new Set(
    data.businesses.filter((b) => b.ownerId === data.user?.id).map((b) => b.id),
  );
  const listings = data.listings.filter((l) => owned.has(l.businessId) && l.published && !l.paused);
  const l = listings.find((l) => l.id === selected) || listings[0];
  const bookings = data.requests.filter(
    (r) => owned.has(r.businessId) && ["confirmed", "completed", "cancelled"].includes(r.status),
  );
  return (
    <Page
      business
      title="Booking records & Yard fees"
      description="Record fulfilment and bookings arranged through direct contact. Rental payments remain between you and the customer."
    >
      <Panel title="Yard commission">
        <dl>
          <Row label="Commission configuration" value="Not configured" />
          <Row label="Amount due" value="No invoice issued" />
        </dl>
        <p>
          The commission basis, rate, billable event and settlement rules must be agreed before Yard
          charges fees. These are not added to the customer’s rental total.
        </p>
      </Panel>
      <section>
        <h2>Recorded bookings</h2>
        {bookings.length ? (
          <div className="request-list">
            {bookings.map((r) => (
              <Link className="request-list-row" href={"/host/requests/" + r.id} key={r.id}>
                <div>
                  <h3>{data.listings.find((l) => l.id === r.listingId)?.name}</h3>
                  <p>
                    {r.name} · {formatDateRange(r.date, r.endDate)} · {r.status}
                    {r.direct ? " · Recorded directly" : ""}
                  </p>
                </div>
                <strong>
                  {r.confirmedQuote
                    ? formatPesos(r.confirmedQuote.rental + r.confirmedQuote.delivery)
                    : r.quote
                      ? formatPesos(r.quote.rental + r.quote.delivery)
                      : "Quote pending"}
                </strong>
              </Link>
            ))}
          </div>
        ) : (
          <p>No confirmed bookings yet.</p>
        )}
      </section>
      {l ? (
        <Panel title="Record a booking arranged directly">
          <p>
            Use this after agreeing with the customer by phone, email or social message. The
            organizer must have a verified Yard account so they can acknowledge the record.
          </p>
          <form
            className="yard-form"
            onSubmit={(e) => {
              void (async () => {
                e.preventDefault();
                setError("");
                setBusy(true);
                const f = new FormData(e.currentTarget);
                try {
                  const result = await act({
                    action: "direct",
                    listingId: l.id,
                    date: String(f.get("date")),
                    endDate: String(f.get("endDate") || "") || undefined,
                    quantity: l.kind === "venue" ? 1 : Number(f.get("quantity")),
                    guests: l.kind === "venue" ? Number(f.get("guests")) : 1,
                    city: METRO_CEBU_CITIES.find((c) => c === String(f.get("city"))) || l.city,
                    name: String(f.get("name")),
                    email: String(f.get("email")),
                    phone: String(f.get("phone")),
                    notes: String(f.get("notes") || ""),
                    rental: Math.round(Number(f.get("rental")) * 100),
                    delivery:
                      l.kind === "venue" ? 0 : Math.round(Number(f.get("delivery") || 0) * 100),
                  });
                  if (result.href) {
                    router.push(result.href);
                  }
                } catch (error_) {
                  setError(error_ instanceof Error ? error_.message : "Unable to record booking.");
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            <label className="form-field">
              <span>Listing</span>
              <select value={l.id} onChange={(e) => setSelected(e.target.value)}>
                {listings.map((l) => (
                  <option value={l.id} key={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <EventDateFields required />
            <div className="field-grid">
              <label className="form-field">
                <span>{l.kind === "venue" ? "Guests" : "Quantity"}</span>
                <input
                  name={l.kind === "venue" ? "guests" : "quantity"}
                  type="number"
                  min={l.kind === "venue" ? 1 : l.minimum}
                  required
                />
              </label>
            </div>
            {l.kind === "equipment" ? (
              <label className="form-field">
                <span>Event location</span>
                <select name="city" defaultValue={l.coverage[0] || l.city}>
                  {l.coverage.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="form-field">
              <span>Organizer name</span>
              <input name="name" required />
            </label>
            <label className="form-field">
              <span>Organizer email</span>
              <input name="email" type="email" required />
            </label>
            <label className="form-field">
              <span>Organizer phone</span>
              <input name="phone" type="tel" minLength={5} required />
            </label>
            <div className="field-grid">
              <label className="form-field">
                <span>Agreed rental total for all days (₱)</span>
                <input name="rental" type="number" min={0} step="0.01" required />
              </label>
              {l.kind === "equipment" ? (
                <label className="form-field">
                  <span>Delivery (₱)</span>
                  <input name="delivery" type="number" min={0} step="0.01" defaultValue={0} />
                </label>
              ) : null}
            </div>
            <label className="form-field">
              <span>Agreed arrangements (optional)</span>
              <textarea name="notes" rows={3} />
            </label>
            <ErrorMessage message={error} />
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? "Recording…" : "Record booking & reserve stock"}
            </button>
            <p className="fine-print">
              We check availability and duplicates before reserving stock. The organizer receives a
              record to acknowledge or flag for correction. No payment is processed.
            </p>
          </form>
        </Panel>
      ) : (
        <Link className="primary-button" href="/host/listings/new">
          Publish a listing first
        </Link>
      )}
    </Page>
  );
}
