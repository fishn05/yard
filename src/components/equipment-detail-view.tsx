"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { EquipmentBookingForm } from "@/components/booking-forms";
import { getEquipmentRemainingForDate } from "@/lib/fixtures";
import {
  buildContextQuery,
  formatEventDate,
  getEquipmentCategoryLabel,
  isMetroCebuCity,
  pluralizeUnit,
} from "@/lib/format";
import type {
  BookingFormStatus,
  EquipmentBookingPayload,
  EquipmentDetail,
  MetroCebuCity,
} from "@/lib/types";

export interface EquipmentDetailViewProps {
  equipment: EquipmentDetail;
  initialDate?: string | null;
  initialCity?: string | null;
  initialQuantity?: number;
  formStatus?: BookingFormStatus;
  onSubmitBooking?: (payload: EquipmentBookingPayload) => void;
  bookingFormSlot?: ReactNode;
}

export function EquipmentDetailView({
  equipment,
  initialDate,
  initialCity,
  initialQuantity,
  formStatus,
  onSubmitBooking,
  bookingFormSlot,
}: EquipmentDetailViewProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(initialDate ?? "2026-12-18");
  const [selectedCity, setSelectedCity] = useState<MetroCebuCity | "">(
    isMetroCebuCity(initialCity) ? initialCity : equipment.serviceCities[0] ?? "Cebu City",
  );
  const [localStatus, setLocalStatus] = useState<BookingFormStatus>({ kind: "idle" });

  const effectiveStatus = formStatus ?? localStatus;
  const availableQuantity = getEquipmentRemainingForDate(equipment, selectedDate);
  const categoryLabel = getEquipmentCategoryLabel(equipment.category);

  const handleDefaultSubmit = (payload: EquipmentBookingPayload) => {
    if (onSubmitBooking) {
      onSubmitBooking(payload);
      return;
    }
    setLocalStatus({ kind: "pending" });
    const confirmationQuery = buildContextQuery({
      date: payload.eventDate,
      city: payload.deliveryCity,
      qty: payload.quantity,
    });
    router.push(`/bookings/YRD-DEMO-E001${confirmationQuery}`);
  };

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/equipment">Equipment</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/equipment${buildContextQuery({ category: equipment.category })}`}>
          {categoryLabel}
        </Link>
        <span aria-hidden="true">/</span>
        <span>{equipment.name}</span>
      </nav>

      <div className="detail-photo-hero">
        <img src={equipment.imageUrl} alt={equipment.name} />
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <header className="detail-title-block">
            <h1>{equipment.name}</h1>
            <p className="detail-subtitle">
              Dispatches from {equipment.city} · Delivery across Metro Cebu
            </p>
          </header>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-about-title">
            <h2 id="equip-about-title">Ready for your event setup</h2>
            <p>{equipment.description}</p>
          </section>

          <hr className="detail-divider" />

          <section className="detail-section" aria-labelledby="equip-specs-title">
            <h2 id="equip-specs-title">Rental specifications</h2>
            <dl className="specs-grid">
              <div className="spec-item">
                <dt>Unit</dt>
                <dd>Per {equipment.unitLabel}</dd>
              </div>
              <div className="spec-item">
                <dt>Minimum order</dt>
                <dd>
                  {equipment.minOrderQuantity}{" "}
                  {pluralizeUnit(equipment.unitLabel, equipment.minOrderQuantity)}
                </dd>
              </div>
              <div className="spec-item">
                <dt>Available {selectedDate ? formatEventDate(selectedDate) : "total"}</dt>
                <dd>
                  {availableQuantity !== null
                    ? `${availableQuantity} ${pluralizeUnit(equipment.unitLabel, availableQuantity)}`
                    : `${equipment.quantityTotal} ${pluralizeUnit(
                        equipment.unitLabel,
                        equipment.quantityTotal,
                      )}`}
                </dd>
              </div>
              <div className="spec-item">
                <dt>Delivery coverage</dt>
                <dd>{equipment.serviceCities.join(" · ")}</dd>
              </div>
            </dl>
            <p className="specs-note">
              Choose an event date and delivery city before confirming. The available quantity
              reflects bookings for that date.
            </p>
          </section>

          <hr className="detail-divider" />

          <section className="supplier-card" aria-labelledby="equip-supplier-title">
            <h2 id="equip-supplier-title">{equipment.supplier.name}</h2>
            <p>
              {equipment.city} dispatch hub · {equipment.supplier.contactEmail}
            </p>
          </section>
        </div>

        <aside className="detail-rail" aria-label="Equipment booking form">
          {bookingFormSlot ?? (
            <EquipmentBookingForm
              equipment={equipment}
              selectedDate={selectedDate}
              availableQuantity={availableQuantity}
              initialDeliveryCity={selectedCity}
              initialQuantity={initialQuantity}
              status={effectiveStatus}
              onDateChange={setSelectedDate}
              onDeliveryCityChange={setSelectedCity}
              onSubmit={handleDefaultSubmit}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
