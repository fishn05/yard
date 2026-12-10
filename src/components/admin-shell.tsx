"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Mail,
  RefreshCw,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { YardRequest } from "@/lib/yard-model";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  savedCount: number;
  businessCount: number;
  requestCount: number;
}

export interface AdminBusinessRow {
  id: string;
  name: string;
  city: string;
  email: string;
  phone: string;
  coverage: ReadonlyArray<string>;
  listingCount: number;
  requestCount: number;
}

export interface AdminListingRow {
  id: string;
  slug: string;
  name: string;
  kind: "venue" | "equipment";
  city: string;
  category: string;
  businessId: string;
  businessName: string;
  rate: number;
  stock: number;
  unit: string;
  published: boolean;
  paused: boolean;
  blockedDays: number;
}

export interface AdminRequestRow {
  id: string;
  listingId: string;
  listingName: string;
  listingSlug: string;
  listingKind: "venue" | "equipment";
  businessName: string;
  organizerName: string;
  organizerEmail: string;
  date: string;
  endDate: string;
  city: string;
  status: YardRequest["status"];
  direct: boolean;
  disputed: string;
  totalCentavos: number | null;
  created: string;
}

export interface AdminEmailRow {
  id: string;
  to: string;
  subject: string;
  sent: boolean;
  retryAt: number;
}

export interface AdminSnapshot {
  metrics: {
    totalUsers: number;
    verifiedUsers: number;
    totalBusinesses: number;
    totalListings: number;
    liveListings: number;
    pausedListings: number;
    draftListings: number;
    totalRequests: number;
    disputedRequests: number;
    confirmedVolumeCentavos: number;
    pendingEmails: number;
    statusCounts: Record<string, number>;
  };
  users: ReadonlyArray<AdminUserRow>;
  businesses: ReadonlyArray<AdminBusinessRow>;
  listings: ReadonlyArray<AdminListingRow>;
  requests: ReadonlyArray<AdminRequestRow>;
  emailJobs: ReadonlyArray<AdminEmailRow>;
}

