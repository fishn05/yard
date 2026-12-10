"use client";
import Link from "next/link";
import { ContentSkeleton } from "./loading-skeleton";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useYard } from "./yard-provider";
import { formatPesos } from "@/lib/format";
import type { Listing } from "@/lib/yard-model";
export function Page({
  title,
  description,
  children,
  business = false,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  business?: boolean;
}) {
  const path = usePathname();
  const isWorkspaceActive = (href: string) => {
    if (href === "/host/dashboard" && path.startsWith("/host/requests")) {
      return true;
    }
    return path === href || path.startsWith(`${href}/`);
  };
  return (
    <main id="main-content" className="container yard-page">
      {business ? (
        <nav className="workspace-nav" aria-label="Business workspace">
          {[
            { href: "/host/dashboard", label: "Requests" },
            { href: "/host/listings", label: "My listings" },
            { href: "/host/availability", label: "Availability" },
            { href: "/host/profile", label: "Business profile" },
            { href: "/host/records", label: "Booking records & fees" },
          ].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isWorkspaceActive(href) ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="yard-heading">
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {children}
    </main>
  );
}
export function Panel({
  title,
  children,
  tint = false,
}: {
  title?: string;
  children: ReactNode;
  tint?: boolean;
}) {
  return (
    <section className={tint ? "yard-panel yard-panel-tint" : "yard-panel"}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}
export function Notice({ children }: { children: ReactNode }) {
  return <div className="yard-notice">{children}</div>;
}
export function ErrorMessage({ message }: { message: string }) {
  return message ? (
    <p className="form-error" role="alert">
      {message}
    </p>
  ) : null;
}
export function Loading() {
  const { error, refresh } = useYard();
  if (!error) {
    return <ContentSkeleton />;
  }
  return (
    <div className="state-panel" role="status">
      {error}
      {error ? (
        <button type="button" className="secondary-button" onClick={() => void refresh()}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
export function AuthGate({
  children,
  business = false,
}: {
  children?: ReactNode;
  business?: boolean;
}) {
  const { data } = useYard();
  const router = useRouter();
  useEffect(() => {
    if (data && !data.user) {
      router.replace(
        "/sign-in?next=" + encodeURIComponent(window.location.pathname + window.location.search),
      );
    }
  }, [data, router]);
  if (!data || !data.user) {
    return (
      <main id="main-content" className="container yard-page">
        <Loading />
      </main>
    );
  }
  if (!data.user.verified) {
    return (
      <Page title="Verify your email">
        <p>Verify your email before sending requests or managing a business.</p>
        <Link className="primary-button" href="/verify-email">
          Verify email
        </Link>
      </Page>
    );
  }
  if (business && !data.businesses.some((b) => b.ownerId === data.user?.id)) {
    return (
      <Page title="Set up your business">
        <p>Add your public business details before managing listings and requests.</p>
        <Link className="primary-button" href="/host/profile">
          Set up business profile
        </Link>
      </Page>
    );
  }
  return children;
}
export function ListingCard({ listing, context = "" }: { listing: Listing; context?: string }) {
  return (
    <article className="yard-listing-card">
      <Link href={listingHref(listing) + context}>
        <img src={listing.imageUrl} alt={listing.name} loading="lazy" />
        <h3>{listing.name}</h3>
        <p>
          {listing.city} ·{" "}
          {listing.kind === "venue"
            ? "Up to " + listing.capacity + " guests"
            : "Min. " + listing.minimum + " " + listing.unit + "s"}
        </p>
        <strong>
          {formatPesos(listing.rate)}{" "}
          <span>/ {listing.kind === "venue" ? "day" : listing.unit + " / day"}</span>
        </strong>
      </Link>
    </article>
  );
}
export function listingHref(l: Listing) {
  return (l.kind === "venue" ? "/venues/" : "/equipment/") + l.slug;
}
export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="yard-summary-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
export function formatEventDate(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-PH", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
export function safeNext(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/account";
}
