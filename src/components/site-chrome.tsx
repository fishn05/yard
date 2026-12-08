"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Menu, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  CART_STORAGE_KEY,
  clearCart,
  generateDemoReference,
  loadOrganizerProfile,
  removeFromCart,
  saveDemoBooking,
  STORAGE_SYNC_EVENT,
  updateCartQty,
} from "@/lib/booking-draft";
import {
  calculateCommissionCentavos,
  formatPesos,
  isMetroCebuCity,
  METRO_CEBU_CITIES,
} from "@/lib/format";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import { CustomSelect } from "@/components/ui/custom-select";
import type { BookingSummary, CartItem, MetroCebuCity } from "@/lib/types";

const subscribeStorage = (onStoreChange: () => void): (() => void) => {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(STORAGE_SYNC_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(STORAGE_SYNC_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
};

const getCartSnapshot = (): string => {
  if (typeof window === "undefined") {
    return "[]";
  }
  try {
    return window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
};

const getServerCartSnapshot = (): string => "[]";

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") {
    return false;
  }
  return (
    "listingId" in value &&
    typeof value.listingId === "string" &&
    "listingSlug" in value &&
    typeof value.listingSlug === "string" &&
    "listingName" in value &&
    typeof value.listingName === "string" &&
    "imageUrl" in value &&
    typeof value.imageUrl === "string" &&
    "quantity" in value &&
    typeof value.quantity === "number" &&
    "unitLabel" in value &&
    typeof value.unitLabel === "string" &&
    "pricePerUnitCentavos" in value &&
    typeof value.pricePerUnitCentavos === "number"
  );
}

function buildContextSuffix(searchParams: Readonly<URLSearchParams>): string {
  const context = new URLSearchParams();
  for (const key of ["date", "city"]) {
    const value = searchParams.get(key);
    if (value) {
      context.set(key, value);
    }
  }
  if (searchParams.get("flow") === "both") {
    context.set("flow", "both");
  }
  return context.size ? `?${context.toString()}` : "";
}

function isDomNode(value: EventTarget | null): value is Node {
  return value !== null && typeof value === "object" && "nodeType" in value;
}

function EquipmentCartDrawer({
  open,
  onClose,
  cartItems,
}: {
  open: boolean;
  onClose: () => void;
  cartItems: ReadonlyArray<CartItem>;
}) {
  const router = useRouter();
  const profile = useMemo(() => (open ? loadOrganizerProfile() : null), [open]);
  const [eventDate, setEventDate] = useState("2026-12-18");
  const [deliveryCity, setDeliveryCity] = useState<MetroCebuCity>("Cebu City");
  const [organizerName, setOrganizerName] = useState(profile?.organizerName ?? "Alex Reyes");
  const [organizerEmail, setOrganizerEmail] = useState(
    profile?.organizerEmail ?? "alex@cebu-events.ph",
  );
  const [organizerPhone, setOrganizerPhone] = useState(
    profile?.organizerPhone ?? "+63 917 555 0142",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const subtotalCentavos = cartItems.reduce(
    (sum, item) => sum + item.pricePerUnitCentavos * item.quantity,
    0,
  );
  const commissionCentavos = calculateCommissionCentavos(subtotalCentavos);
  const totalCentavos = subtotalCentavos + commissionCentavos;
  const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleCheckout = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cartItems.length === 0) {
      return;
    }
    if (!eventDate || !organizerName.trim() || !organizerEmail.trim() || !organizerPhone.trim()) {
      setErrorMessage("Please provide an event date and organizer contact details.");
      return;
    }
    setErrorMessage(null);

    const primary = cartItems[0];
    const reference = generateDemoReference("equipment");
    const summary: BookingSummary = {
      reference,
      listingType: "equipment",
      listingId: primary.listingId,
      listingSlug: primary.listingSlug,
      listingName:
        cartItems.length === 1
          ? primary.listingName
          : `${primary.listingName} + ${cartItems.length - 1} more`,
      imageUrl: primary.imageUrl,
      city: deliveryCity,
      eventDate,
      daysCount: 1,
      quantity: totalUnits,
      unitLabel: cartItems.length === 1 ? primary.unitLabel : "item",
      guestCount: null,
      deliveryCity,
      organizerName: organizerName.trim(),
      organizerEmail: organizerEmail.trim(),
      organizerPhone: organizerPhone.trim(),
      organizerCompany: profile?.organizerCompany ?? null,
      notes: `Bundled setup cart (${cartItems.length} equipment types)`,
      status: "confirmed",
      subtotalCentavos,
      commissionCentavos,
      totalCentavos,
      cartItems: [...cartItems],
      createdAt: new Date().toISOString(),
    };

    saveDemoBooking(summary);
    clearCart();
    onClose();
    router.push(`/booking/confirmation?ref=${encodeURIComponent(reference)}&draft=${encodeURIComponent(reference)}`);
  };

  return (
    <div
      className="modal-scrim"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
        <div className="modal-header">
          <div>
            <h2 id="cart-drawer-title">Setup cart</h2>
            <p className="results-muted">
              {cartItems.length === 0
                ? "Bundle multiple rental items into one request."
                : `${totalUnits} total units across ${cartItems.length} ${cartItems.length === 1 ? "item" : "items"}`}
            </p>
          </div>
          <button
            type="button"
            className="ghost-pill-button"
            aria-label="Close setup cart"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="state-panel">
            <p className="state-title">Your setup cart is empty</p>
            <p className="state-body">
              Add chairs, tents, sound, or lighting from any equipment page to book them together.
            </p>
            <Link href="/equipment" className="primary-button-pill" onClick={onClose}>
              Browse equipment
            </Link>
          </div>
        ) : (
          <form className="cart-drawer-body" onSubmit={handleCheckout}>
            <div className="cart-items-list">
              {cartItems.map((item) => (
                <div key={item.listingId} className="cart-item-row">
                  <img src={item.imageUrl} alt={item.listingName} className="cart-item-thumb" />
                  <div className="cart-item-info">
                    <Link
                      href={`/equipment/${item.listingSlug}`}
                      className="cart-item-title"
                      onClick={onClose}
                    >
                      {item.listingName}
                    </Link>
                    <p className="results-muted">
                      {formatPesos(item.pricePerUnitCentavos)} / {item.unitLabel} / day
                    </p>
                  </div>
                  <div className="cart-item-controls">
                    <div className="stepper-control">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.listingName} quantity`}
                        onClick={() => updateCartQty(item.listingId, item.quantity - 1)}
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <span className="cart-item-qty" aria-label="Quantity">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.listingName} quantity`}
                        onClick={() => updateCartQty(item.listingId, item.quantity + 1)}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="ghost-pill-button"
                      aria-label={`Remove ${item.listingName}`}
                      onClick={() => removeFromCart(item.listingId)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <span>Event date</span>
                <CustomDatePicker
                  ariaLabel="Event date"
                  variant="field"
                  value={eventDate}
                  onChange={setEventDate}
                  placeholder="Select event date"
                />
              </div>
              <div className="form-field">
                <span>Delivery city</span>
                <CustomSelect
                  ariaLabel="Delivery city"
                  variant="field"
                  value={deliveryCity}
                  onChange={(val) => {
                    if (isMetroCebuCity(val)) {
                      setDeliveryCity(val);
                    }
                  }}
                  options={METRO_CEBU_CITIES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <label className="form-field">
                <span>Organizer name</span>
                <input
                  type="text"
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  required
                />
              </label>
              <label className="form-field">
                <span>Email</span>
                <input
                  type="email"
                  value={organizerEmail}
                  onChange={(e) => setOrganizerEmail(e.target.value)}
                  required
                />
              </label>
              <label className="form-field">
                <span>Phone</span>
                <input
                  type="tel"
                  value={organizerPhone}
                  onChange={(e) => setOrganizerPhone(e.target.value)}
                  required
                />
              </label>
            </div>

            <dl className="booking-summary-list">
              <div>
                <dt>Equipment subtotal</dt>
                <dd>{formatPesos(subtotalCentavos)}</dd>
              </div>
              <div>
                <dt>Yard service fee (10%)</dt>
                <dd>{formatPesos(commissionCentavos)}</dd>
              </div>
              <div>
                <dt>Estimated total</dt>
                <dd>{formatPesos(totalCentavos)}</dd>
              </div>
            </dl>

            {errorMessage ? (
              <p className="field-error" role="alert">
                {errorMessage}
              </p>
            ) : null}

            <div className="modal-actions">
              <button
                type="button"
                className="ghost-pill-button"
                onClick={() => clearCart()}
              >
                Clear cart
              </button>
              <button type="submit" className="primary-button-pill">
                Checkout bundle
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}

function HeaderNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const open = openForPath === pathname;
  const menuButton = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const suffix = buildContextSuffix(searchParams);

  const rawCart = useSyncExternalStore(subscribeStorage, getCartSnapshot, getServerCartSnapshot);
  const cartItems = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(rawCart);
      return Array.isArray(parsed) ? parsed.filter(isCartItem) : [];
    } catch {
      return [];
    }
  }, [rawCart]);
  const cartCount = cartItems.length;

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusableElements = (): Array<HTMLElement> => {
      const elements: Array<HTMLElement> = [];
      if (menuButton.current) {
        elements.push(menuButton.current);
      }
      if (navRef.current) {
        const navFocusables = navRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        for (const el of navFocusables) {
          elements.push(el);
        }
      }
      return elements;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenForPath(null);
        menuButton.current?.focus();
        return;
      }
      if (event.key === "Tab") {
        const focusables = getFocusableElements();
        const first = focusables.at(0);
        const last = focusables.at(-1);
        if (!first || !last) {
          return;
        }
        const active = document.activeElement;
        const isInside = focusables.some((el) => el === active);

        if (event.shiftKey) {
          if (!isInside || active === first) {
            event.preventDefault();
            last.focus();
          }
        } else if (!isInside || active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!isDomNode(target)) {
        return;
      }
      if (navRef.current?.contains(target) || menuButton.current?.contains(target)) {
        return;
      }
      setOpenForPath(null);
    };

    const mediaQuery = window.matchMedia("(min-width: 745px)");
    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setOpenForPath(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    mediaQuery.addEventListener("change", handleMediaChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, [open]);

  const navLinks = [
    { href: "/venues", label: "Venues" },
    { href: "/equipment", label: "Equipment" },
    { href: "/faq", label: "FAQ" },
    { href: "/host/dashboard", label: "Hosting" },
  ];

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {open ? (
        <div className="nav-backdrop" aria-hidden="true" onClick={() => setOpenForPath(null)} />
      ) : null}

      <nav
        ref={navRef}
        id="main-navigation"
        className="header-nav"
        aria-label="Main navigation"
        data-open={open}
      >
        <div className="header-nav-links">
          {navLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={`${href}${suffix}`}
              aria-current={isCurrent(href) ? "page" : undefined}
              onClick={() => setOpenForPath(null)}
            >
              {label}
            </Link>
          ))}
        </div>
        <Link
          href={`/bookings${suffix}`}
          className="nav-pill nav-pill-mobile"
          aria-current={isCurrent("/bookings") ? "page" : undefined}
          onClick={() => setOpenForPath(null)}
        >
          My bookings
        </Link>
      </nav>

      <div className="header-actions">
        <button
          type="button"
          className="cart-trigger-btn"
          aria-label={`Open setup cart (${cartCount} items)`}
          onClick={() => setCartOpen(true)}
        >
          <ShoppingBag size={18} aria-hidden="true" />
          <span className="cart-trigger-label">Cart</span>
          {cartCount > 0 ? <span className="cart-badge">{cartCount}</span> : null}
        </button>

        <Link
          href={`/bookings${suffix}`}
          className="nav-pill nav-pill-desktop"
          aria-current={isCurrent("/bookings") ? "page" : undefined}
        >
          My bookings
        </Link>

        <button
          ref={menuButton}
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="main-navigation"
          aria-label={open ? "Close navigation" : "Open navigation"}
          onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>

      <EquipmentCartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cartItems={cartItems}
      />
    </>
  );
}

function FooterNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const suffix = buildContextSuffix(searchParams);

  const links = [
    { href: "/venues", label: "Venues" },
    { href: "/equipment", label: "Equipment" },
    { href: "/faq", label: "FAQ" },
    { href: "/host", label: "List your space" },
    { href: "/host/dashboard", label: "Host dashboard" },
    { href: "/bookings", label: "My bookings" },
  ];

  return (
    <nav aria-label="Footer navigation">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={`${href}${suffix}`}
          aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="brand-group">
          <Link href="/" className="brand" aria-label="Yard home">
            yard
          </Link>
          <span className="location-pill">Metro Cebu</span>
        </div>
        <Suspense fallback={null}>
          <HeaderNavigation />
        </Suspense>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>© Yard · Metro Cebu · Priced in ₱</p>
        <Suspense fallback={null}>
          <FooterNavigation />
        </Suspense>
      </div>
    </footer>
  );
}