interface AdminContextValue {
  snapshot: AdminSnapshot | null;
  busyKey: string;
  error: string;
  refresh: () => Promise<void>;
  runAction: (key: string, payload: Record<string, string>) => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

function isAdminSnapshot(value: unknown): value is AdminSnapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    "metrics" in value &&
    "users" in value &&
    "businesses" in value &&
    "listings" in value &&
    "requests" in value &&
    "emailJobs" in value
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdmin must be used within AdminShell.");
  }
  return ctx;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/listings", label: "Listings", icon: Building2, exact: false },
  { href: "/admin/requests", label: "Requests", icon: ClipboardList, exact: false },
  { href: "/admin/businesses", label: "Businesses", icon: Store, exact: false },
  { href: "/admin/users", label: "Users", icon: Users, exact: false },
  { href: "/admin/emails", label: "Email queue", icon: Mail, exact: false },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null);
  const [authStatus, setAuthStatus] = useState<"ok" | "unauthenticated" | "forbidden">("ok");
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");

  const fetchSnapshot = useCallback(
    async (): Promise<
      | { kind: "ok"; data: AdminSnapshot }
      | { kind: "unauthenticated" }
      | { kind: "forbidden" }
    > => {
      const res = await fetch("/api/admin", { cache: "no-store" });
      const body: unknown = await res.json();
      if (res.status === 401) {
        return { kind: "unauthenticated" };
      }
      if (res.status === 403) {
        return { kind: "forbidden" };
      }
      if (!res.ok || !isAdminSnapshot(body)) {
        const msg =
          typeof body === "object" &&
          body !== null &&
          "error" in body &&
          typeof body.error === "string"
            ? body.error
            : "Unable to load admin data.";
        throw new Error(msg);
      }
      return { kind: "ok", data: body };
    },
    [],
  );

  const refresh = useCallback(async () => {
    setBusyKey("refresh");
    setError("");
    try {
      const result = await fetchSnapshot();
      setAuthStatus(result.kind);
      if (result.kind === "ok") {
        setSnapshot(result.data);
      }
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to load admin data.");
    } finally {
      setBusyKey("");
    }
  }, [fetchSnapshot]);

  const runAction = useCallback(async (key: string, payload: Record<string, string>) => {
    setBusyKey(key);
    setError("");
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body: unknown = await res.json();
      if (res.status === 401) {
        setAuthStatus("unauthenticated");
        return;
      }
      if (res.status === 403) {
        setAuthStatus("forbidden");
        return;
      }
      if (!res.ok || !isAdminSnapshot(body)) {
        const msg =
          typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
            ? body.error
            : "Unable to complete action.";
        throw new Error(msg);
      }
      setSnapshot(body);
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to complete action.");
    } finally {
      setBusyKey("");
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSnapshot()
      .then((result) => {
        if (!active) {
          return;
        }
        setAuthStatus(result.kind);
        if (result.kind === "ok") {
          setSnapshot(result.data);
        }
      })
      .catch((error_: unknown) => {
        if (active) {
          setError(error_ instanceof Error ? error_.message : "Unable to load admin data.");
        }
      });
    return () => {
      active = false;
    };
  }, [fetchSnapshot]);

  if (authStatus !== "ok") {
    return (
      <main id="main-content" className="auth-page">
        <section className="auth-card" aria-labelledby="adm-gate-title">
          <header className="auth-card-header">
            <h1 id="adm-gate-title">
              {authStatus === "unauthenticated" ? "Admin sign-in required" : "Admin access only"}
            </h1>
            <p>
              {authStatus === "unauthenticated"
                ? "Sign in with an authorized Yard admin account to open the admin console."
                : "Your current account does not have admin permissions."}
            </p>
          </header>
          <div className="yard-actions">
            {authStatus === "unauthenticated" ? (
              <Link
                className="primary-button auth-submit"
                href={`/sign-in?next=${encodeURIComponent(path)}`}
              >
                Sign in to continue
              </Link>
            ) : (
              <Link className="primary-button auth-submit" href="/">
                Back to Yard
              </Link>
            )}
          </div>
        </section>
      </main>
    );
  }

  const counts: Record<string, number | undefined> = snapshot
    ? {
        "/admin/listings": snapshot.metrics.totalListings,
        "/admin/requests": snapshot.metrics.totalRequests,
        "/admin/businesses": snapshot.metrics.totalBusinesses,
        "/admin/users": snapshot.metrics.totalUsers,
        "/admin/emails": snapshot.metrics.pendingEmails,
      }
    : {};

  const currentNav =
    NAV_ITEMS.find((item) => (item.exact ? path === item.href : path.startsWith(item.href))) ??
    NAV_ITEMS[0];

  return (
    <AdminContext.Provider value={{ snapshot, busyKey, error, refresh, runAction }}>
      <div className="adm-shell">
        <aside className="adm-sidebar" aria-label="Admin navigation">
          <div className="adm-sidebar-brand">
            <Link href="/admin" className="adm-logo">
              <span className="adm-logo-mark" aria-hidden="true">
                <ShieldCheck size={16} />
              </span>
              <span>
                <strong>yard</strong>
                <small>Admin console</small>
              </span>
            </Link>
          </div>

          <nav className="adm-nav">
            <span className="adm-nav-section">Platform</span>
            {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? path === href : path.startsWith(href);
              const badge = counts[href];
              return (
                <Link
                  key={href}
                  href={href}
                  className="adm-nav-item"
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>{label}</span>
                  {badge !== undefined ? <span className="adm-nav-badge">{badge}</span> : null}
                </Link>
              );
            })}
          </nav>

          <div className="adm-sidebar-footer">
            <Link href="/" className="adm-back-site">
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to Yard</span>
            </Link>
          </div>
        </aside>

        <div className="adm-workspace">
          <header className="adm-topbar">
            <div className="adm-breadcrumb">
              <span>Admin</span>
              <span aria-hidden="true">/</span>
              <strong>{currentNav.label}</strong>
            </div>
            <div className="adm-topbar-actions">
              <button
                type="button"
                className="adm-btn"
                disabled={busyKey === "refresh"}
                onClick={() => void refresh()}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                disabled={busyKey === "flush_mail"}
                onClick={() => void runAction("flush_mail", { action: "flush_mail" })}
              >
                <Mail size={14} aria-hidden="true" />
                <span>{busyKey === "flush_mail" ? "Flushing…" : "Flush emails"}</span>
              </button>
            </div>
          </header>

          <main id="main-content" className="adm-main">
            {error ? (
              <div className="adm-alert" role="alert">
                {error}
              </div>
            ) : null}
            {children}
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}

export function AdminLoadingSkeleton() {
  return (
    <div className="adm-stack" aria-busy="true" role="status" aria-label="Loading admin view">
      <div className="adm-kpi-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div className="adm-card" key={i}>
            <div className="skeleton-line skeleton-line-short" />
            <div className="skeleton-line skeleton-heading" />
            <div className="skeleton-line skeleton-line-short" />
          </div>
        ))}
      </div>
      <div className="adm-card" aria-hidden="true">
        <div className="skeleton-stack">
          <div className="skeleton-line skeleton-line-title" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line-short" />
        </div>
      </div>
    </div>
  );
}
