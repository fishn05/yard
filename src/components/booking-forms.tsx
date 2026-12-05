"use client";

import { useId, useState } from "react";
import {
  calculateCommissionCentavos,
  formatPesos,
  isMetroCebuCity,
  METRO_CEBU_CITIES,
  pluralizeUnit,
} from "@/lib/format";
import type {
  BookingFormStatus,
  BookingSubmissionPayload,
  EquipmentBookingPayload,
  EquipmentDetail,
  MetroCebuCity,
  VenueBookingPayload,
  VenueDetail,
} from "@/lib/types";

interface CommonFields {
  organizerName: string;
  organizerCompany: string;
  organizerEmail: string;
  organizerPhone: string;
  notes: string;
}

type FieldErrors = Partial<
  Record<
    | "eventDate"
    | "guestCount"
    | "quantity"
    | "deliveryCity"
    | "organizerName"
    | "organizerEmail"
    | "organizerPhone",
    string
  >
>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateCommonFields(fields: CommonFields): FieldErrors {
  const errors: FieldErrors = {};
  if (!fields.organizerName.trim()) {
    errors.organizerName = "Enter the organizer's full name.";
  }
  if (!EMAIL_PATTERN.test(fields.organizerEmail.trim())) {
    errors.organizerEmail = "Enter a valid email address.";
  }
  if (!fields.organizerPhone.trim()) {
    errors.organizerPhone = "Enter a contact phone number.";
  }
  return errors;
}

export interface VenueBookingFormProps {
  venue: VenueDetail;
  selectedDate: string;
  onDateChange?: (date: string) => void;
  initialGuestCount?: number;
  status?: BookingFormStatus;
  onSubmit?: (payload: VenueBookingPayload) => void;
}

