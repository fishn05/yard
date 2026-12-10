"use client";
import Link from "next/link";
import { ArrowLeft, Clock, Globe, Mail, MapPin, Phone, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { useYard, SaveButton } from "./yard-provider";
import { CustomDatePicker } from "./ui/custom-date-picker";
import { EventDateFields } from "./event-date-fields";
import { getEventDates } from "@/lib/event-range";
import { AvailabilityCalendar } from "./availability-calendar";
import { PageSkeleton } from "./loading-skeleton";
import {
  AuthGate,
  ErrorMessage,
  ListingCard,
  Loading,
  Notice,
  Page,
  Panel,
  Row,
  listingHref,
} from "./yard-ui";
import { businessSchema, listingSchema } from "@/lib/yard-model";
import type { Listing } from "@/lib/yard-model";
import { formatPesos, METRO_CEBU_CITIES } from "@/lib/format";
import { getManilaCurrentDate } from "@/lib/validation";
function getStorefrontInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

function formatCategoryLabel(category: string): string {
  return category ? category[0].toUpperCase() + category.slice(1) : category;
}

export function BusinessStorefront({ id }: { id: string }) {
  const { data } = useYard();
  const sp = useSearchParams();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(sp.get("date") || "");
  const [endDate, setEndDate] = useState(sp.get("endDate") || "");
  const [city, setCity] = useState("");

  if (!data) {
    return <PageSkeleton variant="storefront" />;
  }

  const b = data.businesses.find((item) => item.id === id);
  if (!b) {
    return (
      <Page title="Business not found">
        <Link className="primary-button" href="/map">
          Explore map
        </Link>
      </Page>
    );
  }

  const all = data.listings.filter((l) => l.businessId === id && l.published && !l.paused);
  const categories = [...new Set(all.map((l) => l.category))];
  const listings = all.filter(
    (l) =>
      (!query || l.name.toLowerCase().includes(query.toLowerCase())) &&
      (!category || l.category === category) &&
      (!city || (l.kind === "venue" ? l.city === city : l.coverage.some((c) => c === city))) &&
      ((!date && !endDate) ||
        (getEventDates(date, endDate).length > 0 &&
          getEventDates(date, endDate).every(
            (day) =>
              l.stock - (data.reserved[l.id]?.[day] || 0) - (l.blocks[day] || 0) >=
              (l.kind === "venue" ? 1 : l.minimum),
          ))),
  );

  const hasFilters = Boolean(query || category || date || endDate || city);
  const contextParams = new URLSearchParams();
  if (date) {
    contextParams.set("date", date);
  }
  if (endDate) {
    contextParams.set("endDate", endDate);
  }
  if (city) {
    contextParams.set("city", city);
  }
  const context = contextParams.size ? `?${contextParams}` : "";

  function clearFilters() {
    setQuery("");
    setCategory("");
    setDate("");
    setEndDate("");
    setCity("");
  }

  return (
    <main id="main-content" className="container listing-page storefront-page">
      <header className="listing-page-heading">
        <Link className="listing-back-link" href="/map">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to map</span>
        </Link>

        <div className="listing-title-row">
          <div className="storefront-title-group">
            <span className="storefront-avatar" aria-hidden="true">
              {getStorefrontInitials(b.name)}
            </span>
            <div>
              <h1>{b.name}</h1>
              <p className="listing-subtitle">
                <span>{b.city}</span>
                {b.coverage.length ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Serving {b.coverage.join(", ")}</span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>
                  {all.length} {all.length === 1 ? "listing" : "listings"}
                </span>
              </p>
            </div>
          </div>
          <SaveButton id={b.id} label="Save business" />
        </div>
      </header>

      {all[0] ? (
        <div className="listing-hero-frame">
          <img
            className="listing-detail-cover storefront-hero-cover"
            src={all[0].imageUrl}
            alt={b.name}
          />
        </div>
      ) : null}

      <div className="listing-detail-layout">
        <div className="listing-main-column">
          <section className="listing-section storefront-catalog-section" id="catalog">
            <div className="storefront-section-head">
              <h2>Listings from {b.name}</h2>
              <p>Choose a listing to check availability and request a quote.</p>
            </div>

            <div className="storefront-filter-bar">
              <div className="storefront-filter-grid">
                <label className="form-field">
                  <span>Search catalog</span>
                  <div className="storefront-search-input">
                    <Search size={15} aria-hidden="true" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={`Search ${b.name}`}
                    />
                  </div>
                </label>

                <EventDateFields
                  date={date}
                  endDate={endDate}
                  onDateChange={setDate}
                  onEndDateChange={setEndDate}
                />

                <label className="form-field">
                  <span>Event location</span>
                  <select value={city} onChange={(e) => setCity(e.target.value)}>
                    <option value="">All cities</option>
                    {METRO_CEBU_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {categories.length > 0 ? (
                <div className="storefront-category-row">
                  <div className="catalog-tabs" role="group" aria-label="Filter by category">
                    <button
                      type="button"
                      className="secondary-button"
                      aria-pressed={!category}
                      onClick={() => setCategory("")}
                    >
                      All listings ({all.length})
                    </button>
                    {categories.map((c) => (
                      <button
                        type="button"
                        className="secondary-button"
                        key={c}
                        aria-pressed={category === c}
                        onClick={() => setCategory(c)}
                      >
                        {formatCategoryLabel(c)}
                      </button>
                    ))}
                  </div>
                  {hasFilters ? (
                    <button type="button" className="text-link" onClick={clearFilters}>
                      Clear filters
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {listings.length > 0 ? (
              <div className="yard-listings-grid storefront-listings-grid">
                {listings.map((l) => (
                  <ListingCard key={l.id} listing={l} context={context} />
                ))}
              </div>
            ) : (
              <div className="storefront-empty">
                <p>No matching listings for the selected filters.</p>
                {hasFilters ? (
                  <button type="button" className="secondary-button" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : null}
              </div>
            )}
          </section>

          <section className="listing-section">
            <h2>About {b.name}</h2>
            <p className="preserve-lines">
              {b.description ||
                "Contact this business for more information about its venues and rentals."}
            </p>
          </section>

          {b.coverage.length ? (
            <section className="listing-section">
              <h2>Delivery &amp; pickup</h2>
              <p>
                Service areas: {b.coverage.join(", ")}. Contact the business to confirm delivery
                availability, setup and collection arrangements.
              </p>
            </section>
          ) : null}
        </div>

        <aside className="listing-request" aria-label="Business contact">
          <section className="listing-request-card storefront-contact-card">
            <div>
              <h2 className="storefront-contact-title">Contact the business</h2>
              <p className="listing-caption">
                For general questions, site visits, and confirmed booking coordination.
              </p>
            </div>

            <div className="storefront-contact-list">
              <a className="storefront-contact-item" href={`mailto:${b.email}`}>
                <Mail size={16} aria-hidden="true" />
                <span>{b.email}</span>
              </a>
              {b.phone ? (
                <a className="storefront-contact-item" href={`tel:${b.phone}`}>
                  <Phone size={16} aria-hidden="true" />
                  <span>{b.phone}</span>
                </a>
              ) : null}
              {b.website ? (
                <a
                  className="storefront-contact-item"
                  href={b.website}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Globe size={16} aria-hidden="true" />
                  <span>Website / social page</span>
                </a>
              ) : null}
              {b.address ? (
                <p className="storefront-contact-item storefront-contact-static">
                  <MapPin size={16} aria-hidden="true" />
                  <span>{b.address}</span>
                </p>
              ) : null}
              {b.hours ? (
                <p className="storefront-contact-item storefront-contact-static">
                  <Clock size={16} aria-hidden="true" />
                  <span className="preserve-lines">{b.hours}</span>
                </p>
              ) : null}
            </div>

            {b.phone ? (
              <a className="primary-button" href={`tel:${b.phone}`}>
                Call {b.phone}
              </a>
            ) : (
              <a className="primary-button" href={`mailto:${b.email}`}>
                Email business
              </a>
            )}

            {b.ownerId === data.user?.id ? (
              <Link className="secondary-button storefront-edit-link" href="/host/profile">
                Edit business profile
              </Link>
            ) : null}
          </section>

          <div className="listing-payment-note">
            <strong>Choose a listing to request a quote.</strong> Each listing has its own request
            and quote. Review and accept the final quote in Yard, then arrange payment and
            fulfilment directly.
          </div>
        </aside>
      </div>
    </main>
  );
}
export function BusinessProfile() {
  return (
    <AuthGate>
      <BusinessProfileForm />
    </AuthGate>
  );
}
function BusinessProfileForm() {
  const { data, act } = useYard();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!data?.user) {
    return <Loading />;
  }
  const b = data.businesses.find((b) => b.ownerId === data.user?.id);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const parsed = businessSchema.omit({ id: true, ownerId: true }).safeParse({
      name: f.get("name"),
      description: f.get("description"),
      email: f.get("email"),
      phone: f.get("phone"),
      city: f.get("city"),
      address: f.get("address"),
      website: f.get("website"),
      hours: f.get("hours"),
      coverage: f.getAll("coverage"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      setBusy(false);
      return;
    }
    try {
      const result = await act({
        action: "business",
        business: parsed.data,
        id: b?.id,
      });
      router.push(b ? "/businesses/" + b.id : result.href || "/host/dashboard");
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      business={Boolean(b)}
      title={b ? "Edit your business profile" : "Set up your business profile"}
      description="Your public storefront details are separate from your private owner account."
    >
      <div className="yard-two-column">
        <form className="yard-form" onSubmit={(event) => void submit(event)}>
          {[
            { name: "name", label: "Business name", value: b?.name || "", required: true },
            {
              name: "email",
              label: "Public business email",
              value: b?.email || "",
              required: true,
              type: "email",
            },
            { name: "phone", label: "Public phone (optional)", value: b?.phone || "", type: "tel" },
            {
              name: "address",
              label: "Public address / visit instructions (optional)",
              value: b?.address || "",
            },
            {
              name: "website",
              label: "Website or social URL (optional)",
              value: b?.website || "",
              type: "url",
            },
          ].map((field) => (
            <label className="form-field" key={field.name}>
              <span>{field.label}</span>
              <input
                name={field.name}
                type={field.type || "text"}
                defaultValue={field.value}
                required={field.required}
                maxLength={500}
              />
            </label>
          ))}
          <label className="form-field">
            <span>About the business</span>
            <textarea
              name="description"
              defaultValue={b?.description || ""}
              rows={4}
              maxLength={2000}
            />
          </label>
          <label className="form-field">
            <span>Business city</span>
            <select name="city" defaultValue={b?.city || "Cebu City"}>
              {METRO_CEBU_CITIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Contact hours (optional)</span>
            <textarea name="hours" defaultValue={b?.hours || ""} rows={3} maxLength={300} />
          </label>
          <fieldset>
            <legend>Delivery coverage</legend>
            {METRO_CEBU_CITIES.map((c) => (
              <label className="checkbox-line" key={c}>
                <input
                  name="coverage"
                  type="checkbox"
                  value={c}
                  defaultChecked={b?.coverage.includes(c)}
                />
                {c}
              </label>
            ))}
          </fieldset>
          <ErrorMessage message={error} />
          <div className="yard-actions">
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? "Saving…" : b ? "Save profile changes" : "Save profile & continue"}
            </button>
            <Link className="secondary-button" href="/host/dashboard">
              Cancel
            </Link>
          </div>
        </form>
        <Panel title="What becomes public">
          <p>
            Your business name, description, chosen business contacts, service area and any hours or
            visit instructions you add.
          </p>
          <p>
            Your private owner email is never published automatically. Blank optional fields stay
            hidden.
          </p>
        </Panel>
      </div>
    </Page>
  );
}
export function BusinessListings() {
  return (
    <AuthGate business>
      <BusinessListingsContent />
    </AuthGate>
  );
}
function BusinessListingsContent() {
  const { data, act } = useYard();
  const [error, setError] = useState("");
  if (!data?.user) {
    return <Loading />;
  }
  const owned = new Set(
    data.businesses.filter((b) => b.ownerId === data.user?.id).map((b) => b.id),
  );
  const listings = data.listings.filter((l) => owned.has(l.businessId));
  return (
    <Page business title="My listings" description="Manage published listings and private drafts.">
      <Link className="primary-button" href="/host/listings/new">
        Add a listing
      </Link>
      <ErrorMessage message={error} />
      {!listings.length ? (
        <Panel title="Your first listing starts here">
          <p>Add a venue or rental. Policies, care and delivery notes are optional.</p>
        </Panel>
      ) : (
        <div className="request-list">
          {listings.map((l) => (
            <article className="request-list-row" key={l.id}>
              <img src={l.imageUrl} alt={l.name} />
              <div>
                <span className="status-pill">
                  {!l.published ? "Private draft" : l.paused ? "Paused" : "Published"}
                </span>
                <h2>{l.name}</h2>
                <p>
                  {formatPesos(l.rate)} / {l.kind === "venue" ? "day" : l.unit + " / day"}
                </p>
              </div>
              <div className="yard-actions">
                <Link className="secondary-button" href={"/host/listings/" + l.id + "/edit"}>
                  Edit
                </Link>
                {l.published ? (
                  <>
                    <Link className="secondary-button" href={listingHref(l)}>
                      View listing
                    </Link>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => {
                        void (async () => {
                          try {
                            await act({ action: "listing", listing: { ...l, paused: !l.paused } });
                          } catch (error_) {
                            setError(
                              error_ instanceof Error ? error_.message : "Unable to update.",
                            );
                          }
                        })();
                      }}
                    >
                      {l.paused ? "Resume" : "Pause"}
                    </button>
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </Page>
  );
}
export function ListingEditor({ id }: { id?: string }) {
  return (
    <AuthGate business>
      <ListingEditorForm id={id} />
    </AuthGate>
  );
}
function ListingEditorForm({ id }: { id?: string }) {
  const { data, act } = useYard();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const existing = data?.listings.find((l) => l.id === id);
  const business = data?.businesses.find((b) => b.ownerId === data.user?.id);
  const [draft, setDraft] = useState<Listing>(
    () =>
      existing || {
        id: crypto.randomUUID(),
        businessId: business?.id || "",
        kind: "equipment",
        slug: "",
        name: "",
        description: "",
        city: business?.city || "Cebu City",
        category: "chairs",
        imageUrl: "/images/stock/b385a.png",
        rate: 3500,
        stock: 1,
        minimum: 1,
        capacity: 50,
        address: "",
        unit: "unit",
        coverage: business?.coverage.length ? business.coverage : ["Cebu City"],
        policies: "",
        delivery: "",
        care: "",
        published: false,
        paused: false,
        lat: null,
        lng: null,
        blocks: {},
      },
  );
  if (!data?.user || !business) {
    return <Loading />;
  }
  if (id && !existing) {
    return <Page business title="Listing not found" />;
  }
  function update<K extends keyof Listing>(key: K, value: Listing[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }
  async function save(publish: boolean) {
    setError("");
    const l = {
      ...draft,
      slug:
        draft.slug ||
        draft.name
          .toLowerCase()
          .replaceAll(/[^a-z0-9]+/g, "-")
          .replaceAll(/^-|-$/g, "") +
          "-" +
          draft.id.slice(0, 6),
      published: publish,
      stock: draft.kind === "venue" ? 1 : draft.stock,
      minimum: draft.kind === "venue" ? 1 : draft.minimum,
    };
    const p = listingSchema.safeParse(l);
    if (!p.success) {
      setError(p.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      await act({ action: "listing", listing: p.data });
      router.push("/host/listings?saved=" + (publish ? "published" : "draft"));
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to save listing.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      business
      title={id ? "Edit listing" : "Publish a venue or rental"}
      description="Start with the essentials. Add the details your customers need."
    >
      <div className="catalog-tabs" aria-label="Listing steps">
        {["Listing & location", "Photos & availability", "Review & publish"].map((label, i) => (
          <button
            type="button"
            className="secondary-button"
            key={label}
            aria-pressed={step === i + 1}
            onClick={() => setStep(i + 1)}
          >
            {i + 1} · {label}
          </button>
        ))}
      </div>
      <div className="yard-two-column">
        <div className="yard-form">
          {step === 1 ? (
            <>
              <label className="form-field">
                <span>Listing type</span>
                <select
                  value={draft.kind}
                  disabled={Boolean(existing)}
                  onChange={(e) => {
                    const kind = e.target.value === "venue" ? "venue" : "equipment";
                    setDraft((d) => ({
                      ...d,
                      kind,
                      category: kind === "venue" ? "gardens" : "chairs",
                      imageUrl:
                        kind === "venue" ? "/images/stock/beed1.png" : "/images/stock/b385a.png",
                    }));
                  }}
                >
                  <option value="equipment">Rental equipment</option>
                  <option value="venue">Event venue</option>
                </select>
              </label>
              <label className="form-field">
                <span>Listing name</span>
                <input
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                  maxLength={140}
                  required
                />
              </label>
              <label className="form-field">
                <span>Description</span>
                <textarea
                  value={draft.description}
                  onChange={(e) => update("description", e.target.value)}
                  rows={4}
                  maxLength={2000}
                  required
                />
              </label>
              <div className="field-grid">
                <label className="form-field">
                  <span>City</span>
                  <select
                    value={draft.city}
                    onChange={(e) => {
                      const city = METRO_CEBU_CITIES.find((c) => c === e.target.value);
                      if (city) {
                        update("city", city);
                      }
                    }}
                  >
                    {METRO_CEBU_CITIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span>Category</span>
                  <select
                    value={draft.category}
                    onChange={(e) => update("category", e.target.value)}
                  >
                    {(draft.kind === "venue"
                      ? ["gardens", "lofts", "pavilions"]
                      : ["chairs", "tents", "sound", "lighting"]
                    ).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="form-field">
                <span>Rate (₱ / {draft.kind === "venue" ? "day" : "unit / day"})</span>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  value={draft.rate / 100}
                  onChange={(e) => update("rate", Math.round(Number(e.target.value) * 100))}
                />
              </label>
              {draft.kind === "venue" ? (
                <>
                  <label className="form-field">
                    <span>Street address</span>
                    <input
                      value={draft.address}
                      onChange={(e) => update("address", e.target.value)}
                      required
                    />
                  </label>
                  <div className="field-grid">
                    <label className="form-field">
                      <span>Map latitude (optional)</span>
                      <input
                        type="number"
                        step="any"
                        min={-90}
                        max={90}
                        value={draft.lat ?? ""}
                        onChange={(e) =>
                          update("lat", e.target.value ? Number(e.target.value) : null)
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Map longitude (optional)</span>
                      <input
                        type="number"
                        step="any"
                        min={-180}
                        max={180}
                        value={draft.lng ?? ""}
                        onChange={(e) =>
                          update("lng", e.target.value ? Number(e.target.value) : null)
                        }
                      />
                    </label>
                  </div>
                  <p className="fine-print">
                    Add the venue’s coordinates for an exact map pin. Otherwise the map indicates
                    its city.
                  </p>
                  <label className="form-field">
                    <span>Guest capacity</span>
                    <input
                      type="number"
                      min={1}
                      value={draft.capacity}
                      onChange={(e) => update("capacity", Number(e.target.value))}
                    />
                  </label>
                </>
              ) : (
                <>
                  <div className="field-grid">
                    <label className="form-field">
                      <span>Total stock</span>
                      <input
                        type="number"
                        min={1}
                        value={draft.stock}
                        onChange={(e) => update("stock", Number(e.target.value))}
                      />
                    </label>
                    <label className="form-field">
                      <span>Minimum order</span>
                      <input
                        type="number"
                        min={1}
                        value={draft.minimum}
                        onChange={(e) => update("minimum", Number(e.target.value))}
                      />
                    </label>
                  </div>
                  <label className="form-field">
                    <span>Unit label (chair, tent, package…)</span>
                    <input
                      value={draft.unit}
                      onChange={(e) => update("unit", e.target.value)}
                      maxLength={30}
                    />
                  </label>
                  <fieldset>
                    <legend>Delivery coverage</legend>
                    {METRO_CEBU_CITIES.map((c) => (
                      <label className="checkbox-line" key={c}>
                        <input
                          type="checkbox"
                          checked={draft.coverage.includes(c)}
                          onChange={(e) =>
                            update(
                              "coverage",
                              e.target.checked
                                ? [...draft.coverage, c]
                                : draft.coverage.filter((v) => v !== c),
                            )
                          }
                        />
                        {c}
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
            </>
          ) : step === 2 ? (
            <>
              <label className="form-field">
                <span>Cover photo URL</span>
                <input
                  value={draft.imageUrl}
                  onChange={(e) => update("imageUrl", e.target.value)}
                  required
                />
              </label>
              <p className="fine-print">
                Use your own real photo. The stock choices below are placeholders for reviewing the
                layout.
              </p>
              <div className="photo-choices">
                {[
                  "beed1.png",
                  "efd98.png",
                  "350ef.png",
                  "b385a.png",
                  "d81e3.png",
                  "34237.png",
                  "68995.png",
                ].map((file) => (
                  <button
                    type="button"
                    key={file}
                    aria-label={"Choose stock placeholder " + file}
                    aria-pressed={draft.imageUrl.endsWith(file)}
                    onClick={() => update("imageUrl", "/images/stock/" + file)}
                  >
                    <img src={"/images/stock/" + file} alt="Stock placeholder" />
                  </button>
                ))}
              </div>
              {[
                ["policies", "Business policies (optional)"],
                ["delivery", "Delivery & collection notes (optional)"],
                ["care", "Care instructions (optional)"],
              ].map(([key, label]) => (
                <label className="form-field" key={key}>
                  <span>{label}</span>
                  <textarea
                    rows={3}
                    value={
                      key === "policies"
                        ? draft.policies
                        : key === "delivery"
                          ? draft.delivery
                          : draft.care
                    }
                    onChange={(e) => {
                      if (key === "policies" || key === "delivery" || key === "care") {
                        update(key, e.target.value);
                      }
                    }}
                    maxLength={2000}
                  />
                </label>
              ))}
              <Notice>
                Blank optional sections are hidden from the public listing. Add unavailable dates
                after saving, through Availability.
              </Notice>
            </>
          ) : (
            <>
              <h2>Review before publishing</h2>
              <dl>
                <Row label="Business" value={business.name} />
                <Row label="Listing" value={draft.name || "Add a name"} />
                <Row label="City" value={draft.city} />
                <Row label="Rate" value={formatPesos(draft.rate)} />
                <Row
                  label={draft.kind === "venue" ? "Capacity" : "Stock"}
                  value={draft.kind === "venue" ? draft.capacity : draft.stock}
                />
              </dl>
              <p className="preserve-lines">{draft.description}</p>
              <Notice>
                Published listings are visible on the map and your storefront. You can pause a
                listing at any time.
              </Notice>
            </>
          )}
          <ErrorMessage message={error} />
          <div className="yard-actions">
            {step < 3 ? (
              <button type="button" className="primary-button" onClick={() => setStep(step + 1)}>
                Continue
              </button>
            ) : (
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={() => void save(true)}
              >
                {busy ? "Publishing…" : "Publish listing"}
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void save(false)}
            >
              Save draft
            </button>
            {step > 1 ? (
              <button type="button" className="text-link" onClick={() => setStep(step - 1)}>
                Back
              </button>
            ) : null}
          </div>
        </div>
        <Panel title="Your public listing">
          <ListingCard listing={draft} />
          <p className="fine-print">
            Preview · {draft.published ? "Published" : "Private until published"}
          </p>
        </Panel>
      </div>
    </Page>
  );
}
export function BusinessAvailability() {
  return (
    <AuthGate business>
      <BusinessAvailabilityContent />
    </AuthGate>
  );
}
function BusinessAvailabilityContent() {
  const { data, act } = useYard();
  const [listingId, setListingId] = useState("");
  const [date, setDate] = useState(getManilaCurrentDate());
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!data?.user) {
    return <Loading />;
  }
  const owned = new Set(
    data.businesses.filter((b) => b.ownerId === data.user?.id).map((b) => b.id),
  );
  const listings = data.listings.filter((l) => owned.has(l.businessId));
  const l = listings.find((l) => l.id === listingId) || listings[0];
  if (!l) {
    return (
      <Page business title="Manage availability">
        <p>Add your first listing to manage stock and unavailable dates.</p>
        <Link className="primary-button" href="/host/listings/new">
          Add a listing
        </Link>
      </Page>
    );
  }
  const reserved = data.reserved[l.id]?.[date] || 0;
  return (
    <Page
      business
      title="Manage availability"
      description="Confirmed bookings reserve stock. Pending requests and unaccepted quotes do not."
    >
      <label className="form-field">
        <span>Listing</span>
        <select value={l.id} onChange={(e) => setListingId(e.target.value)}>
          {listings.map((l) => (
            <option value={l.id} key={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <div className="yard-two-column">
        <AvailabilityCalendar
          allowUnavailable
          key={l.id}
          selected={date}
          onSelect={setDate}
          remaining={(d) =>
            Math.max(0, l.stock - (data.reserved[l.id]?.[d] || 0) - (l.blocks[d] || 0))
          }
          equipment={l.kind === "equipment"}
        />
        <Panel title="Stock by event date">
          <form
            className="yard-form"
            key={l.id + date}
            onSubmit={(e) => {
              void (async () => {
                e.preventDefault();
                setBusy(true);
                setError("");
                setMessage("");
                try {
                  await act({
                    action: "availability",
                    listingId: l.id,
                    date,
                    blocked: Number(new FormData(e.currentTarget).get("blocked")),
                  });
                  setMessage("Availability saved.");
                } catch (error_) {
                  setError(error_ instanceof Error ? error_.message : "Unable to save.");
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            <label className="form-field">
              <span>Date</span>
              <CustomDatePicker
                ariaLabel="Availability date"
                min={getManilaCurrentDate()}
                value={date}
                onChange={setDate}
                allowClear={false}
              />
            </label>
            <dl>
              <Row label="Total stock" value={l.stock} />
              <Row label="Confirmed reservations" value={reserved} />
              <Row label="Manually blocked" value={l.blocks[date] || 0} />
              <Row
                label="Remaining"
                value={Math.max(0, l.stock - reserved - (l.blocks[date] || 0))}
              />
            </dl>
            <label className="form-field">
              <span>Units to block (total for this date)</span>
              <input
                name="blocked"
                type="number"
                min={0}
                max={Math.max(0, l.stock - reserved)}
                defaultValue={l.blocks[date] || 0}
                required
              />
            </label>
            <ErrorMessage message={error} />
            {message ? <p role="status">{message}</p> : null}
            <button type="submit" className="primary-button" disabled={busy}>
              Save availability
            </button>
            <p className="fine-print">
              Blocking does not cancel an existing booking. Use its cancellation action to release a
              reservation.
            </p>
          </form>
        </Panel>
      </div>
    </Page>
  );
}
