"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CircleHelp,
  CircleUserRound,
  ClipboardList,
  Heart,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isAdminEmail } from "@/lib/admin-auth";
import { SearchNavigation } from "./search-navigation";
import { useYard } from "./yard-provider";

function isNode(target: EventTarget | null): target is Node {
  return target !== null && typeof target === "object" && "nodeType" in target;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

interface AccountMenuProps {
  host: boolean;
  signInHref: string;
  signUpHref: string;
  isActive: (href: string) => boolean;
}

function AccountMenu({ host, signInHref, signUpHref, isActive }: AccountMenuProps) {
  const { data, act } = useYard();
  const path = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const open = openPath === path;
  const user = data?.user;
  const unread = data?.notifications.length ?? 0;
  const initials = user ? getInitials(user.name) : "";

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        isNode(event.target) &&
        !containerRef.current.contains(event.target)
      ) {
        setOpenPath(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpenPath(null);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function openAndFocusFirst() {
    setOpenPath(path);
    requestAnimationFrame(() => {
      containerRef.current?.querySelector<HTMLAnchorElement>("#yard-account-menu a")?.focus();
    });
  }

  function toggleMenu() {
    if (open) {
      setOpenPath(null);
    } else {
      openAndFocusFirst();
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await act({ action: "signout" });
      setOpenPath(null);
      router.push("/");
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const triggerLabel = user
    ? `Account menu for ${user.name}${unread ? `, ${unread} unread` : ""}`
    : "Open navigation menu";

  return (
    <div className="yard-account-control" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="yard-account-pill"
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="yard-account-menu"
        onClick={toggleMenu}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            openAndFocusFirst();
          }
        }}
      >
        <Menu size={16} strokeWidth={2} aria-hidden="true" />
        <span className="yard-account-avatar" data-signed-in={Boolean(user)}>
          {user ? (
            <span className="yard-profile-initials">{initials}</span>
          ) : (
            <CircleUserRound size={20} strokeWidth={1.75} aria-hidden="true" />
          )}
          {unread > 0 ? <span className="yard-profile-unread" aria-hidden="true" /> : null}
        </span>
      </button>

      {open ? (
        <nav
          className="yard-account-menu"
          id="yard-account-menu"
          aria-label="Account and help"
        >
          {user ? (
            <div className="yard-menu-group">
              <p className="yard-menu-name">{user.name}</p>
              <Link
                href="/account"
                aria-current={isActive("/account") ? "page" : undefined}
                onClick={() => setOpenPath(null)}
              >
                <CircleUserRound size={18} aria-hidden="true" />
                <span>Account and updates</span>
                {unread > 0 ? <span className="yard-nav-badge">{unread}</span> : null}
              </Link>
              <Link
                href="/requests"
                aria-current={isActive("/requests") ? "page" : undefined}
                onClick={() => setOpenPath(null)}
              >
                <ClipboardList size={18} aria-hidden="true" />
                <span>My requests</span>
              </Link>
              <Link
                href="/saved"
                aria-current={isActive("/saved") ? "page" : undefined}
                onClick={() => setOpenPath(null)}
              >
                <Heart size={18} aria-hidden="true" />
                <span>Saved</span>
              </Link>
            </div>
          ) : (
            <div className="yard-menu-group">
              <Link
                className="yard-menu-emphasis"
                href={signInHref}
                aria-current={isActive("/sign-in") ? "page" : undefined}
                onClick={() => setOpenPath(null)}
              >
                Sign in
              </Link>
              <Link href={signUpHref} onClick={() => setOpenPath(null)}>
                Create an account
              </Link>
            </div>
          )}

          <div className="yard-menu-group">
            <Link
              href="/how-it-works"
              aria-current={isActive("/how-it-works") ? "page" : undefined}
              onClick={() => setOpenPath(null)}
            >
              <CircleHelp size={18} aria-hidden="true" />
              <span>How Yard works</span>
            </Link>
            {isAdminEmail(user?.email) ? (
              <Link href="/admin" onClick={() => setOpenPath(null)}>
                <ShieldCheck size={18} aria-hidden="true" />
                <span>Admin console</span>
              </Link>
            ) : null}
            {host ? (
              <>
                <Link
                  href="/host/profile"
                  aria-current={isActive("/host/profile") ? "page" : undefined}
                  onClick={() => setOpenPath(null)}
                >
                  <Store size={18} aria-hidden="true" />
                  <span>Business profile</span>
                </Link>
                <Link
                  href="/host/records"
                  aria-current={isActive("/host/records") ? "page" : undefined}
                  onClick={() => setOpenPath(null)}
                >
                  <ClipboardList size={18} aria-hidden="true" />
                  <span>Booking records</span>
                </Link>
              </>
            ) : null}
          </div>

          <div className="yard-menu-group">
            <Link
              className="yard-menu-business"
              href={host ? "/account" : "/host"}
              onClick={() => setOpenPath(null)}
            >
              <Store size={18} aria-hidden="true" />
              <span>
                <strong>{host ? "Organizer workspace" : "For businesses"}</strong>
                <small>
                  {host
                    ? "Browse and manage your event requests"
                    : "List your venues and rental equipment"}
                </small>
              </span>
            </Link>
          </div>

          {user ? (
            <div className="yard-menu-group">
              <button type="button" disabled={busy} onClick={() => void signOut()}>
                <LogOut size={18} aria-hidden="true" />
                <span>{busy ? "Signing out…" : "Sign out"}</span>
              </button>
              {error ? (
                <p className="form-error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

export function SiteHeader() {
  const { data } = useYard();
  const path = usePathname();
  const params = useSearchParams();
  if (path.startsWith("/admin")) {
    return null;
  }
  const host = path.startsWith("/host");
  const user = data?.user;
  const unread = data?.notifications.length ?? 0;
  const ownsBusiness = Boolean(
    user && data?.businesses.some((business) => business.ownerId === user.id),
  );
  const businessHref = ownsBusiness ? "/host/dashboard" : "/host";

  const current = path + (params.size ? `?${params.toString()}` : "");
  const nextTarget = encodeURIComponent(path.startsWith("/sign-") ? "/account" : current);
  const signInHref = `/sign-in?next=${nextTarget}`;
  const signUpHref = `/sign-up?next=${nextTarget}`;

  const isExplore =
    path === "/" ||
    ["/map", "/venues", "/equipment", "/businesses"].some(
      (route) => path === route || path.startsWith(`${route}/`),
    );

  const isActive = (href: string) => {
    if (href === "/map") {
      return isExplore;
    }
    if (href === "/how-it-works" && path === "/faq") {
      return true;
    }
    if (href === "/host/dashboard" && path.startsWith("/host/requests")) {
      return true;
    }
    return path === href || path.startsWith(`${href}/`);
  };

  const hostLinks = [
    { href: "/host/dashboard", label: "Requests" },
    { href: "/host/listings", label: "Listings" },
    { href: "/host/availability", label: "Availability" },
  ];

  const mobileLinks =
    host && user
      ? [
          {
            href: "/host/dashboard",
            activeHref: "/host/dashboard",
            label: "Requests",
            icon: ClipboardList,
          },
          {
            href: "/host/listings",
            activeHref: "/host/listings",
            label: "Listings",
            icon: Building2,
          },
          {
            href: "/host/availability",
            activeHref: "/host/availability",
            label: "Calendar",
            icon: CalendarDays,
          },
          { href: "/account", activeHref: "/account", label: "Account", icon: CircleUserRound },
        ]
      : [
          { href: "/map", activeHref: "/map", label: "Explore", icon: Search },
          {
            href: user ? "/saved" : "/sign-in?next=%2Fsaved",
            activeHref: "/saved",
            label: "Saved",
            icon: Heart,
          },
          ...(user
            ? [
                {
                  href: "/requests",
                  activeHref: "/requests",
                  label: "Requests",
                  icon: ClipboardList,
                },
              ]
            : []),
          {
            href: user ? "/account" : signInHref,
            activeHref: user ? "/account" : "/sign-in",
            label: user ? "Account" : "Sign in",
            icon: CircleUserRound,
          },
        ];

  const showSearchNav = !host;

  return (
    <>
      <header
        className="site-header yard-site-header"
        data-home={path === "/"}
        data-compact={!host && path !== "/"}
      >
        <div className="container header-inner">
          <div className="brand-group">
            <Link href="/" className="brand" aria-label="Yard home">
              yard
            </Link>
            <span className="location-pill">{host ? "Business" : "Metro Cebu"}</span>
          </div>

          {showSearchNav ? (
            <SearchNavigation />
          ) : (
            <nav className="yard-primary-nav" aria-label="Main navigation">
              {hostLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="yard-primary-link"
                  aria-current={isActive(href) ? "page" : undefined}
                >
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          )}

          <div className="yard-header-tools">
            <div className="yard-workspace-switch" role="group" aria-label="Workspace mode">
              <Link
                href="/"
                className="yard-workspace-option"
                data-active={!host}
                aria-current={!host ? "true" : undefined}
              >
                Organizer
              </Link>
              <Link
                href={businessHref}
                className="yard-workspace-option"
                data-active={host}
                aria-current={host ? "true" : undefined}
              >
                <Store size={14} aria-hidden="true" />
                <span>Business</span>
              </Link>
            </div>
            <AccountMenu
              host={host}
              signInHref={signInHref}
              signUpHref={signUpHref}
              isActive={isActive}
            />
          </div>
        </div>
      </header>

      <nav
        className="yard-mobile-nav"
        aria-label={host && user ? "Business navigation" : "Mobile navigation"}
      >
        {mobileLinks.map(({ href, activeHref, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            aria-current={isActive(activeHref) ? "page" : undefined}
          >
            <Icon size={22} strokeWidth={1.65} aria-hidden="true" />
            <span>{label}</span>
            {label === "Account" && unread > 0 ? (
              <span className="yard-mobile-unread" aria-label={`${unread} unread updates`} />
            ) : null}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function SiteFooter() {
  const path = usePathname();
  if (path === "/map" || path.startsWith("/admin")) {
    return null;
  }
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand-block">
          <Link href="/" className="brand">
            yard
          </Link>
          <p>Local venues and rentals, directly from local businesses.</p>
        </div>
        <nav aria-label="Footer navigation">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/faq">Help</Link>
          <Link href="/host">For businesses</Link>
        </nav>
      </div>
    </footer>
  );
}