export function VenueBookingForm({
  venue,
  selectedDate,
  onDateChange,
  initialGuestCount = 50,
  status = { kind: "idle" },
  onSubmit,
}: VenueBookingFormProps) {
  const formId = useId();
  const [date, setDate] = useState(selectedDate);
  const [guestCount, setGuestCount] = useState(
    String(Math.min(initialGuestCount, venue.capacity)),
  );
  const [organizerName, setOrganizerName] = useState("");
  const [organizerCompany, setOrganizerCompany] = useState("");
  const [organizerEmail, setOrganizerEmail] = useState("");
  const [organizerPhone, setOrganizerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const effectiveDate = selectedDate || date;
  const isBookedDate = Boolean(effectiveDate && venue.bookedDates.includes(effectiveDate));
  const isPending = status.kind === "pending";

  const subtotalCentavos = venue.pricePerDayCentavos;
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  const totalCentavos = subtotalCentavos + commissionCentavos;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) {
      return;
    }

    const nextErrors: FieldErrors = validateCommonFields({
      organizerName,
      organizerCompany,
      organizerEmail,
      organizerPhone,
      notes,
    });

    if (!effectiveDate) {
      nextErrors.eventDate = "Select an event date.";
    } else if (venue.bookedDates.includes(effectiveDate)) {
      nextErrors.eventDate = "This venue is already booked on the selected date.";
    }

    const parsedGuests = Number.parseInt(guestCount, 10);
    if (!Number.isFinite(parsedGuests) || parsedGuests < 1) {
      nextErrors.guestCount = "Enter at least 1 guest.";
    } else if (parsedGuests > venue.capacity) {
      nextErrors.guestCount = `Maximum capacity is ${venue.capacity} guests.`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const payload: VenueBookingPayload = {
      listingType: "venue",
      listingId: venue.id,
      eventDate: effectiveDate,
      quantity: 1,
      guestCount: parsedGuests,
      deliveryCity: null,
      organizerName: organizerName.trim(),
      organizerCompany: organizerCompany.trim() || undefined,
      organizerEmail: organizerEmail.trim(),
      organizerPhone: organizerPhone.trim(),
      notes: notes.trim() || undefined,
    };

    onSubmit?.(payload);
  };

  return (
    <form className="booking-card" onSubmit={handleSubmit} noValidate aria-label="Book venue">
      <div className="booking-card-header">
        <h2>Book for your event</h2>
        <p className="booking-rate">
          <strong>{formatPesos(venue.pricePerDayCentavos)}</strong> / day
        </p>
      </div>

      <div className="booking-field-grid">
        <div className="form-field">
          <label htmlFor={`${formId}-date`}>Event date</label>
          <input
            id={`${formId}-date`}
            type="date"
            value={effectiveDate}
            onChange={(e) => {
              setDate(e.target.value);
              onDateChange?.(e.target.value);
              setErrors((prev) => ({ ...prev, eventDate: undefined }));
            }}
            aria-invalid={Boolean(errors.eventDate || isBookedDate)}
            aria-describedby={errors.eventDate ? `${formId}-date-err` : undefined}
          />
          {errors.eventDate ? (
            <p id={`${formId}-date-err`} className="field-error" role="alert">
              {errors.eventDate}
            </p>
          ) : isBookedDate ? (
            <p className="field-error" role="alert">
              This date is unavailable for {venue.name}.
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label htmlFor={`${formId}-guests`}>Guests (max {venue.capacity})</label>
          <input
            id={`${formId}-guests`}
            type="number"
            min={1}
            max={venue.capacity}
            value={guestCount}
            onChange={(e) => {
              setGuestCount(e.target.value);
              setErrors((prev) => ({ ...prev, guestCount: undefined }));
            }}
            aria-invalid={Boolean(errors.guestCount)}
            aria-describedby={errors.guestCount ? `${formId}-guests-err` : undefined}
          />
          {errors.guestCount ? (
            <p id={`${formId}-guests-err`} className="field-error" role="alert">
              {errors.guestCount}
            </p>
          ) : null}
        </div>
      </div>

      <OrganizerFields
        formId={formId}
        organizerName={organizerName}
        organizerCompany={organizerCompany}
        organizerEmail={organizerEmail}
        organizerPhone={organizerPhone}
        notes={notes}
        errors={errors}
        onNameChange={(val) => {
          setOrganizerName(val);
          setErrors((prev) => ({ ...prev, organizerName: undefined }));
        }}
        onCompanyChange={setOrganizerCompany}
        onEmailChange={(val) => {
          setOrganizerEmail(val);
          setErrors((prev) => ({ ...prev, organizerEmail: undefined }));
        }}
        onPhoneChange={(val) => {
          setOrganizerPhone(val);
          setErrors((prev) => ({ ...prev, organizerPhone: undefined }));
        }}
        onNotesChange={setNotes}
      />

      <div className="fee-breakdown" aria-label="Fee breakdown">
        <div className="fee-row">
          <span>Venue · 1 day</span>
          <span>{formatPesos(subtotalCentavos)}</span>
        </div>
        <div className="fee-row">
          <span>Platform fee · 10%</span>
          <span>{formatPesos(commissionCentavos)}</span>
        </div>
        <div className="fee-row fee-row-total">
          <span>Total</span>
          <span>{formatPesos(totalCentavos)}</span>
        </div>
      </div>

      <StatusBanner status={status} />

      <button type="submit" className="primary-button-full" disabled={isPending}>
        {isPending ? "Submitting booking…" : "Confirm booking"}
      </button>

      <p className="booking-demo-note">Demo booking · No payment is collected.</p>
    </form>
  );
}

export interface EquipmentBookingFormProps {
  equipment: EquipmentDetail;
  selectedDate: string;
  availableQuantity: number | null;
  initialDeliveryCity?: MetroCebuCity | "";
  initialQuantity?: number;
  status?: BookingFormStatus;
  onDateChange?: (date: string) => void;
  onDeliveryCityChange?: (city: MetroCebuCity) => void;
  onSubmit?: (payload: EquipmentBookingPayload) => void;
}

export function EquipmentBookingForm({
  equipment,
  selectedDate,
  availableQuantity,
  initialDeliveryCity,
  initialQuantity,
  status = { kind: "idle" },
  onDateChange,
  onDeliveryCityChange,
  onSubmit,
}: EquipmentBookingFormProps) {
  const formId = useId();
  const [date, setDate] = useState(selectedDate);
  const [deliveryCity, setDeliveryCity] = useState<MetroCebuCity>(
    initialDeliveryCity && equipment.serviceCities.includes(initialDeliveryCity)
      ? initialDeliveryCity
      : initialDeliveryCity || equipment.serviceCities[0] || "Cebu City",
  );
  const defaultQty = Math.max(equipment.minOrderQuantity, initialQuantity ?? equipment.minOrderQuantity);
  const [quantity, setQuantity] = useState(String(defaultQty));
  const [organizerName, setOrganizerName] = useState("");
  const [organizerCompany, setOrganizerCompany] = useState("");
  const [organizerEmail, setOrganizerEmail] = useState("");
  const [organizerPhone, setOrganizerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const effectiveDate = selectedDate || date;
  const maxStock = availableQuantity ?? equipment.quantityTotal;
  const isOutOfCoverage = !equipment.serviceCities.includes(deliveryCity);
  const isNoStock = availableQuantity !== null && availableQuantity < equipment.minOrderQuantity;
  const isPending = status.kind === "pending";

  const parsedQty = Number.parseInt(quantity, 10);
  const safeQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : equipment.minOrderQuantity;
  const subtotalCentavos = safeQty * equipment.pricePerUnitCentavos;
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  const totalCentavos = subtotalCentavos + commissionCentavos;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) {
      return;
    }

    const nextErrors: FieldErrors = validateCommonFields({
      organizerName,
      organizerCompany,
      organizerEmail,
      organizerPhone,
      notes,
    });

    if (!effectiveDate) {
      nextErrors.eventDate = "Select an event date.";
    }

    if (!equipment.serviceCities.includes(deliveryCity)) {
      nextErrors.deliveryCity = `${equipment.name} does not deliver to ${deliveryCity}. Choose ${equipment.serviceCities.join(", ")}.`;
    }

    if (!Number.isFinite(parsedQty) || parsedQty < equipment.minOrderQuantity) {
      nextErrors.quantity = `Minimum order is ${equipment.minOrderQuantity} ${pluralizeUnit(
        equipment.unitLabel,
        equipment.minOrderQuantity,
      )}.`;
    } else if (parsedQty > maxStock) {
      nextErrors.quantity = `Only ${maxStock} ${pluralizeUnit(equipment.unitLabel, maxStock)} available on this date.`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const payload: EquipmentBookingPayload = {
      listingType: "equipment",
      listingId: equipment.id,
      eventDate: effectiveDate,
      quantity: parsedQty,
      guestCount: null,
      deliveryCity,
      organizerName: organizerName.trim(),
      organizerCompany: organizerCompany.trim() || undefined,
      organizerEmail: organizerEmail.trim(),
      organizerPhone: organizerPhone.trim(),
      notes: notes.trim() || undefined,
    };

    onSubmit?.(payload);
  };

  return (
    <form className="booking-card" onSubmit={handleSubmit} noValidate aria-label="Book equipment">
      <div className="booking-card-header">
        <h2>Book for your event</h2>
        <p className="booking-rate">
          <strong>{formatPesos(equipment.pricePerUnitCentavos)}</strong> / {equipment.unitLabel} / day
        </p>
        <p className="booking-sub-hint">
          Minimum {equipment.minOrderQuantity} ·{" "}
          {availableQuantity !== null
            ? `${availableQuantity} ${pluralizeUnit(equipment.unitLabel, availableQuantity)} available`
            : `${equipment.quantityTotal} total stock`}
        </p>
      </div>

      <div className="booking-field-grid">
        <div className="form-field">
          <label htmlFor={`${formId}-date`}>Event date</label>
          <input
            id={`${formId}-date`}
            type="date"
            value={effectiveDate}
            onChange={(e) => {
              setDate(e.target.value);
              onDateChange?.(e.target.value);
              setErrors((prev) => ({ ...prev, eventDate: undefined }));
            }}
            aria-invalid={Boolean(errors.eventDate)}
            aria-describedby={errors.eventDate ? `${formId}-date-err` : undefined}
          />
          {errors.eventDate ? (
            <p id={`${formId}-date-err`} className="field-error" role="alert">
              {errors.eventDate}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label htmlFor={`${formId}-city`}>Delivery city</label>
          <select
            id={`${formId}-city`}
            value={deliveryCity}
            onChange={(e) => {
              const raw = e.target.value;
              if (isMetroCebuCity(raw)) {
                setDeliveryCity(raw);
                onDeliveryCityChange?.(raw);
                setErrors((prev) => ({ ...prev, deliveryCity: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.deliveryCity || isOutOfCoverage)}
            aria-describedby={errors.deliveryCity ? `${formId}-city-err` : undefined}
          >
            {METRO_CEBU_CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
                {equipment.serviceCities.includes(city) ? "" : " (outside coverage)"}
              </option>
            ))}
          </select>
          {errors.deliveryCity ? (
            <p id={`${formId}-city-err`} className="field-error" role="alert">
              {errors.deliveryCity}
            </p>
          ) : isOutOfCoverage ? (
            <p className="field-error" role="alert">
              Outside delivery coverage ({equipment.serviceCities.join(", ")}).
            </p>
          ) : null}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-qty`}>
          Quantity ({pluralizeUnit(equipment.unitLabel, 2)})
        </label>
        <input
          id={`${formId}-qty`}
          type="number"
          min={equipment.minOrderQuantity}
          max={Math.max(equipment.minOrderQuantity, maxStock)}
          value={quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            setErrors((prev) => ({ ...prev, quantity: undefined }));
          }}
          aria-invalid={Boolean(errors.quantity || isNoStock)}
          aria-describedby={errors.quantity ? `${formId}-qty-err` : undefined}
        />
        {errors.quantity ? (
          <p id={`${formId}-qty-err`} className="field-error" role="alert">
            {errors.quantity}
          </p>
        ) : isNoStock ? (
          <p className="field-error" role="alert">
            Insufficient stock on {effectiveDate} (minimum {equipment.minOrderQuantity} required).
          </p>
        ) : null}
      </div>

      <OrganizerFields
        formId={formId}
        organizerName={organizerName}
        organizerCompany={organizerCompany}
        organizerEmail={organizerEmail}
        organizerPhone={organizerPhone}
        notes={notes}
        errors={errors}
        onNameChange={(val) => {
          setOrganizerName(val);
          setErrors((prev) => ({ ...prev, organizerName: undefined }));
        }}
        onCompanyChange={setOrganizerCompany}
        onEmailChange={(val) => {
          setOrganizerEmail(val);
          setErrors((prev) => ({ ...prev, organizerEmail: undefined }));
        }}
        onPhoneChange={(val) => {
          setOrganizerPhone(val);
          setErrors((prev) => ({ ...prev, organizerPhone: undefined }));
        }}
        onNotesChange={setNotes}
      />

      <div className="fee-breakdown" aria-label="Fee breakdown">
        <div className="fee-row">
          <span>
            {safeQty} {pluralizeUnit(equipment.unitLabel, safeQty)} ×{" "}
            {formatPesos(equipment.pricePerUnitCentavos)}
          </span>
          <span>{formatPesos(subtotalCentavos)}</span>
        </div>
        <div className="fee-row">
          <span>Platform fee · 10%</span>
          <span>{formatPesos(commissionCentavos)}</span>
        </div>
        <div className="fee-row fee-row-total">
          <span>Total</span>
          <span>{formatPesos(totalCentavos)}</span>
        </div>
      </div>

      <StatusBanner status={status} />

      <button type="submit" className="primary-button-full" disabled={isPending}>
        {isPending ? "Submitting booking…" : "Confirm booking"}
      </button>

      <p className="booking-demo-note">Demo booking · No payment is collected.</p>
    </form>
  );
}

function OrganizerFields({
  formId,
  organizerName,
  organizerCompany,
  organizerEmail,
  organizerPhone,
  notes,
  errors,
  onNameChange,
  onCompanyChange,
  onEmailChange,
  onPhoneChange,
  onNotesChange,
}: {
  formId: string;
  organizerName: string;
  organizerCompany: string;
  organizerEmail: string;
  organizerPhone: string;
  notes: string;
  errors: FieldErrors;
  onNameChange: (val: string) => void;
  onCompanyChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onNotesChange: (val: string) => void;
}) {
  return (
    <fieldset className="organizer-fieldset">
      <legend>Your details</legend>
      <div className="form-field">
        <label htmlFor={`${formId}-name`}>Organizer name</label>
        <input
          id={`${formId}-name`}
          type="text"
          placeholder="Marco Reyes"
          value={organizerName}
          onChange={(e) => onNameChange(e.target.value)}
          aria-invalid={Boolean(errors.organizerName)}
          aria-describedby={errors.organizerName ? `${formId}-name-err` : undefined}
        />
        {errors.organizerName ? (
          <p id={`${formId}-name-err`} className="field-error" role="alert">
            {errors.organizerName}
          </p>
        ) : null}
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-company`}>Company or team (optional)</label>
        <input
          id={`${formId}-company`}
          type="text"
          placeholder="Cebu Ops Collective"
          value={organizerCompany}
          onChange={(e) => onCompanyChange(e.target.value)}
        />
      </div>

      <div className="booking-field-grid">
        <div className="form-field">
          <label htmlFor={`${formId}-email`}>Email</label>
          <input
            id={`${formId}-email`}
            type="email"
            placeholder="marco@company.ph"
            value={organizerEmail}
            onChange={(e) => onEmailChange(e.target.value)}
            aria-invalid={Boolean(errors.organizerEmail)}
            aria-describedby={errors.organizerEmail ? `${formId}-email-err` : undefined}
          />
          {errors.organizerEmail ? (
            <p id={`${formId}-email-err`} className="field-error" role="alert">
              {errors.organizerEmail}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label htmlFor={`${formId}-phone`}>Phone</label>
          <input
            id={`${formId}-phone`}
            type="tel"
            placeholder="+63 917 555 0142"
            value={organizerPhone}
            onChange={(e) => onPhoneChange(e.target.value)}
            aria-invalid={Boolean(errors.organizerPhone)}
            aria-describedby={errors.organizerPhone ? `${formId}-phone-err` : undefined}
          />
          {errors.organizerPhone ? (
            <p id={`${formId}-phone-err`} className="field-error" role="alert">
              {errors.organizerPhone}
            </p>
          ) : null}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-notes`}>Event notes (optional)</label>
        <textarea
          id={`${formId}-notes`}
          rows={2}
          placeholder="Setup time, gate access, or layout notes"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
        />
      </div>
    </fieldset>
  );
}

function StatusBanner({ status }: { status: BookingFormStatus }) {
  switch (status.kind) {
    case "idle":
    case "pending":
      return null;
    case "success":
      return (
        <div className="form-status form-status-success" role="status">
          Booking confirmed ({status.bookingReference}).
        </div>
      );
    case "conflict":
    case "error":
      return (
        <div className="form-status form-status-error" role="alert">
          {status.message}
        </div>
      );
  }
}

export type { BookingSubmissionPayload };
