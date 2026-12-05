"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";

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

function HeaderNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const suffix = buildContextSuffix(searchParams);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const navLinks = [
    { href: "/venues", label: "Venues" },
    { href: "/equipment", label: "Equipment" },
    { href: "/how-it-works", label: "How it works" },
  ];

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <button
        ref={menuButton}
        className="menu-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="main-navigation"
        aria-label={open ? "Close navigation" : "Open navigation"}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
      </button>

      <nav
        id="main-navigation"
        className="header-nav"
        aria-label="Main navigation"
        data-open={open}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <div className="header-nav-links">
          {navLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={`${href}${suffix}`}
              aria-current={isCurrent(href) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
        </div>
        <Link
          href={`/bookings${suffix}`}
          className="nav-pill"
          aria-current={isCurrent("/bookings") ? "page" : undefined}
          onClick={() => setOpen(false)}
        >
          My bookings
        </Link>
      </nav>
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
            yard<span className="brand-dot">.</span>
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
