"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { useYard } from "./yard-provider";
import { AuthGate, ErrorMessage, Loading, Notice, Page, Panel, Row, listingHref } from "./yard-ui";
import { EventDateFields } from "./event-date-fields";
import { getEventDates } from "@/lib/event-range";
import { formatDateRange, formatPesos } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/yard-model";
import type { Command, Listing, YardRequest } from "@/lib/yard-model";
import { isMetroCebuCity } from "@/lib/format";
import { getManilaCurrentDate } from "@/lib/validation";
function RequestSummary({
  listing: l,
  request: r,
  businessName,
}: {
  listing: Listing;
  request: Pick<YardRequest, "date" | "endDate" | "quantity" | "guests" | "city">;
  businessName: string;
}) {
  return (
    <div className="request-summary">
      <img src={l.imageUrl} alt={l.name} />
      <div>
        <h2>{l.name}</h2>
        <p>
          {businessName} · {l.city}
        </p>
        <p>
          {formatDateRange(r.date, r.endDate)} ·{" "}
          {l.kind === "venue" ? r.guests + " guests" : r.quantity + " " + l.unit + "s"} · {r.city}
        </p>
      </div>
    </div>
  );
}
export function NewRequest() {
  return (
    <AuthGate>
      <NewRequestForm />
    </AuthGate>
  );
}
function NewRequestForm() {
  const { data, act } = useYard();
  const sp = useSearchParams();
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (!data?.user) {
    return <Loading />;
  }
  const l = data.listings.find((l) => l.id === sp.get("listing"));
  if (!l) {
    return (
      <Page title="Choose a listing first">
        <Link className="primary-button" href="/map">
          Explore map
        </Link>
      </Page>
    );
  }
  const business = data.businesses.find((b) => b.id === l.businessId);
  const date = sp.get("date") || "";
  const endDate = sp.get("endDate") || undefined;
  const days = getEventDates(date, endDate).length || 1;
  const cityRaw = sp.get("city");
  const city = isMetroCebuCity(cityRaw) ? cityRaw : l.city;
  const quantity = l.kind === "venue" ? 1 : Number(sp.get("qty")) || l.minimum;
  const guests = Number(sp.get("guests")) || 50;
  const draftKey = "yard:request-draft:" + l.id + ":" + date + (endDate ? ":" + endDate : "");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!l || !data?.user) {
      return;
    }
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await act({
        action: "request",
        listingId: l.id,
        date,
        endDate,
        city,
        quantity,
        guests,
        name: String(f.get("name")),
        phone: String(f.get("phone")),
        notes: String(f.get("notes") || ""),
      });
      sessionStorage.removeItem(draftKey);
      if (result.href) {
        router.push(result.href);
      }
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to send request.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      title="Review your request"
      description={"One more check before we send this to " + business?.name + "."}
    >
      <RequestSummary
        listing={l}
        request={{ date, endDate, quantity, guests, city }}
        businessName={business?.name || ""}
      />
      <div className="yard-two-column">
        <form className="yard-form" onSubmit={(event) => void submit(event)}>
          <label className="form-field">
            <span>Your name</span>
            <input name="name" defaultValue={data.user.name} autoComplete="name" required />
          </label>
          <label className="form-field">
            <span>Email</span>
            <input type="email" value={data.user.email} readOnly />
          </label>
          <label className="form-field">
            <span>Phone</span>
            <input name="phone" autoComplete="tel" type="tel" required minLength={5} />
          </label>
          <label className="form-field">
            <span>Event notes (optional)</span>
            <textarea
              name="notes"
              rows={4}
              maxLength={4000}
              defaultValue={
                typeof window === "undefined" ? "" : sessionStorage.getItem(draftKey) || ""
              }
              onChange={(e) => sessionStorage.setItem(draftKey, e.target.value)}
            />
          </label>
          <Notice>
            Your date, quantity, event location and contact details are shared with this business.
            Read our <Link href="/privacy">Privacy Policy</Link>.
          </Notice>
          <p className="fine-print">
            By sending this request, you agree to Yard’s <Link href="/terms">Terms</Link>.
          </p>
          <ErrorMessage message={error} />
          <div className="yard-actions">
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? "Sending…" : "Send booking request"}
            </button>
            <Link
              className="secondary-button"
              href={
                listingHref(l) +
                "?" +
                new URLSearchParams({
                  date,
                  endDate: endDate || "",
                  qty: String(quantity),
                  guests: String(guests),
                  city,
                })
              }
            >
              Back to listing
            </Link>
          </div>
        </form>
        <Panel title="What happens next">
          <dl>
            <Row label="Indicative rental" value={formatPesos(l.rate * quantity * days)} />
          </dl>
          <p>The business sends a final quote, including any delivery charges and its own terms.</p>
          <p>
            Review and accept the quote. We recheck availability before confirming your reservation.
          </p>
          <p>Arrange payment and fulfilment directly. Yard collects no rental payment.</p>
        </Panel>
      </div>
    </Page>
  );
}
export function RequestsList({ business = false }: { business?: boolean }) {
  return (
    <AuthGate business={business}>
      <RequestsContent business={business} />
    </AuthGate>
  );
}
function RequestsContent({ business }: { business: boolean }) {
  const { data } = useYard();
  const [filter, setFilter] = useState("all");
  if (!data?.user) {
    return <Loading />;
  }
  const owned = new Set(
    data.businesses.filter((b) => b.ownerId === data.user?.id).map((b) => b.id),
  );
  const requests = data.requests.filter(
    (r) =>
      (business ? owned.has(r.businessId) : r.organizerId === data.user?.id) &&
      (filter === "all" || r.status === filter),
  );
  return (
    <Page
      business={business}
      title={business ? "Booking requests" : "My requests"}
      description={
        business
          ? "Review event details and send quotes. Organizer acceptance confirms availability."
          : "Track requests, review quotes and manage your confirmed bookings."
      }
    >
      <div className="request-filter-bar">
        <label className="form-field">
          <span>Show</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All requests</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {business ? (
          <Link className="secondary-button" href="/host/listings/new">
            Add a listing
          </Link>
        ) : (
          <Link className="secondary-button" href="/map">
            Find a venue or rental
          </Link>
        )}
      </div>
      {requests.length ? (
        <div className="request-list">
          {requests.map((r) => {
            const l = data.listings.find((l) => l.id === r.listingId);
            if (!l) {
              return null;
            }
            return (
              <article key={r.id} className="request-list-row">
                <img src={l.imageUrl} alt={l.name} />
                <div>
                  <span className="status-pill" data-status={r.status}>
                    {STATUS_LABELS[r.status]}
                  </span>
                  <h2>{l.name}</h2>
                  <p>
                    {formatDateRange(r.date, r.endDate)} ·{" "}
                    {l.kind === "venue" ? r.guests + " guests" : r.quantity + " " + l.unit + "s"} ·{" "}
                    {r.city}
                  </p>
                  <p className="fine-print">
                    {business ? r.name : data.businesses.find((b) => b.id === r.businessId)?.name} ·{" "}
                    {r.id}
                  </p>
                </div>
                <Link
                  className="secondary-button"
                  href={(business ? "/host/requests/" : "/requests/") + r.id}
                >
                  {r.status === "quoted" && !business ? "Review quote" : "View request"}
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <Panel title={filter === "all" ? "No requests yet" : "No requests with this status"}>
          <p>
            {business
              ? "Requests from organizers will appear here after you publish a listing."
              : "Choose a listing on the map to send your first request."}
          </p>
        </Panel>
      )}
      <Notice>
        A confirmed booking is not a payment receipt. Arrange payment, delivery, setup and
        collection directly with the business.
      </Notice>
    </Page>
  );
}
export function RequestDetail({ id, business = false }: { id: string; business?: boolean }) {
  return (
    <AuthGate business={business}>
      <RequestDetailContent id={id} business={business} />
    </AuthGate>
  );
}
function RequestDetailContent({ id, business }: { id: string; business: boolean }) {
  const { data, act } = useYard();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState<"cancel" | "withdraw" | null>(null),
    [change, setChange] = useState(false),
    [dispute, setDispute] = useState(false);
  const [notice, setNotice] = useState("");
  if (!data?.user) {
    return <Loading />;
  }
  const r = data.requests.find((r) => r.id === id);
  const b = data.businesses.find((b) => b.id === r?.businessId);
  const l = data.listings.find((l) => l.id === r?.listingId);
  if (!r || !l || (business ? b?.ownerId !== data.user.id : r.organizerId !== data.user.id)) {
    return (
      <Page title="Request not found" business={business}>
        <Link href={business ? "/host/dashboard" : "/requests"}>Back to requests</Link>
      </Page>
    );
  }
  async function run(command: Command) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await act(command);
      setConfirm(null);
      setChange(false);
      setDispute(false);
      setNotice("Changes saved.");
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to update request.");
    } finally {
      setBusy(false);
    }
  }
  const q = r.quote;
  const canReview =
    q &&
    (r.status === "quoted" ||
      (r.status === "confirmed" &&
        r.revision &&
        q.version > r.revision.quoteVersion &&
        q.date === r.revision.date &&
        (q.endDate || q.date) === (r.revision.endDate || r.revision.date) &&
        q.quantity === r.revision.quantity &&
        q.guests === r.revision.guests));
  const terminal = ["withdrawn", "declined", "cancelled", "expired", "completed"].includes(
    r.status,
  );
  return (
    <Page
      business={business}
      title={
        business
          ? r.name + " · " + r.id
          : r.status === "pending"
            ? "Your request has been sent"
            : r.status === "quoted"
              ? "Review the business’s quote"
              : STATUS_LABELS[r.status] + " · " + l.name
      }
      description={r.id}
    >
      <span className="status-pill" data-status={r.status}>
        {STATUS_LABELS[r.status]}
        {r.revision ? " · Change requested" : ""}
      </span>
      <RequestSummary listing={l} request={r} businessName={b?.name || ""} />
      <ErrorMessage message={error} />
      {notice ? <p role="status">{notice}</p> : null}
      {r.status === "pending" ? (
        <Notice>
          {r.revision
            ? "A revised quote is being prepared."
            : "The business will review your event details and send a quote."}{" "}
          No stock is held until you accept the quote.
        </Notice>
      ) : null}
      {r.status === "confirmed" ? (
        <Notice>
          Availability is reserved for {formatDateRange(r.date, r.endDate)}
          {l.kind === "equipment" ? " for " + r.quantity + " " + l.unit + "s" : ""}. Coordinate
          payment and fulfilment directly with {b?.name}. This is not a payment receipt.
        </Notice>
      ) : null}
      {r.status === "expired" ? (
        <Notice>
          This quote expired without a reservation. You can send a fresh request or ask the business
          for a new quote.
        </Notice>
      ) : null}
      {terminal && r.status !== "expired" ? (
        <Notice>
          {r.status === "cancelled"
            ? "Reserved availability has been released. Any refund is handled directly with the business."
            : r.status === "completed"
              ? "Fulfilment was recorded by the business. No rental payment was collected by Yard."
              : "No reservation exists for this request."}
        </Notice>
      ) : null}
      {r.status === "confirmed" && r.revision ? (
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => void run({ action: "transition", id, to: "reject_revision" })}
        >
          Decline change & keep original booking
        </button>
      ) : null}
      <div className="yard-two-column">
        <div className="yard-stack">
          {r.status === "confirmed" && r.revision && r.confirmedQuote ? (
            <Panel title="Current confirmed booking">
              <dl>
                <Row label="Reserved dates" value={formatDateRange(r.date, r.endDate)} />
                <Row
                  label="Agreed total"
                  value={formatPesos(r.confirmedQuote.rental + r.confirmedQuote.delivery)}
                />
              </dl>
              <p>This booking stays confirmed while the change is reviewed.</p>
            </Panel>
          ) : null}
          {q ? (
            <Panel
              title={
                r.revision && q.version > r.revision.quoteVersion
                  ? "Revised business quote"
                  : "Final business quote"
              }
            >
              <dl>
                <Row label="Event dates" value={formatDateRange(q.date, q.endDate)} />
                <Row
                  label={l.kind === "venue" ? "Guests" : "Quantity"}
                  value={l.kind === "venue" ? q.guests : q.quantity}
                />
                <Row label="Rental" value={formatPesos(q.rental)} />
                {l.kind === "equipment" ? (
                  <Row label="Delivery" value={formatPesos(q.delivery)} />
                ) : null}
                <Row
                  label="Total agreed with business"
                  value={<strong>{formatPesos(q.rental + q.delivery)}</strong>}
                />
              </dl>
              <p className="preserve-lines">
                {q.terms || "No additional business terms attached."}
              </p>
              {r.status === "quoted" || r.revision ? (
                <p className="fine-print">
                  Quote version {q.version} · Valid until{" "}
                  {new Date(q.expires).toLocaleString("en-PH")}
                </p>
              ) : null}
              {!business && canReview ? (
                <>
                  <Notice>
                    Accepting this quote rechecks availability and reserves your date and quantity.{" "}
                    {r.revision && r.status === "confirmed"
                      ? "Your existing reservation stays in place if the new date is unavailable."
                      : "No payment is collected by Yard."}
                  </Notice>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run({ action: "transition", id, to: "accept", version: q.version });
                    }}
                    className="yard-form"
                  >
                    <label className="checkbox-line">
                      <input type="checkbox" required />I agree to the quote and the
                      business-provided terms shown above.
                    </label>
                    <button type="submit" className="primary-button" disabled={busy}>
                      Accept quote & confirm
                    </button>
                  </form>
                </>
              ) : null}
            </Panel>
          ) : null}
          {business &&
          (["pending", "quoted", "expired"].includes(r.status) ||
            (r.status === "confirmed" && r.revision)) ? (
            <Panel title={r.status === "quoted" ? "Revise quote" : "Send a quote"}>
              <form
                className="yard-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run({
                    action: "quote",
                    id,
                    rental: Math.round(Number(f.get("rental")) * 100),
                    delivery: Math.round(Number(f.get("delivery") || 0) * 100),
                    terms: String(f.get("terms") || ""),
                    expires: new Date(String(f.get("expires"))).toISOString(),
                  });
                }}
              >
                <div className="field-grid">
                  <label className="form-field">
                    <span>Rental total for all days (₱)</span>
                    <input
                      name="rental"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={
                        q && !r.revision
                          ? q.rental / 100
                          : (l.rate *
                              (r.revision?.quantity || r.quantity) *
                              getEventDates(
                                r.revision?.date || r.date,
                                r.revision ? r.revision.endDate : r.endDate,
                              ).length) /
                            100
                      }
                      required
                    />
                  </label>
                  {l.kind === "equipment" ? (
                    <label className="form-field">
                      <span>Delivery (₱)</span>
                      <input
                        name="delivery"
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={q ? q.delivery / 100 : 0}
                        required
                      />
                    </label>
                  ) : null}
                </div>
                <label className="form-field">
                  <span>Terms & arrangements (optional)</span>
                  <textarea name="terms" rows={4} maxLength={4000} defaultValue={q?.terms || ""} />
                </label>
                <label className="form-field">
                  <span>Quote valid until</span>
                  <input name="expires" type="datetime-local" required />
                </label>
                {r.revision ? (
                  <p>
                    Requested change: {formatDateRange(r.revision.date, r.revision.endDate)} ·{" "}
                    {l.kind === "venue"
                      ? r.revision.guests + " guests"
                      : r.revision.quantity + " " + l.unit + "s"}
                    . {r.revision.note}
                  </p>
                ) : null}
                <button type="submit" className="primary-button" disabled={busy}>
                  {busy ? "Sending…" : "Send quote"}
                </button>
                <p className="fine-print">
                  The organizer must accept this quote. Sending it does not reserve additional
                  stock.
                </p>
              </form>
            </Panel>
          ) : null}
          {change ? (
            <Panel
              title={
                r.status === "confirmed" ? "Request a booking change" : "Request a quote revision"
              }
            >
              <form
                className="yard-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run({
                    action: "revise",
                    id,
                    date: String(f.get("date")),
                    endDate: String(f.get("endDate") || "") || undefined,
                    quantity: l.kind === "venue" ? 1 : Number(f.get("quantity")),
                    guests: l.kind === "venue" ? Number(f.get("guests")) : r.guests,
                    note: String(f.get("note")),
                  });
                }}
              >
                <EventDateFields date={r.date} endDate={r.endDate} required />
                <label className="form-field">
                  <span>{l.kind === "venue" ? "Guests" : "Quantity"}</span>
                  <input
                    name={l.kind === "venue" ? "guests" : "quantity"}
                    type="number"
                    min={l.kind === "venue" ? 1 : l.minimum}
                    defaultValue={l.kind === "venue" ? r.guests : r.quantity}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Message to business</span>
                  <textarea name="note" rows={3} required maxLength={4000} />
                </label>
                <Notice>
                  {r.status === "confirmed"
                    ? "Your existing booking stays confirmed until you accept the revised quote."
                    : "Wait for the business to send its revised quote. No stock is reserved."}
                </Notice>
                <button type="submit" className="primary-button" disabled={busy}>
                  Send change request
                </button>
                <button type="button" className="secondary-button" onClick={() => setChange(false)}>
                  Keep reviewing
                </button>
              </form>
            </Panel>
          ) : null}
          {confirm ? (
            <Panel title={confirm === "cancel" ? "Cancel this booking?" : "Withdraw this request?"}>
              <p>
                {confirm === "cancel"
                  ? "We’ll notify both sides and release the reservation. Any payment or refund is arranged directly with the business."
                  : "We’ll notify the business. No stock was reserved by this request."}
              </p>
              <div className="yard-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={busy}
                  onClick={() => void run({ action: "transition", id, to: confirm })}
                >
                  Yes, {confirm === "cancel" ? "cancel booking" : "withdraw request"}
                </button>
                <button type="button" className="secondary-button" onClick={() => setConfirm(null)}>
                  Keep it
                </button>
              </div>
            </Panel>
          ) : null}
          {r.direct && !business && !r.acknowledged && r.status === "confirmed" ? (
            <Panel title="Check this direct booking">
              <p>
                The business recorded arrangements made directly with you. Stock has already been
                reserved once.
              </p>
              <div className="yard-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={busy}
                  onClick={() => void run({ action: "transition", id, to: "acknowledge" })}
                >
                  These details are correct
                </button>
                <button type="button" className="secondary-button" onClick={() => setDispute(true)}>
                  Report a mismatch
                </button>
              </div>
              {dispute ? (
                <form
                  className="yard-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run({
                      action: "transition",
                      id,
                      to: "dispute",
                      note: String(new FormData(e.currentTarget).get("note")),
                    });
                  }}
                >
                  <label className="form-field">
                    <span>What needs correcting?</span>
                    <textarea name="note" required />
                  </label>
                  <button type="submit" className="primary-button" disabled={busy}>
                    Notify business
                  </button>
                </form>
              ) : null}
            </Panel>
          ) : null}
          {r.disputed ? <Notice>Reported mismatch: {r.disputed}</Notice> : null}
          <div className="yard-actions">
            {!business && ["quoted", "confirmed"].includes(r.status) ? (
              <button type="button" className="secondary-button" onClick={() => setChange(true)}>
                Request a change
              </button>
            ) : null}
            {!business && ["pending", "quoted", "expired"].includes(r.status) ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirm("withdraw")}
              >
                Withdraw request
              </button>
            ) : null}
            {r.status === "confirmed" ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirm("cancel")}
              >
                Cancel booking
              </button>
            ) : null}
            {business && ["pending", "quoted"].includes(r.status) ? (
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={() => void run({ action: "transition", id, to: "decline" })}
              >
                Decline request
              </button>
            ) : null}
            {business &&
            r.status === "confirmed" &&
            (r.endDate || r.date) <= getManilaCurrentDate() ? (
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={() => void run({ action: "transition", id, to: "complete" })}
              >
                Record fulfilment
              </button>
            ) : null}
          </div>
          {!business && r.status === "confirmed" && l.kind === "venue" ? (
            <Panel title="Now find the setup">
              <p>
                Carry your event date and city into equipment discovery. Choose each rental
                separately.
              </p>
              <Link
                className="primary-button"
                href={
                  "/map?" +
                  new URLSearchParams({
                    mode: "equipment",
                    date: r.date,
                    endDate: r.endDate || "",
                    city: r.city,
                    event: l.name,
                  })
                }
              >
                Find equipment for this event
              </Link>
            </Panel>
          ) : null}
        </div>
        <aside className="yard-stack">
          <Panel title={business ? "Organizer contact" : "Business contact"}>
            <p>{business ? r.name : b?.name}</p>
            <a className="text-link" href={"mailto:" + (business ? r.email : b?.email)}>
              {business ? r.email : b?.email}
            </a>
            {business ? (
              <a href={"tel:" + r.phone}>{r.phone}</a>
            ) : b?.phone ? (
              <a href={"tel:" + b.phone}>{b.phone}</a>
            ) : null}
            <p className="preserve-lines">{r.notes}</p>
            <Link
              className="secondary-button"
              href={business ? "/host/dashboard" : "/businesses/" + l.businessId}
            >
              {business ? "Back to requests" : "View business"}
            </Link>
          </Panel>
          <Panel title="Request history">
            <ol className="request-history">
              {r.history
                .slice()
                .reverse()
                .map((entry, i) => (
                  <li key={i}>
                    <p>{entry.message}</p>
                    <time>{new Date(entry.at).toLocaleString("en-PH")}</time>
                  </li>
                ))}
            </ol>
          </Panel>
          {terminal ? (
            <Link
              className="secondary-button"
              href={
                "/map?" +
                new URLSearchParams({
                  mode: l.kind === "venue" ? "venues" : "equipment",
                  date: r.date,
                  endDate: r.endDate || "",
                  city: r.city,
                })
              }
            >
              Find alternatives
            </Link>
          ) : null}
        </aside>
      </div>
    </Page>
  );
}
