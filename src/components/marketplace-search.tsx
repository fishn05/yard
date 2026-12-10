"use client";
import { createContext, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {
  Armchair,
  Building2,
  CalendarDays,
  Layers,
  MapPin,
  Package,
  Search,
  Users,
} from "lucide-react";
import { EventDateSegment } from "./event-date-fields";
import { CountPicker } from "./ui/count-picker";
import { CustomSelect } from "./ui/custom-select";
import {
  buildContextQuery,
  EQUIPMENT_CATEGORIES,
  isEquipmentCategory,
  isMetroCebuCity,
  METRO_CEBU_CITIES,
} from "@/lib/format";
import type { EquipmentCategory, MetroCebuCity } from "@/lib/types";
export type DiscoveryTab = "venues" | "equipment" | "both";

export interface HomeSearchEvent {
  mode: DiscoveryTab;
  city: MetroCebuCity | "";
  date: string;
  endDate?: string;
  guests?: number;
  category?: EquipmentCategory | "";
  qty?: number;
}

function useSearchState(initial?: URLSearchParams) {
  const city = initial?.get("city") || "";
  const initialCity = isMetroCebuCity(city) ? city : "";
  const category = initial?.get("category") || "";
  const initialCategory = isEquipmentCategory(category) ? category : "";
  const [activeTab, setActiveTab] = useState<DiscoveryTab>(
    initial?.get("mode") === "equipment"
      ? "equipment"
      : initial?.get("flow") === "both"
        ? "both"
        : "venues",
  );

  const [venueCity, setVenueCity] = useState<MetroCebuCity | "">(initialCity);
  const [venueDate, setVenueDate] = useState(initial?.get("date") || "");
  const [venueEndDate, setVenueEndDate] = useState(initial?.get("endDate") || "");
  const [guests, setGuests] = useState(initial?.get("guests") || "");

  const [equipCity, setEquipCity] = useState<MetroCebuCity | "">(initialCity);
  const [equipDate, setEquipDate] = useState(initial?.get("date") || "");
  const [equipEndDate, setEquipEndDate] = useState(initial?.get("endDate") || "");
  const [equipCategory, setEquipCategory] = useState<EquipmentCategory | "">(initialCategory);
  const [qty, setQty] = useState(initial?.get("qty") || "1");

  return {
    activeTab,
    setActiveTab,
    venueCity,
    setVenueCity,
    venueDate,
    setVenueDate,
    venueEndDate,
    setVenueEndDate,
    guests,
    setGuests,
    equipCity,
    setEquipCity,
    equipDate,
    setEquipDate,
    equipEndDate,
    setEquipEndDate,
    equipCategory,
    setEquipCategory,
    qty,
    setQty,
  };
}
const SearchContext = createContext<ReturnType<typeof useSearchState> | null>(null);
export function MarketplaceSearchProvider({
  children,
  initial,
}: {
  children: ReactNode;
  initial?: URLSearchParams;
}) {
  const state = useSearchState(initial);
  return <SearchContext.Provider value={state}>{children}</SearchContext.Provider>;
}
export function useMarketplaceSearch() {
  const state = useContext(SearchContext);
  if (!state) {
    throw new Error("MarketplaceSearchProvider is missing.");
  }
  return state;
}
export function MarketplaceSearchTabs() {
  const { activeTab, setActiveTab } = useMarketplaceSearch();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabs: ReadonlyArray<{ id: DiscoveryTab; label: string; icon: typeof Building2 }> = [
    { id: "venues", label: "Venues", icon: Building2 },
    { id: "equipment", label: "Equipment", icon: Armchair },
    { id: "both", label: "Plan both", icon: Package },
  ];

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : (index - 1 + tabs.length) % tabs.length;
    setActiveTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="marketplace-tabs" role="tablist" aria-label="Marketplace mode">
      {tabs.map((tab, index) => {
        const Icon = tab.icon;
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            tabIndex={selected ? 0 : -1}
            aria-selected={selected}
            className="marketplace-tab"
            data-active={selected}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            <span className="marketplace-tab-label">
              <Icon size={20} aria-hidden="true" />
              <span>{tab.label}</span>
            </span>
            <span className="marketplace-tab-rule" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
export function MarketplaceSearchForm({
  onSearch,
  onComplete,
  modalDates = false,
}: {
  onSearch?: (payload: HomeSearchEvent) => void;
  onComplete?: () => void;
  modalDates?: boolean;
}) {
  const {
    activeTab,
    venueCity,
    setVenueCity,
    venueDate,
    setVenueDate,
    venueEndDate,
    setVenueEndDate,
    guests,
    setGuests,
    equipCity,
    setEquipCity,
    equipDate,
    setEquipDate,
    equipEndDate,
    setEquipEndDate,
    equipCategory,
    setEquipCategory,
    qty,
    setQty,
  } = useMarketplaceSearch();
  const router = useRouter();
  const params = useSearchParams();
  const path = usePathname();
  const isEquipmentMode = activeTab === "equipment";
  const safeGuests = Number(guests) > 0 ? Number(guests) : undefined;
  const safeQty = Number(qty) > 0 ? Number(qty) : 1;
  function navigate(context: string) {
    const next = new URLSearchParams(path === "/map" ? params.toString() : "");
    const nextMode = isEquipmentMode ? "equipment" : "venues";
    if (isEquipmentMode || (next.get("mode") || "venues") !== nextMode) {
      next.delete("category");
    }
    for (const key of ["mode", "flow", "city", "date", "endDate", "guests", "qty"]) {
      next.delete(key);
    }
    new URLSearchParams(context).forEach((value, key) => next.set(key, value));
    next.set("mode", nextMode);
    onComplete?.();
    if (path === "/map") {
      router.replace("/map?" + next, { scroll: false });
    } else {
      router.push("/map?" + next);
    }
  }
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isEquipmentMode) {
      const payload: HomeSearchEvent = {
        mode: "equipment",
        city: equipCity,
        date: equipDate,
        endDate: equipEndDate || undefined,
        category: equipCategory,
        qty: safeQty,
      };
      onSearch?.(payload);
      const query = buildContextQuery({
        city: equipCity || null,
        date: equipDate || null,
        endDate: equipEndDate || undefined,
        category: equipCategory || null,
        qty: safeQty,
      });
      navigate(query + (query ? "&" : "?") + "mode=equipment");
      return;
    }

    const payload: HomeSearchEvent = {
      mode: activeTab,
      city: venueCity,
      date: venueDate,
      endDate: venueEndDate || undefined,
      guests: safeGuests,
    };
    onSearch?.(payload);
    const query = buildContextQuery({
      city: venueCity || null,
      date: venueDate || null,
      endDate: venueEndDate || undefined,
      guests: safeGuests ?? null,
      flow: activeTab === "both" ? "both" : null,
    });
    navigate(query);
  };

  return (
    <form className="search-bar-pill" onSubmit={handleSubmit} aria-label="Search marketplace">
      {isEquipmentMode ? (
        <>
          <div className="search-segment">
            <MapPin size={20} className="search-segment-icon" aria-hidden="true" />
            <span className="search-segment-text">
              <span className="search-segment-label">Delivery city</span>
              <CustomSelect
                ariaLabel="Delivery city"
                variant="segment"
                value={equipCity}
                onChange={(val) => setEquipCity(isMetroCebuCity(val) ? val : "")}
                options={[
                  { value: "", label: "All Metro Cebu" },
                  ...METRO_CEBU_CITIES.map((city) => ({ value: city, label: city })),
                ]}
              />
            </span>
          </div>

          <span className="search-divider" aria-hidden="true" />

          <div className="search-segment">
            <CalendarDays size={20} className="search-segment-icon" aria-hidden="true" />
            <span className="search-segment-text">
              <span className="search-segment-label">Event date</span>
              <EventDateSegment
                modal={modalDates}
                date={equipDate}
                endDate={equipEndDate}
                onDateChange={setEquipDate}
                onEndDateChange={setEquipEndDate}
              />
            </span>
          </div>

          <span className="search-divider" aria-hidden="true" />

          <div className="search-segment">
            <Layers size={20} className="search-segment-icon" aria-hidden="true" />
            <span className="search-segment-text">
              <span className="search-segment-label">Category</span>
              <CustomSelect
                ariaLabel="Equipment category"
                variant="segment"
                value={equipCategory}
                onChange={(val) => setEquipCategory(isEquipmentCategory(val) ? val : "")}
                options={[
                  { value: "", label: "All equipment" },
                  ...EQUIPMENT_CATEGORIES.map((cat) => ({
                    value: cat.id,
                    label: cat.label,
                  })),
                ]}
              />
            </span>
          </div>

          <span className="search-divider" aria-hidden="true" />

          <div className="search-segment search-segment-compact">
            <span className="search-segment-text">
              <span className="search-segment-label">Quantity</span>
              <CountPicker
                ariaLabel="Quantity needed"
                value={qty}
                onChange={setQty}
                placeholder="Add quantity"
                heading="Quantity needed"
                hint="Minimum units available"
                unitSingular="item"
                unitPlural="items"
                step={1}
                min={1}
                allowClear={false}
              />
            </span>
          </div>

          <button type="submit" className="search-submit-pill">
            <Search size={18} aria-hidden="true" />
            <span>Search equipment</span>
          </button>
        </>
      ) : (
        <>
          <div className="search-segment">
            <MapPin size={20} className="search-segment-icon" aria-hidden="true" />
            <span className="search-segment-text">
              <span className="search-segment-label">Where</span>
              <CustomSelect
                ariaLabel="Venue city"
                variant="segment"
                value={venueCity}
                onChange={(val) => setVenueCity(isMetroCebuCity(val) ? val : "")}
                options={[
                  { value: "", label: "Choose a city" },
                  ...METRO_CEBU_CITIES.map((city) => ({ value: city, label: city })),
                ]}
              />
            </span>
          </div>

          <span className="search-divider" aria-hidden="true" />

          <div className="search-segment">
            <CalendarDays size={20} className="search-segment-icon" aria-hidden="true" />
            <span className="search-segment-text">
              <span className="search-segment-label">When</span>
              <EventDateSegment
                modal={modalDates}
                date={venueDate}
                endDate={venueEndDate}
                onDateChange={setVenueDate}
                onEndDateChange={setVenueEndDate}
              />
            </span>
          </div>

          <span className="search-divider" aria-hidden="true" />

          <div className="search-segment">
            <Users size={20} className="search-segment-icon" aria-hidden="true" />
            <span className="search-segment-text">
              <span className="search-segment-label">Guests</span>
              <CountPicker
                ariaLabel="Minimum guests"
                value={guests}
                onChange={setGuests}
                placeholder="Add guests"
                heading="Estimated guests"
                hint="Venues with enough capacity"
                unitSingular="guest"
                unitPlural="guests"
                step={1}
                min={1}
                plusSuffix
              />
            </span>
          </div>

          <button type="submit" className="search-submit-pill">
            <Search size={18} aria-hidden="true" />
            <span>{activeTab === "both" ? "Start with a venue" : "Search venues"}</span>
          </button>
        </>
      )}
    </form>
  );
}
