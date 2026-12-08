"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  calculateCommissionCentavos,
  calculateRentalDays,
  formatPesos,
  isMetroCebuCity,
  METRO_CEBU_CITIES,
  pluralizeUnit,
} from "@/lib/format";
import {
  addToCart,
  loadOrganizerProfile,
  saveOrganizerProfile,
  STORAGE_SYNC_EVENT,
} from "@/lib/booking-draft";
import type {
  BookingFormStatus,
  BookingSubmissionPayload,
  EquipmentBookingPayload,
  EquipmentDetail,
  MetroCebuCity,
  OrganizerProfile,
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

type FieldName =
  | "eventDate"
  | "endDate"
  | "guestCount"
  | "quantity"
  | "deliveryCity"
  | "organizerName"
  | "organizerEmail"
  | "organizerPhone";

type FieldErrors = Partial<Record<FieldName, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const emptySubscribe = () => () => {};
let cachedTodayIso: string | null = null;

function getClientTodayIso(): string {
  if (cachedTodayIso === null) {
    cachedTodayIso = getTodayIsoDate();
  }
  return cachedTodayIso;
}

export function useTodayIsoDate(): string {
  return useSyncExternalStore(emptySubscribe, getClientTodayIso, () => "");
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(STORAGE_SYNC_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORAGE_SYNC_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

let lastProfileRaw: string | null = null;
let lastProfileParsed: OrganizerProfile | null = null;

function getClientOrganizerProfile(): OrganizerProfile | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem("yard:organizer-profile");
    if (raw !== lastProfileRaw) {
      lastProfileRaw = raw;
      lastProfileParsed = loadOrganizerProfile();
    }
    return lastProfileParsed;
  } catch {
    return null;
  }
}

function useSavedOrganizerProfile(): OrganizerProfile | null {
  return useSyncExternalStore(subscribeStorage, getClientOrganizerProfile, () => null);
}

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

function computeQuantityPresets(minOrder: number, maxStock: number): Array<number> {
  const candidates =
    maxStock <= 12
      ? [minOrder, minOrder + 1, minOrder + 3, maxStock]
      : [minOrder, 25, 50, 100, 150];

  const unique: Array<number> = [];
  for (const val of candidates) {
    if (val >= minOrder && val <= maxStock && !unique.includes(val)) {
      unique.push(val);
    }
  }
  return unique.slice(0, 4);
}

interface StepperControlProps {
  id: string;
  value: string;
  min: number;
  max: number;
  step?: number;
  decrementLabel: string;
  incrementLabel: string;
  invalid: boolean;
  describedBy?: string;
  onChange: (nextValue: string) => void;
  onBlur: () => void;
}

function StepperControl({
  id,
  value,
  min,
  max,
  step = 1,
  decrementLabel,
  incrementLabel,
  invalid,
  describedBy,
  onChange,
  onBlur,
}: StepperControlProps) {
  const numericValue = Number.parseInt(value, 10);
  const current = Number.isFinite(numericValue) ? numericValue : min;

  const handleStep = (delta: number) => {
    const next = Math.min(max, Math.max(min, current + delta));
    onChange(String(next));
  };

  return (
    <div className="stepper-control">
      <button
        type="button"
        onClick={() => handleStep(-step)}
        disabled={current <= min}
        aria-label={decrementLabel}
      >
        −
      </button>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
      <button
        type="button"
        onClick={() => handleStep(step)}
        disabled={current >= max}
        aria-label={incrementLabel}
      >
        +
      </button>
    </div>
  );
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
  const todayIso = useTodayIsoDate();
  const savedProfile = useSavedOrganizerProfile();
  const wasClamped = initialGuestCount > venue.capacity;

  const [date, setDate] = useState(selectedDate);
  const [endDate, setEndDate] = useState("");
  const [guestCount, setGuestCount] = useState(
    String(Math.max(1, Math.min(initialGuestCount, venue.capacity))),
  );
  const [organizerName, setOrganizerName] = useState<string | null>(null);
  const [organizerCompany, setOrganizerCompany] = useState<string | null>(null);
  const [organizerEmail, setOrganizerEmail] = useState<string | null>(null);
  const [organizerPhone, setOrganizerPhone] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  const effectiveName = organizerName ?? savedProfile?.organizerName ?? "";
  const effectiveCompany = organizerCompany ?? savedProfile?.organizerCompany ?? "";
  const effectiveEmail = organizerEmail ?? savedProfile?.organizerEmail ?? "";
  const effectivePhone = organizerPhone ?? savedProfile?.organizerPhone ?? "";

  const effectiveDate = selectedDate || date;
  const effectiveEndDate = endDate && effectiveDate && endDate >= effectiveDate ? endDate : "";
  const daysCount = calculateRentalDays(effectiveDate, effectiveEndDate || undefined);
  const isBookedDate = Boolean(effectiveDate && venue.bookedDates.includes(effectiveDate));
  const isPending = status.kind === "pending";

  const subtotalCentavos = venue.pricePerDayCentavos * daysCount;
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  const totalCentavos = subtotalCentavos + commissionCentavos;

  const validateVenueDate = (value: string): string | undefined => {
    if (!value) {
      return "Select an event date.";
    }
    if (todayIso && value < todayIso) {
      return "Choose today or a future date.";
    }
    if (venue.bookedDates.includes(value)) {
      return "This venue is already booked on the selected date.";
    }
    return undefined;
  };

  const validateEndDate = (value: string): string | undefined => {
    if (!value) {
      return undefined;
    }
    if (effectiveDate && value < effectiveDate) {
      return "End date must be on or after the start date.";
    }
    return undefined;
  };

  const validateGuestCount = (value: string): string | undefined => {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      return "Enter at least 1 guest.";
    }
    if (parsed > venue.capacity) {
      return `Maximum capacity is ${venue.capacity} guests.`;
    }
    return undefined;
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) {
      return;
    }

    const nextErrors: FieldErrors = validateCommonFields({
      organizerName: effectiveName,
      organizerCompany: effectiveCompany,
      organizerEmail: effectiveEmail,
      organizerPhone: effectivePhone,
      notes,
    });

    const dateError = validateVenueDate(effectiveDate);
    if (dateError) {
      nextErrors.eventDate = dateError;
    }

    const endDateError = validateEndDate(endDate);
    if (endDateError) {
      nextErrors.endDate = endDateError;
    }

    const guestsError = validateGuestCount(guestCount);
    if (guestsError) {
      nextErrors.guestCount = guestsError;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    saveOrganizerProfile({
      organizerName: effectiveName.trim(),
      organizerCompany: effectiveCompany.trim() || undefined,
      organizerEmail: effectiveEmail.trim(),
      organizerPhone: effectivePhone.trim(),
    });

    const parsedGuests = Number.parseInt(guestCount, 10);
    const payload: VenueBookingPayload = {
      listingType: "venue",
      listingId: venue.id,
      eventDate: effectiveDate,
      endDate: effectiveEndDate && effectiveEndDate > effectiveDate ? effectiveEndDate : undefined,
      daysCount: daysCount > 1 ? daysCount : undefined,
      quantity: 1,
      guestCount: parsedGuests,
      deliveryCity: null,
      organizerName: effectiveName.trim(),
      organizerCompany: effectiveCompany.trim() || undefined,
      organizerEmail: effectiveEmail.trim(),
      organizerPhone: effectivePhone.trim(),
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
          <label htmlFor={`${formId}-date`}>Start date</label>
          <CustomDatePicker
            id={`${formId}-date`}
            ariaLabel="Start date"
            value={effectiveDate}
            min={todayIso || undefined}
            bookedDates={venue.bookedDates}
            placeholder="Select start date"
            allowClear={false}
            variant="field"
            onChange={(nextDate) => {
              setDate(nextDate);
              onDateChange?.(nextDate);
              setErrors((prev) => ({ ...prev, eventDate: undefined }));
            }}
            onBlur={() =>
              setErrors((prev) => ({
                ...prev,
                eventDate: validateVenueDate(effectiveDate),
              }))
            }
            ariaInvalid={Boolean(errors.eventDate || isBookedDate)}
            ariaDescribedBy={errors.eventDate ? `${formId}-date-err` : undefined}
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
          <label htmlFor={`${formId}-end-date`}>End date (optional)</label>
          <CustomDatePicker
            id={`${formId}-end-date`}
            ariaLabel="End date (optional)"
            value={endDate}
            min={effectiveDate || todayIso || undefined}
            bookedDates={venue.bookedDates}
            placeholder="Same day"
            allowClear
            variant="field"
            onChange={(nextEndDate) => {
              setEndDate(nextEndDate);
              setErrors((prev) => ({ ...prev, endDate: undefined }));
            }}
            onBlur={() =>
              setErrors((prev) => ({
                ...prev,
                endDate: validateEndDate(endDate),
              }))
            }
            ariaInvalid={Boolean(errors.endDate)}
            ariaDescribedBy={errors.endDate ? `${formId}-end-date-err` : undefined}
          />
          {errors.endDate ? (
            <p id={`${formId}-end-date-err`} className="field-error" role="alert">
              {errors.endDate}
            </p>
          ) : null}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-guests`}>Guests (max {venue.capacity})</label>
        <StepperControl
          id={`${formId}-guests`}
          value={guestCount}
          min={1}
          max={venue.capacity}
          step={5}
          decrementLabel="Decrease guest count"
          incrementLabel="Increase guest count"
          invalid={Boolean(errors.guestCount)}
          describedBy={errors.guestCount ? `${formId}-guests-err` : undefined}
          onChange={(val) => {
            setGuestCount(val);
            setErrors((prev) => ({ ...prev, guestCount: undefined }));
          }}
          onBlur={() =>
            setErrors((prev) => ({
              ...prev,
              guestCount: validateGuestCount(guestCount),
            }))
          }
        />
        {wasClamped ? (
          <p className="booking-sub-hint" role="status">
            Adjusted from {initialGuestCount} to venue capacity ({venue.capacity} guests).
          </p>
        ) : null}
        {errors.guestCount ? (
          <p id={`${formId}-guests-err`} className="field-error" role="alert">
            {errors.guestCount}
          </p>
        ) : null}
      </div>

      <OrganizerFields
        formId={formId}
        organizerName={effectiveName}
        organizerCompany={effectiveCompany}
        organizerEmail={effectiveEmail}
        organizerPhone={effectivePhone}
        notes={notes}
        errors={errors}
        onNameChange={(val) => {
          setOrganizerName(val);
          setErrors((prev) => ({ ...prev, organizerName: undefined }));
        }}
        onNameBlur={() =>
          setErrors((prev) => ({
            ...prev,
            organizerName: effectiveName.trim() ? undefined : "Enter the organizer's full name.",
          }))
        }
        onCompanyChange={setOrganizerCompany}
        onEmailChange={(val) => {
          setOrganizerEmail(val);
          setErrors((prev) => ({ ...prev, organizerEmail: undefined }));
        }}
        onEmailBlur={() =>
          setErrors((prev) => ({
            ...prev,
            organizerEmail: EMAIL_PATTERN.test(effectiveEmail.trim())
              ? undefined
              : "Enter a valid email address.",
          }))
        }
        onPhoneChange={(val) => {
          setOrganizerPhone(val);
          setErrors((prev) => ({ ...prev, organizerPhone: undefined }));
        }}
        onPhoneBlur={() =>
          setErrors((prev) => ({
            ...prev,
            organizerPhone: effectivePhone.trim() ? undefined : "Enter a contact phone number.",
          }))
        }
        onNotesChange={setNotes}
      />

      <div className="fee-breakdown" aria-label="Fee breakdown">
        <div className="fee-row">
          <span>
            Venue · {daysCount} {daysCount === 1 ? "day" : "days"}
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
        {isPending ? (
          <>
            <span className="btn-spinner" aria-hidden="true" />
            Submitting booking…
          </>
        ) : (
          "Confirm booking"
        )}
      </button>

      <p className="booking-demo-note">
        No upfront payment required · Free cancellation up to 7 days before.
      </p>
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
  const todayIso = useTodayIsoDate();
  const savedProfile = useSavedOrganizerProfile();

  const [date, setDate] = useState(selectedDate);
  const [endDate, setEndDate] = useState("");
  const [deliveryCity, setDeliveryCity] = useState<MetroCebuCity>(
    initialDeliveryCity && equipment.serviceCities.includes(initialDeliveryCity)
      ? initialDeliveryCity
      : equipment.serviceCities[0] ?? "Cebu City",
  );
  const defaultQty = Math.max(
    equipment.minOrderQuantity,
    initialQuantity ?? equipment.minOrderQuantity,
  );
  const [quantity, setQuantity] = useState(String(defaultQty));
  const [organizerName, setOrganizerName] = useState<string | null>(null);
  const [organizerCompany, setOrganizerCompany] = useState<string | null>(null);
  const [organizerEmail, setOrganizerEmail] = useState<string | null>(null);
  const [organizerPhone, setOrganizerPhone] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [addedToCartNotice, setAddedToCartNotice] = useState(false);

  const effectiveName = organizerName ?? savedProfile?.organizerName ?? "";
  const effectiveCompany = organizerCompany ?? savedProfile?.organizerCompany ?? "";
  const effectiveEmail = organizerEmail ?? savedProfile?.organizerEmail ?? "";
  const effectivePhone = organizerPhone ?? savedProfile?.organizerPhone ?? "";

  const effectiveDate = selectedDate || date;
  const effectiveEndDate = endDate && effectiveDate && endDate >= effectiveDate ? endDate : "";
  const daysCount = calculateRentalDays(effectiveDate, effectiveEndDate || undefined);
  const maxStock = availableQuantity ?? equipment.quantityTotal;
  const isOutOfCoverage = !equipment.serviceCities.includes(deliveryCity);
  const isNoStock = availableQuantity !== null && availableQuantity < equipment.minOrderQuantity;
  const isPending = status.kind === "pending";

  const parsedQty = Number.parseInt(quantity, 10);
  const safeQty =
    Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : equipment.minOrderQuantity;
  const subtotalCentavos = safeQty * equipment.pricePerUnitCentavos * daysCount;
  const deliveryFeeCentavos = equipment.deliveryFeeByCity?.[deliveryCity] ?? 0;
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  const totalCentavos = subtotalCentavos + deliveryFeeCentavos + commissionCentavos;
  const qtyPresets = computeQuantityPresets(equipment.minOrderQuantity, maxStock);

  const validateEquipmentDate = (value: string): string | undefined => {
    if (!value) {
      return "Select an event date.";
    }
    if (todayIso && value < todayIso) {
      return "Choose today or a future date.";
    }
    return undefined;
  };

  const validateEndDate = (value: string): string | undefined => {
    if (!value) {
      return undefined;
    }
    if (effectiveDate && value < effectiveDate) {
      return "End date must be on or after the start date.";
    }
    return undefined;
  };

  const validateQuantity = (value: string): string | undefined => {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < equipment.minOrderQuantity) {
      return `Minimum order is ${equipment.minOrderQuantity} ${pluralizeUnit(
        equipment.unitLabel,
        equipment.minOrderQuantity,
      )}.`;
    }
    if (parsed > maxStock) {
      return `Only ${maxStock} ${pluralizeUnit(equipment.unitLabel, maxStock)} available on this date.`;
    }
    return undefined;
  };

  const handleAddToCart = () => {
    const qtyError = validateQuantity(quantity);
    if (qtyError) {
      setErrors((prev) => ({ ...prev, quantity: qtyError }));
      return;
    }
    addToCart({
      listingId: equipment.id,
      listingSlug: equipment.slug,
      listingName: equipment.name,
      imageUrl: equipment.imageUrl,
      quantity: safeQty,
      unitLabel: equipment.unitLabel,
      pricePerUnitCentavos: equipment.pricePerUnitCentavos,
    });
    setAddedToCartNotice(true);
    window.setTimeout(() => setAddedToCartNotice(false), 2500);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) {
      return;
    }

    const nextErrors: FieldErrors = validateCommonFields({
      organizerName: effectiveName,
      organizerCompany: effectiveCompany,
      organizerEmail: effectiveEmail,
      organizerPhone: effectivePhone,
      notes,
    });

    const dateError = validateEquipmentDate(effectiveDate);
    if (dateError) {
      nextErrors.eventDate = dateError;
    }

    const endDateError = validateEndDate(endDate);
    if (endDateError) {
      nextErrors.endDate = endDateError;
    }

    if (!equipment.serviceCities.includes(deliveryCity)) {
      nextErrors.deliveryCity = `${equipment.name} does not deliver to ${deliveryCity}. Choose ${equipment.serviceCities.join(", ")}.`;
    }

    const qtyError = validateQuantity(quantity);
    if (qtyError) {
      nextErrors.quantity = qtyError;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    saveOrganizerProfile({
      organizerName: effectiveName.trim(),
      organizerCompany: effectiveCompany.trim() || undefined,
      organizerEmail: effectiveEmail.trim(),
      organizerPhone: effectivePhone.trim(),
    });

    const payload: EquipmentBookingPayload = {
      listingType: "equipment",
      listingId: equipment.id,
      eventDate: effectiveDate,
      endDate: effectiveEndDate && effectiveEndDate > effectiveDate ? effectiveEndDate : undefined,
      daysCount: daysCount > 1 ? daysCount : undefined,
      quantity: parsedQty,
      guestCount: null,
      deliveryCity,
      deliveryFeeCentavos: deliveryFeeCentavos > 0 ? deliveryFeeCentavos : undefined,
      organizerName: effectiveName.trim(),
      organizerCompany: effectiveCompany.trim() || undefined,
      organizerEmail: effectiveEmail.trim(),
      organizerPhone: effectivePhone.trim(),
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
          <label htmlFor={`${formId}-date`}>Start date</label>
          <CustomDatePicker
            id={`${formId}-date`}
            ariaLabel="Start date"
            value={effectiveDate}
            min={todayIso || undefined}
            placeholder="Select start date"
            allowClear={false}
            variant="field"
            onChange={(nextDate) => {
              setDate(nextDate);
              onDateChange?.(nextDate);
              setErrors((prev) => ({ ...prev, eventDate: undefined }));
            }}
            onBlur={() =>
              setErrors((prev) => ({
                ...prev,
                eventDate: validateEquipmentDate(effectiveDate),
              }))
            }
            ariaInvalid={Boolean(errors.eventDate)}
            ariaDescribedBy={errors.eventDate ? `${formId}-date-err` : undefined}
          />
          {errors.eventDate ? (
            <p id={`${formId}-date-err`} className="field-error" role="alert">
              {errors.eventDate}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label htmlFor={`${formId}-end-date`}>End date (optional)</label>
          <CustomDatePicker
            id={`${formId}-end-date`}
            ariaLabel="End date (optional)"
            value={endDate}
            min={effectiveDate || todayIso || undefined}
            placeholder="Same day"
            allowClear
            variant="field"
            onChange={(nextEndDate) => {
              setEndDate(nextEndDate);
              setErrors((prev) => ({ ...prev, endDate: undefined }));
            }}
            onBlur={() =>
              setErrors((prev) => ({
                ...prev,
                endDate: validateEndDate(endDate),
              }))
            }
            ariaInvalid={Boolean(errors.endDate)}
            ariaDescribedBy={errors.endDate ? `${formId}-end-date-err` : undefined}
          />
          {errors.endDate ? (
            <p id={`${formId}-end-date-err`} className="field-error" role="alert">
              {errors.endDate}
            </p>
          ) : null}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor={`${formId}-city`}>Delivery city</label>
        <CustomSelect
          id={`${formId}-city`}
          ariaLabel="Delivery city"
          value={deliveryCity}
          variant="field"
          options={METRO_CEBU_CITIES.map((city) => {
            const supported = equipment.serviceCities.includes(city);
            const fee = equipment.deliveryFeeByCity?.[city];
            return {
              value: city,
              label: city,
              disabled: !supported,
              hint: supported
                ? fee !== undefined
                  ? `+${formatPesos(fee)} delivery`
                  : undefined
                : "Outside coverage",
            };
          })}
          onChange={(raw) => {
            if (isMetroCebuCity(raw) && equipment.serviceCities.includes(raw)) {
              setDeliveryCity(raw);
              onDeliveryCityChange?.(raw);
              setErrors((prev) => ({ ...prev, deliveryCity: undefined }));
            }
          }}
          ariaInvalid={Boolean(errors.deliveryCity || isOutOfCoverage)}
          ariaDescribedBy={errors.deliveryCity ? `${formId}-city-err` : undefined}
        />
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

      <div className="form-field">
        <label htmlFor={`${formId}-qty`}>
          Quantity ({pluralizeUnit(equipment.unitLabel, 2)})
        </label>
        <StepperControl
          id={`${formId}-qty`}
          value={quantity}
          min={equipment.minOrderQuantity}
          max={Math.max(equipment.minOrderQuantity, maxStock)}
          step={equipment.minOrderQuantity >= 10 ? 5 : 1}
          decrementLabel={`Decrease ${equipment.unitLabel} quantity`}
          incrementLabel={`Increase ${equipment.unitLabel} quantity`}
          invalid={Boolean(errors.quantity || isNoStock)}
          describedBy={errors.quantity ? `${formId}-qty-err` : undefined}
          onChange={(val) => {
            setQuantity(val);
            setErrors((prev) => ({ ...prev, quantity: undefined }));
          }}
          onBlur={() =>
            setErrors((prev) => ({
              ...prev,
              quantity: validateQuantity(quantity),
            }))
          }
        />
        {qtyPresets.length > 1 ? (
          <div className="qty-preset-row" role="group" aria-label="Quick quantity presets">
            {qtyPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                className="qty-preset-chip"
                data-active={parsedQty === preset}
                onClick={() => {
                  setQuantity(String(preset));
                  setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
              >
                {preset} {pluralizeUnit(equipment.unitLabel, preset)}
              </button>
            ))}
          </div>
        ) : null}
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
        organizerName={effectiveName}
        organizerCompany={effectiveCompany}
        organizerEmail={effectiveEmail}
        organizerPhone={effectivePhone}
        notes={notes}
        errors={errors}
        onNameChange={(val) => {
          setOrganizerName(val);
          setErrors((prev) => ({ ...prev, organizerName: undefined }));
        }}
        onNameBlur={() =>
          setErrors((prev) => ({
            ...prev,
            organizerName: effectiveName.trim() ? undefined : "Enter the organizer's full name.",
          }))
        }
        onCompanyChange={setOrganizerCompany}
        onEmailChange={(val) => {
          setOrganizerEmail(val);
          setErrors((prev) => ({ ...prev, organizerEmail: undefined }));
        }}
        onEmailBlur={() =>
          setErrors((prev) => ({
            ...prev,
            organizerEmail: EMAIL_PATTERN.test(effectiveEmail.trim())
              ? undefined
              : "Enter a valid email address.",
          }))
        }
        onPhoneChange={(val) => {
          setOrganizerPhone(val);
          setErrors((prev) => ({ ...prev, organizerPhone: undefined }));
        }}
        onPhoneBlur={() =>
          setErrors((prev) => ({
            ...prev,
            organizerPhone: effectivePhone.trim() ? undefined : "Enter a contact phone number.",
          }))
        }
        onNotesChange={setNotes}
      />

      <div className="fee-breakdown" aria-label="Fee breakdown">
        <div className="fee-row">
          <span>
            {safeQty} {pluralizeUnit(equipment.unitLabel, safeQty)} ×{" "}
            {formatPesos(equipment.pricePerUnitCentavos)}
            {daysCount > 1 ? ` × ${daysCount} days` : ""}
          </span>
          <span>{formatPesos(subtotalCentavos)}</span>
        </div>
        {deliveryFeeCentavos > 0 ? (
          <div className="fee-row">
            <span>Delivery ({deliveryCity})</span>
            <span>{formatPesos(deliveryFeeCentavos)}</span>
          </div>
        ) : null}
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

      <div style={{ display: "grid", gap: "8px" }}>
        <button
          type="submit"
          className="primary-button-full"
          disabled={isPending || isOutOfCoverage || isNoStock}
        >
          {isPending ? (
            <>
              <span className="btn-spinner" aria-hidden="true" />
              Submitting booking…
            </>
          ) : (
            "Confirm booking"
          )}
        </button>

        <button
          type="button"
          className="secondary-button-pill"
          style={{ width: "100%", justifyContent: "center" }}
          disabled={isNoStock}
          onClick={handleAddToCart}
        >
          {addedToCartNotice ? "Added to setup cart!" : "Add to setup cart"}
        </button>
      </div>

      <p className="booking-demo-note">
        No upfront payment required · Free cancellation up to 7 days before.
      </p>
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
  onNameBlur,
  onCompanyChange,
  onEmailChange,
  onEmailBlur,
  onPhoneChange,
  onPhoneBlur,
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
  onNameBlur: () => void;
  onCompanyChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onEmailBlur: () => void;
  onPhoneChange: (val: string) => void;
  onPhoneBlur: () => void;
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
          onBlur={onNameBlur}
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
            onBlur={onEmailBlur}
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
            onBlur={onPhoneBlur}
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
