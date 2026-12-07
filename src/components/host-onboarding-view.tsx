"use client";

import Link from "next/link";
import { Building2, CheckCircle2, Package, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  EQUIPMENT_CATEGORIES,
  isEquipmentCategory,
  isMetroCebuCity,
  isVenueCategory,
  METRO_CEBU_CITIES,
  VENUE_CATEGORIES,
} from "@/lib/format";
import { CustomSelect } from "@/components/ui/custom-select";
import type { EquipmentCategory, MetroCebuCity, VenueCategory } from "@/lib/types";

type HostListingKind = "venue" | "equipment";

interface HostSubmission {
  reference: string;
  listingKind: HostListingKind;
  listingTitle: string;
  city: MetroCebuCity;
  categoryLabel: string;
  ratePesos: number;
  capacityOrStock: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  notes: string;
}

export function HostOnboardingView() {
  const [listingKind, setListingKind] = useState<HostListingKind>("venue");
  const [listingTitle, setListingTitle] = useState("");
  const [city, setCity] = useState<MetroCebuCity>("Cebu City");
  const [venueCategory, setVenueCategory] = useState<VenueCategory>("gardens");
  const [equipmentCategory, setEquipmentCategory] = useState<EquipmentCategory>("chairs");
  const [ratePesos, setRatePesos] = useState("15000");
  const [capacityOrStock, setCapacityOrStock] = useState("80");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<HostSubmission | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = listingTitle.trim();
    const trimmedName = contactName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedPhone = contactPhone.trim();
    const parsedRate = Number.parseInt(ratePesos, 10);
    const parsedCapacity = Number.parseInt(capacityOrStock, 10);

    if (!trimmedTitle || !trimmedName || !trimmedEmail || !trimmedPhone) {
      setErrorMessage("Please complete all required listing and contact fields.");
      return;
    }
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      setErrorMessage("Please enter a valid daily rate in Philippine pesos.");
      return;
    }
    if (!Number.isFinite(parsedCapacity) || parsedCapacity <= 0) {
      setErrorMessage(
        listingKind === "venue"
          ? "Please enter a valid guest capacity."
          : "Please enter a valid stock quantity.",
      );
      return;
    }

    setErrorMessage(null);
    const categoryLabel =
      listingKind === "venue"
        ? (VENUE_CATEGORIES.find((c) => c.id === venueCategory)?.label ?? venueCategory)
        : (EQUIPMENT_CATEGORIES.find((c) => c.id === equipmentCategory)?.label ?? equipmentCategory);

    const refSuffix = String(Math.floor(1000 + Math.random() * 9000));
    setSubmitted({
      reference: `YRD-HOST-${refSuffix}`,
      listingKind,
      listingTitle: trimmedTitle,
      city,
      categoryLabel,
      ratePesos: parsedRate,
      capacityOrStock: parsedCapacity,
      contactName: trimmedName,
      contactEmail: trimmedEmail,
      contactPhone: trimmedPhone,
      notes: notes.trim(),
    });
  };

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>List your space or gear</span>
      </nav>

      <header className="page-heading">
        <p className="eyebrow">PARTNER WITH YARD</p>
        <h1>List your space or equipment in Metro Cebu</h1>
        <p>
          Reach event organizers across Cebu City, Mandaue, Lapu-Lapu, and Talisay with clear
          daily pricing and zero forced bundles.
        </p>
      </header>

      <section className="host-steps-grid" aria-label="How hosting on Yard works">
        <article className="state-panel">
          <span className="empty-icon" aria-hidden="true">
            <Building2 size={22} />
          </span>
          <h2>1. Share your listing details</h2>
          <p>Tell us your city, category, capacity or stock count, and daily ₱ rate.</p>
        </article>
        <article className="state-panel">
          <span className="empty-icon" aria-hidden="true">
            <ShieldCheck size={22} />
          </span>
          <h2>2. Quick supplier verification</h2>
          <p>Our Metro Cebu team reviews photos, address, and delivery coverage within 24 hours.</p>
        </article>
        <article className="state-panel">
          <span className="empty-icon" aria-hidden="true">
            <Package size={22} />
          </span>
          <h2>3. Accept direct bookings</h2>
          <p>Receive date-checked inquiries and manage your availability on your own schedule.</p>
        </article>
      </section>

      {submitted ? (
        <section className="host-form-card" aria-live="polite" aria-labelledby="host-confirmed-title">
          <div className="confirmation-header">
            <span className="status-pill status-pill-confirmed">
              <CheckCircle2 size={15} aria-hidden="true" />
              Demo application received
            </span>
            <h2 id="host-confirmed-title">
              {submitted.listingTitle} is queued for Metro Cebu review
            </h2>
            <p className="state-body">
              Reference <strong>{submitted.reference}</strong> · We sent a confirmation summary to{" "}
              <strong>{submitted.contactEmail}</strong>.
            </p>
          </div>

          <dl className="booking-summary-list">
            <div>
              <dt>Listing type</dt>
              <dd>{submitted.listingKind === "venue" ? "Event venue" : "Rental equipment"}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{submitted.categoryLabel}</dd>
            </div>
            <div>
              <dt>City</dt>
              <dd>{submitted.city}</dd>
            </div>
            <div>
              <dt>Daily rate</dt>
              <dd>₱{submitted.ratePesos.toLocaleString("en-PH")} / day</dd>
            </div>
            <div>
              <dt>{submitted.listingKind === "venue" ? "Max capacity" : "Available stock"}</dt>
              <dd>
                {submitted.capacityOrStock}{" "}
                {submitted.listingKind === "venue" ? "guests" : "units"}
              </dd>
            </div>
            <div>
              <dt>Primary contact</dt>
              <dd>
                {submitted.contactName} ({submitted.contactPhone})
              </dd>
            </div>
          </dl>

          <div className="state-actions">
            <button
              type="button"
              className="primary-button-pill"
              onClick={() => {
                setSubmitted(null);
                setListingTitle("");
                setNotes("");
              }}
            >
              Submit another listing
            </button>
            <Link href="/venues" className="secondary-button-pill">
              Browse live venues
            </Link>
            <Link href="/equipment" className="secondary-button-pill">
              Browse live equipment
            </Link>
          </div>
        </section>
      ) : (
        <section className="host-form-card" aria-labelledby="host-form-title">
          <h2 id="host-form-title">Tell us what you are listing</h2>
          <p className="state-body">
            Submit a demo partner profile to preview the Yard onboarding flow.
          </p>

          <div className="category-pills-row" role="group" aria-label="Listing type">
            <button
              type="button"
              className="category-pill"
              data-active={listingKind === "venue"}
              onClick={() => {
                setListingKind("venue");
                setRatePesos("15000");
                setCapacityOrStock("80");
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
              }}
            >
              Rental equipment
            </button>
          </div>

          <form className="booking-form" onSubmit={handleSubmit} noValidate>
            <div className="form-grid-2">
              <label className="form-field">
                <span>{listingKind === "venue" ? "Venue name" : "Equipment item name"} *</span>
                <input
                  type="text"
                  required
                  placeholder={
                    listingKind === "venue"
                      ? "e.g., Mango Grove Courtyard"
                      : "e.g., Rattan Cross-back Chairs"
                  }
                  value={listingTitle}
                  onChange={(e) => setListingTitle(e.target.value)}
                />
              </label>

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

              <label className="form-field">
                <span>
                  {listingKind === "venue" ? "Daily rate (₱)" : "Rate per unit per day (₱)"} *
                </span>
                <input
                  type="number"
                  min={1}
                  required
                  value={ratePesos}
                  onChange={(e) => setRatePesos(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>{listingKind === "venue" ? "Max guest capacity" : "Total stock units"} *</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={capacityOrStock}
                  onChange={(e) => setCapacityOrStock(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>Contact name *</span>
                <input
                  type="text"
                  required
                  placeholder="Your full name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>Contact email *</span>
                <input
                  type="email"
                  required
                  placeholder="you@supplier.ph"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>Mobile number *</span>
                <input
                  type="tel"
                  required
                  placeholder="+63 917 000 0000"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </label>
            </div>

            <label className="form-field">
              <span>Highlights, amenities, or delivery notes</span>
              <textarea
                rows={3}
                placeholder="Tell organizers about parking, setup rules, or delivery coverage."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            {errorMessage ? (
              <p className="field-error" role="alert">
                {errorMessage}
              </p>
            ) : null}

            <div className="form-actions">
              <button type="submit" className="primary-button-pill">
                Submit listing request
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}
