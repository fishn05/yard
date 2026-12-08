"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, Sparkles } from "lucide-react";
import { useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  EQUIPMENT_CATEGORIES,
  formatPesos,
  isEquipmentCategory,
  isMetroCebuCity,
  isVenueCategory,
  METRO_CEBU_CITIES,
  VENUE_CATEGORIES,
} from "@/lib/format";
import { saveHostEquipment, saveHostVenue, slugifyTitle } from "@/lib/host-storage";
import type {
  EquipmentCategory,
  EquipmentDetail,
  MetroCebuCity,
  VenueCategory,
  VenueDetail,
} from "@/lib/types";

type HostListingKind = "venue" | "equipment";
type WizardStep = 1 | 2 | 3;

const PHOTO_PRESETS = [
  { url: "/images/172b2.png", label: "Garden courtyard" },
  { url: "/images/dccaa.png", label: "Daylight studio loft" },
  { url: "/images/13a58.png", label: "Covered pavilion" },
  { url: "/images/92f0b.png", label: "Folding chairs setup" },
  { url: "/images/09496.png", label: "Canopy tent & seating" },
  { url: "/images/46c22.png", label: "Sound & PA rig" },
  { url: "/images/942d5.png", label: "Warm string lighting" },
  { url: "/images/a8f76.png", label: "Outdoor lounge area" },
] as const;

const VENUE_AMENITY_OPTIONS = [
  "On-site parking",
  "Air-conditioned",
  "High-speed Wi-Fi",
  "Restrooms",
  "Prep pantry",
  "Dedicated power hookup",
  "Accessible entrance",
  "Flexible seating layout",
] as const;

const CANCELLATION_OPTIONS = [
  {
    value: "Free cancellation up to 7 days before the event date.",
    label: "Flexible — Free up to 7 days before",
  },
  {
    value: "Free cancellation up to 14 days before the event date; 50% refund within 7 days.",
    label: "Moderate — Free up to 14 days before",
  },
  {
    value: "Reschedule free up to 10 days before; non-refundable within 7 days.",
    label: "Strict — Reschedule up to 10 days before",
  },
] as const;

interface PublishedResult {
  id: string;
  slug: string;
  listingType: HostListingKind;
  title: string;
  city: MetroCebuCity;
  categoryLabel: string;
  rateCentavos: number;
  capacityOrStock: number;
  unitLabel: string;
  imageUrl: string;
  persistedMode: "database" | "local";
}

export function HostOnboardingView() {
  const [step, setStep] = useState<WizardStep>(1);
  const [listingKind, setListingKind] = useState<HostListingKind>("venue");

  // Step 1: Basics & location
  const [title, setTitle] = useState("");
  const [city, setCity] = useState<MetroCebuCity>("Cebu City");
  const [venueCategory, setVenueCategory] = useState<VenueCategory>("gardens");
  const [equipmentCategory, setEquipmentCategory] = useState<EquipmentCategory>("chairs");
  const [address, setAddress] = useState("");
  const [serviceCities, setServiceCities] = useState<Array<MetroCebuCity>>([
    "Cebu City",
    "Mandaue",
  ]);
  const [capacityOrStock, setCapacityOrStock] = useState("80");
  const [unitLabel, setUnitLabel] = useState("chair");
  const [description, setDescription] = useState("");
  const [amenities, setAmenities] = useState<Array<string>>([
    "On-site parking",
    "Restrooms",
  ]);

  // Step 2: Photos & policies
  const [imageUrl, setImageUrl] = useState<string>(PHOTO_PRESETS[0].url);
  const [customImageUrl, setCustomImageUrl] = useState("");
  const [houseRulesText, setHouseRulesText] = useState(
    "Setup starts 2 hours before event time\nKeep walkways and emergency exits clear\nNo confetti or open flames without prior approval",
  );
  const [cancellationPolicy, setCancellationPolicy] = useState<string>(
    CANCELLATION_OPTIONS[0].value,
  );

  // Step 3: Pricing & publish
  const [ratePesos, setRatePesos] = useState("15000");
  const [minOrderQty, setMinOrderQty] = useState("10");
  const [supplierName, setSupplierName] = useState("");
  const [supplierEmail, setSupplierEmail] = useState("");
  const [supplierPhone, setSupplierPhone] = useState("");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [published, setPublished] = useState<PublishedResult | null>(null);

  const effectiveImageUrl = customImageUrl.trim() || imageUrl;
  const parsedRatePesos = Number.parseInt(ratePesos, 10);
  const safeRateCentavos =
    Number.isFinite(parsedRatePesos) && parsedRatePesos > 0 ? parsedRatePesos * 100 : 0;
  const parsedCapacity = Number.parseInt(capacityOrStock, 10);
  const safeCapacity = Number.isFinite(parsedCapacity) && parsedCapacity > 0 ? parsedCapacity : 1;

  const categoryLabel =
    listingKind === "venue"
      ? (VENUE_CATEGORIES.find((c) => c.id === venueCategory)?.label ?? venueCategory)
      : (EQUIPMENT_CATEGORIES.find((c) => c.id === equipmentCategory)?.label ?? equipmentCategory);

  const toggleAmenity = (label: string) => {
    setAmenities((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
  };

  const toggleServiceCity = (targetCity: MetroCebuCity) => {
    setServiceCities((prev) => {
      if (prev.includes(targetCity)) {
        return prev.length > 1 ? prev.filter((item) => item !== targetCity) : prev;
      }
      return [...prev, targetCity];
    });
  };

  const validateStep = (targetStep: WizardStep): boolean => {
    setErrorMessage(null);
    if (targetStep === 1) {
      if (!title.trim()) {
        setErrorMessage("Please enter a listing title.");
        return false;
      }
      if (listingKind === "venue" && !address.trim()) {
        setErrorMessage("Please enter a street address or landmark in Metro Cebu.");
        return false;
      }
      if (listingKind === "equipment" && !unitLabel.trim()) {
        setErrorMessage("Please enter a unit label (for example: chair, tent, set).");
        return false;
      }
      if (!Number.isFinite(parsedCapacity) || parsedCapacity <= 0) {
        setErrorMessage(
          listingKind === "venue"
            ? "Please enter a valid guest capacity."
            : "Please enter a valid stock quantity.",
        );
        return false;
      }
      if (!description.trim()) {
        setErrorMessage("Please add a short description for event organizers.");
        return false;
      }
    }
    if (targetStep === 2) {
      if (!effectiveImageUrl) {
        setErrorMessage("Please select a cover photo or provide an image URL.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) {
      return;
    }
    setStep((prev) => (prev === 1 ? 2 : 3));
  };

  const handlePublish = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!Number.isFinite(parsedRatePesos) || parsedRatePesos <= 0) {
      setErrorMessage("Please enter a valid daily rate in Philippine pesos.");
      return;
    }
    if (!supplierName.trim() || !supplierEmail.trim() || !supplierPhone.trim()) {
      setErrorMessage("Please enter your supplier name, email, and mobile number.");
      return;
    }

    const parsedMinOrder = Number.parseInt(minOrderQty, 10);
    const safeMinOrder =
      Number.isFinite(parsedMinOrder) && parsedMinOrder > 0 ? parsedMinOrder : 1;
    const houseRules = houseRulesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    setIsPublishing(true);

    const fallbackId = `host-${Date.now().toString(36)}`;
    const fallbackSlug = `${slugifyTitle(title)}-${Date.now().toString(36).slice(-4)}`;

    try {
      const response = await fetch("/api/host/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingType: listingKind,
          name: title.trim(),
          city,
          category: listingKind === "venue" ? venueCategory : equipmentCategory,
          address: address.trim(),
          serviceCities,
          capacity: safeCapacity,
          quantityTotal: safeCapacity,
          unitLabel: unitLabel.trim() || "unit",
          minOrderQuantity: safeMinOrder,
          pricePerDayCentavos: safeRateCentavos,
          pricePerUnitCentavos: safeRateCentavos,
          description: description.trim(),
          amenities,
          imageUrl: effectiveImageUrl,
          houseRules,
          cancellationPolicy,
          supplierName: supplierName.trim(),
          supplierEmail: supplierEmail.trim(),
          supplierPhone: supplierPhone.trim(),
        }),
      });

      if (response.ok) {
        const data: unknown = await response.json();
        const serverSlug =
          data && typeof data === "object" && "slug" in data && typeof data.slug === "string"
            ? data.slug
            : fallbackSlug;
        const serverId =
          data &&
          typeof data === "object" &&
          "listing" in data &&
          data.listing &&
          typeof data.listing === "object" &&
          "id" in data.listing &&
          typeof data.listing.id === "string"
            ? data.listing.id
            : fallbackId;

        setPublished({
          id: serverId,
          slug: serverSlug,
          listingType: listingKind,
          title: title.trim(),
          city,
          categoryLabel,
          rateCentavos: safeRateCentavos,
          capacityOrStock: safeCapacity,
          unitLabel: unitLabel.trim() || "unit",
          imageUrl: effectiveImageUrl,
          persistedMode: "database",
        });
        setIsPublishing(false);
        return;
      }
    } catch {
      // Fall back to client session persistence below
    }

    // Client fallback when Postgres is offline (503)
    if (listingKind === "venue") {
      const venueRecord: VenueDetail = {
        id: fallbackId,
        slug: fallbackSlug,
        name: title.trim(),
        city,
        category: venueCategory,
        imageUrl: effectiveImageUrl,
        imageUrls: [effectiveImageUrl],
        capacity: safeCapacity,
        pricePerDayCentavos: safeRateCentavos,
        bookedDates: [],
        rating: 5.0,
        reviewCount: 0,
        verifiedSupplier: true,
        description: description.trim(),
        address: address.trim() || `${city}, Metro Cebu`,
        amenities: amenities.length > 0 ? amenities : ["Flexible event setup"],
        supplier: {
          id: `sup-${fallbackId}`,
          name: supplierName.trim(),
          contactEmail: supplierEmail.trim(),
        },
        reviews: [],
        houseRules: houseRules.length > 0 ? houseRules : ["Standard event house rules apply"],
        cancellationPolicy,
      };
      saveHostVenue(venueRecord);
    } else {
      const equipmentRecord: EquipmentDetail = {
        id: fallbackId,
        slug: fallbackSlug,
        name: title.trim(),
        city,
        imageUrl: effectiveImageUrl,
        imageUrls: [effectiveImageUrl],
        category: equipmentCategory,
        serviceCities,
        unitLabel: unitLabel.trim() || "unit",
        minOrderQuantity: safeMinOrder,
        quantityTotal: safeCapacity,
        pricePerUnitCentavos: safeRateCentavos,
        remainingQuantity: null,
        rating: 5.0,
        reviewCount: 0,
        verifiedSupplier: true,
        description: description.trim(),
        supplier: {
          id: `sup-${fallbackId}`,
          name: supplierName.trim(),
          contactEmail: supplierEmail.trim(),
        },
        reviews: [],
        houseRules: houseRules.length > 0 ? houseRules : ["Standard rental care guidelines apply"],
        cancellationPolicy,
      };
      saveHostEquipment(equipmentRecord);
    }

    setPublished({
      id: fallbackId,
      slug: fallbackSlug,
      listingType: listingKind,
      title: title.trim(),
      city,
      categoryLabel,
      rateCentavos: safeRateCentavos,
      capacityOrStock: safeCapacity,
      unitLabel: unitLabel.trim() || "unit",
      imageUrl: effectiveImageUrl,
      persistedMode: "local",
    });
    setIsPublishing(false);
  };

  const wizardSteps: ReadonlyArray<{ num: WizardStep; label: string }> = [
    { num: 1, label: "Basics & location" },
    { num: 2, label: "Photos & policies" },
    { num: 3, label: "Pricing & publish" },
  ];

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/host/dashboard">Hosting</Link>
        <span aria-hidden="true">/</span>
        <span>Publish listing</span>
      </nav>

      <div className="host-subnav" role="navigation" aria-label="Hosting navigation">
        <Link href="/host/dashboard" className="host-subnav-link">
          Dashboard
        </Link>
        <Link href="/host" className="host-subnav-link" data-active="true" aria-current="page">
          + Publish listing
        </Link>
      </div>

      <header className="page-heading">
        <p className="eyebrow">YARD HOSTING · METRO CEBU</p>
        <h1>Publish your space or rental equipment</h1>
        <p>
          Create a live listing in three quick steps. Manage availability, rates, and reservations
          anytime from your Host Dashboard.
        </p>
      </header>

      {published ? (
        <section className="host-form-card" aria-live="polite" aria-labelledby="host-published-title">
          <div className="confirmation-header">
            <span className="status-pill status-pill-confirmed">
              <CheckCircle2 size={15} aria-hidden="true" />
              Listing published
            </span>
            <h2 id="host-published-title">{published.title} is now live on Yard</h2>
            <p className="state-body">
              Listed in <strong>{published.city}</strong> under <strong>{published.categoryLabel}</strong>.
              Organizers can now view availability and send booking requests.
            </p>
          </div>

          <div className="host-preview-card">
            <img src={published.imageUrl} alt={published.title} className="host-listing-media" />
            <div className="host-listing-meta">
              <h3>{published.title}</h3>
              <p className="listing-card-sub">
                {published.city} ·{" "}
                {published.listingType === "venue"
                  ? `Up to ${published.capacityOrStock} guests`
                  : `${published.capacityOrStock} ${published.unitLabel}s in stock`}
              </p>
              <p className="listing-card-price">
                {formatPesos(published.rateCentavos)}
                {published.listingType === "equipment" ? ` / ${published.unitLabel}` : ""} / day
              </p>
            </div>
          </div>

          <div className="state-actions">
            <Link
              href={
                published.listingType === "venue"
                  ? `/venues/${published.slug}`
                  : `/equipment/${published.slug}`
              }
              className="primary-button-pill"
            >
              View live listing
            </Link>
            <Link href="/host/dashboard" className="secondary-button-pill">
              Open Host Dashboard
            </Link>
            <button
              type="button"
              className="ghost-pill-button"
              onClick={() => {
                setPublished(null);
                setStep(1);
                setTitle("");
                setDescription("");
              }}
            >
              Publish another
            </button>
          </div>
        </section>
      ) : (
        <section className="host-form-card" aria-label="Publish listing wizard">
          <ol className="wizard-progress" aria-label="Onboarding steps">
            {wizardSteps.map((ws) => {
              const state = step > ws.num ? "done" : step === ws.num ? "active" : "pending";
              return (
                <li key={ws.num} className="wizard-step" data-state={state}>
                  <span className="plan-both-step-num" aria-hidden="true">
                    {ws.num}
                  </span>
                  <span>{ws.label}</span>
                </li>
              );
            })}
          </ol>

          <form
            className="booking-form"
            onSubmit={(e) => {
              void handlePublish(e);
            }}
            noValidate
          >
            {step === 1 ? (
              <>
                <div className="category-pills-row" role="group" aria-label="Listing type">
                  <button
                    type="button"
                    className="category-pill"
                    data-active={listingKind === "venue"}
                    onClick={() => {
                      setListingKind("venue");
                      setRatePesos("15000");
                      setCapacityOrStock("80");
                      setImageUrl(PHOTO_PRESETS[0].url);
                    }}
                  >
                    Event venue
                  </button>
                  <button
                    type="button"
                    className="category-pill"
                    data-active={listingKind === "equipment"}
                    onClick={() => {
                      setListingKind("equipment");
                      setRatePesos("45");
                      setCapacityOrStock("120");
                      setImageUrl(PHOTO_PRESETS[3].url);
                    }}
                  >
                    Rental equipment
                  </button>
                </div>

                <div className="form-grid-2">
                  <div className="form-field">
                    <span>{listingKind === "venue" ? "Venue name *" : "Equipment item name *"}</span>
                    <input
                      type="text"
                      required
                      placeholder={
                        listingKind === "venue"
                          ? "e.g., Mango Grove Courtyard"
                          : "e.g., Rattan Cross-back Chairs"
                      }
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <span>Primary city *</span>
                    <CustomSelect
                      ariaLabel="Primary city"
                      variant="field"
                      value={city}
                      onChange={(val) => {
                        if (isMetroCebuCity(val)) {
                          setCity(val);
                        }
                      }}
                      options={METRO_CEBU_CITIES.map((c) => ({ value: c, label: c }))}
                    />
                  </div>

                  <div className="form-field">
                    <span>Category *</span>
                    {listingKind === "venue" ? (
                      <CustomSelect
                        ariaLabel="Venue category"
                        variant="field"
                        value={venueCategory}
                        onChange={(val) => {
                          if (isVenueCategory(val)) {
                            setVenueCategory(val);
                          }
                        }}
                        options={VENUE_CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label }))}
                      />
                    ) : (
                      <CustomSelect
                        ariaLabel="Equipment category"
                        variant="field"
                        value={equipmentCategory}
                        onChange={(val) => {
                          if (isEquipmentCategory(val)) {
                            setEquipmentCategory(val);
                          }
                        }}
                        options={EQUIPMENT_CATEGORIES.map((cat) => ({
                          value: cat.id,
                          label: cat.label,
                        }))}
                      />
                    )}
                  </div>

                  <div className="form-field">
                    <span>
                      {listingKind === "venue" ? "Max guest capacity *" : "Total stock units *"}
                    </span>
                    <input
                      type="number"
                      min={1}
                      required
                      value={capacityOrStock}
                      onChange={(e) => setCapacityOrStock(e.target.value)}
                    />
                  </div>

                  {listingKind === "venue" ? (
                    <div className="form-field">
                      <span>Street address / landmark *</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., 24 Maria Luisa Road, Banilad, Cebu City"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="form-field">
                      <span>Unit label *</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., chair, tent, speaker"
                        value={unitLabel}
                        onChange={(e) => setUnitLabel(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {listingKind === "equipment" ? (
                  <div className="form-field">
                    <span>Delivery coverage cities</span>
                    <div className="amenity-chip-grid" role="group" aria-label="Delivery cities">
                      {METRO_CEBU_CITIES.map((c) => {
                        const selected = serviceCities.includes(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            className="amenity-chip"
                            data-selected={selected}
                            aria-pressed={selected}
                            onClick={() => toggleServiceCity(c)}
                          >
                            <MapPin size={14} aria-hidden="true" />
                            <span>{c}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="form-field">
                    <span>Amenities &amp; highlights</span>
                    <div className="amenity-chip-grid" role="group" aria-label="Venue amenities">
                      {VENUE_AMENITY_OPTIONS.map((amenity) => {
                        const selected = amenities.includes(amenity);
                        return (
                          <button
                            key={amenity}
                            type="button"
                            className="amenity-chip"
                            data-selected={selected}
                            aria-pressed={selected}
                            onClick={() => toggleAmenity(amenity)}
                          >
                            <span>{amenity}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="form-field">
                  <span>Description *</span>
                  <textarea
                    rows={3}
                    required
                    placeholder="Describe the space, setup flexibility, or equipment specs for Metro Cebu organizers."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </>
            ) : step === 2 ? (
              <>
                <div className="form-field">
                  <span>Choose a cover photo</span>
                  <div className="photo-preset-grid" role="group" aria-label="Cover photo presets">
                    {PHOTO_PRESETS.map((preset) => {
                      const selected = !customImageUrl.trim() && imageUrl === preset.url;
                      return (
                        <button
                          key={preset.url}
                          type="button"
                          className="photo-preset-card"
                          data-selected={selected}
                          aria-pressed={selected}
                          onClick={() => {
                            setImageUrl(preset.url);
                            setCustomImageUrl("");
                          }}
                        >
                          <img src={preset.url} alt={preset.label} />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-field">
                  <span>Or paste a custom photo URL (optional)</span>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={customImageUrl}
                    onChange={(e) => setCustomImageUrl(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <span>Cancellation policy</span>
                  <CustomSelect
                    ariaLabel="Cancellation policy"
                    variant="field"
                    value={cancellationPolicy}
                    onChange={setCancellationPolicy}
                    options={CANCELLATION_OPTIONS}
                  />
                </div>

                <div className="form-field">
                  <span>House rules (one per line)</span>
                  <textarea
                    rows={4}
                    value={houseRulesText}
                    onChange={(e) => setHouseRulesText(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="form-grid-2">
                  <div className="form-field">
                    <span>
                      {listingKind === "venue"
                        ? "Daily rate (₱) *"
                        : `Rate per ${unitLabel || "unit"} per day (₱) *`}
                    </span>
                    <input
                      type="number"
                      min={1}
                      required
                      value={ratePesos}
                      onChange={(e) => setRatePesos(e.target.value)}
                    />
                  </div>

                  {listingKind === "equipment" ? (
                    <div className="form-field">
                      <span>Minimum order quantity *</span>
                      <input
                        type="number"
                        min={1}
                        required
                        value={minOrderQty}
                        onChange={(e) => setMinOrderQty(e.target.value)}
                      />
                    </div>
                  ) : null}

                  <div className="form-field">
                    <span>Supplier / business name *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Cebu Heritage Events"
                      value={supplierName}
                      onChange={(e) => setSupplierName(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <span>Booking contact email *</span>
                    <input
                      type="email"
                      required
                      placeholder="bookings@supplier.ph"
                      value={supplierEmail}
                      onChange={(e) => setSupplierEmail(e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <span>Mobile number *</span>
                    <input
                      type="tel"
                      required
                      placeholder="+63 917 000 0000"
                      value={supplierPhone}
                      onChange={(e) => setSupplierPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="host-preview-card" aria-label="Listing preview">
                  <img
                    src={effectiveImageUrl}
                    alt={title.trim() || "Listing preview"}
                    className="host-listing-media"
                  />
                  <div className="host-listing-meta">
                    <span className="verified-badge">
                      <Sparkles size={13} aria-hidden="true" />
                      Live preview
                    </span>
                    <h3>{title.trim() || "Untitled listing"}</h3>
                    <p className="listing-card-sub">
                      {city} · {categoryLabel} ·{" "}
                      {listingKind === "venue"
                        ? `Up to ${safeCapacity} guests`
                        : `${safeCapacity} ${unitLabel || "unit"}s`}
                    </p>
                    <p className="listing-card-price">
                      {formatPesos(safeRateCentavos)}
                      {listingKind === "equipment" ? ` / ${unitLabel || "unit"}` : ""} / day
                    </p>
                  </div>
                </div>
              </>
            )}

            {errorMessage ? (
              <p className="field-error" role="alert">
                {errorMessage}
              </p>
            ) : null}

            <div className="wizard-footer">
              {step > 1 ? (
                <button
                  type="button"
                  className="secondary-button-pill"
                  onClick={() => {
                    setErrorMessage(null);
                    setStep((prev) => (prev === 3 ? 2 : 1));
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  <span>Back</span>
                </button>
              ) : (
                <span />
              )}

              {step < 3 ? (
                <button type="button" className="primary-button-pill" onClick={handleNext}>
                  <span>Continue</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  className="primary-button-pill"
                  disabled={isPublishing}
                >
                  {isPublishing ? "Publishing…" : "Publish listing"}
                </button>
              )}
            </div>
          </form>
        </section>
      )}
    </main>
  );
}
