"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ClipboardList,
  ExternalLink,
  Mail,
  Search,
  Store,
  Users,
} from "lucide-react";
import { useState } from "react";
import { AdminLoadingSkeleton, useAdmin } from "./admin-shell";
import { formatDateRange, formatPesos } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/yard-model";

export function AdminOverviewView() {
  const { snapshot, busyKey, runAction } = useAdmin();
  if (!snapshot) {
    return <AdminLoadingSkeleton />;
  }
  const { metrics } = snapshot;

  return (
    <div className="adm-stack">
      <div className="adm-page-head">
        <div>
          <h1>Overview</h1>
          <p>Live snapshot of Yard listings, requests, businesses, and users.</p>
        </div>
      </div>

      <section className="adm-kpi-grid" aria-label="Platform metrics">
        <Link href="/admin/listings" className="adm-card adm-kpi-card">
          <div className="adm-kpi-top">
            <span>Listings</span>
            <Building2 size={15} aria-hidden="true" />
          </div>
          <strong>{metrics.totalListings}</strong>
          <small>
            {metrics.liveListings} live · {metrics.pausedListings} paused · {metrics.draftListings}{" "}
            draft
          </small>
        </Link>

        <Link href="/admin/requests" className="adm-card adm-kpi-card">
          <div className="adm-kpi-top">
            <span>Requests</span>
            <ClipboardList size={15} aria-hidden="true" />
          </div>
          <strong>{metrics.totalRequests}</strong>
          <small>
            {metrics.statusCounts.confirmed ?? 0} confirmed · {metrics.statusCounts.pending ?? 0}{" "}
            pending
            {metrics.disputedRequests > 0 ? ` · ${metrics.disputedRequests} disputed` : ""}
          </small>
        </Link>

        <Link href="/admin/businesses" className="adm-card adm-kpi-card">
          <div className="adm-kpi-top">
            <span>Confirmed volume</span>
            <Store size={15} aria-hidden="true" />
          </div>
          <strong>{formatPesos(metrics.confirmedVolumeCentavos)}</strong>
          <small>{metrics.totalBusinesses} registered businesses</small>
        </Link>

        <Link href="/admin/users" className="adm-card adm-kpi-card">
          <div className="adm-kpi-top">
            <span>Users</span>
            <Users size={15} aria-hidden="true" />
          </div>
          <strong>{metrics.totalUsers}</strong>
          <small>
            {metrics.verifiedUsers} verified · {metrics.pendingEmails} queued emails
          </small>
        </Link>
      </section>

      <div className="adm-two-col">
        <section className="adm-card adm-card-flush">
          <div className="adm-card-head adm-card-head-padded">
            <div>
              <h2>Recent listings</h2>
              <p>Quickly pause or inspect active marketplace catalog items.</p>
            </div>
            <Link href="/admin/listings" className="adm-link">
              View all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Listing</th>
                  <th>Rate</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.listings.slice(0, 5).map((l) => {
                  const statusLabel = !l.published ? "Draft" : l.paused ? "Paused" : "Live";
                  const statusKey = !l.published
                    ? "withdrawn"
                    : l.paused
                      ? "cancelled"
                      : "confirmed";
                  return (
                    <tr key={l.id}>
                      <td>
                        <strong>{l.name}</strong>
                        <small>
                          {l.businessName} · {l.city}
                        </small>
                      </td>
                      <td className="adm-num">{formatPesos(l.rate)}</td>
                      <td>
                        <span className="status-pill" data-status={statusKey}>
                          {statusLabel}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="adm-mini-btn"
                          disabled={busyKey === `pause:${l.id}`}
                          onClick={() =>
                            void runAction(`pause:${l.id}`, {
                              action: "toggle_pause",
                              listingId: l.id,
                            })
                          }
                        >
                          {l.paused ? "Resume" : "Pause"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="adm-card adm-card-stretch">
          <div className="adm-card-head">
            <div>
              <h2>Recent requests</h2>
              <p>Latest organizer inquiries and booking activity.</p>
            </div>
            <Link href="/admin/requests" className="adm-link">
              View all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {snapshot.requests.length > 0 ? (
            <div className="adm-recent-list">
              {snapshot.requests.slice(0, 5).map((r) => (
                <div className="adm-recent-row" key={r.id}>
                  <div>
                    <strong>{r.listingName}</strong>
                    <small>
                      {r.organizerName} · {formatDateRange(r.date, r.endDate || undefined)}
                    </small>
                  </div>
                  <span className="status-pill" data-status={r.status}>
                    {STATUS_LABELS[r.status]}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="adm-empty-state">
              <span className="adm-empty-icon" aria-hidden="true">
                <ClipboardList size={18} />
              </span>
              <strong>No booking requests yet</strong>
              <p>Incoming organizer requests and quotes will appear here.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function AdminListingsView() {
  const { snapshot, busyKey, runAction } = useAdmin();
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "venue" | "equipment">("all");

  if (!snapshot) {
    return <AdminLoadingSkeleton />;
  }

  const q = search.trim().toLowerCase();
  const rows = snapshot.listings.filter(
    (l) =>
      (kindFilter === "all" || l.kind === kindFilter) &&
      (!q || `${l.name} ${l.businessName} ${l.city} ${l.category}`.toLowerCase().includes(q)),
  );

  return (
    <div className="adm-stack">
      <div className="adm-page-head">
        <div>
          <h1>Listings</h1>
          <p>Moderate published venues and equipment across Metro Cebu.</p>
        </div>
        <div className="adm-controls">
          <div className="adm-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search listings…"
              aria-label="Search listings"
            />
          </div>
          <select
            className="adm-select"
            aria-label="Filter listing type"
            value={kindFilter}
            onChange={(e) => {
              const val = e.target.value;
              if (val === "all" || val === "venue" || val === "equipment") {
                setKindFilter(val);
              }
            }}
          >
            <option value="all">All types</option>
            <option value="venue">Venues</option>
            <option value="equipment">Equipment</option>
          </select>
        </div>
      </div>

      <section className="adm-card adm-card-flush">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Listing</th>
                <th>Business</th>
                <th>Type</th>
                <th>Rate</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => {
                const statusLabel = !l.published ? "Draft" : l.paused ? "Paused" : "Live";
                const statusKey = !l.published
                  ? "withdrawn"
                  : l.paused
                    ? "cancelled"
                    : "confirmed";
                return (
                  <tr key={l.id}>
                    <td>
                      <strong>{l.name}</strong>
                      <small>
                        {l.city} · {l.category}
                        {l.blockedDays > 0 ? ` · ${l.blockedDays} blocked` : ""}
                      </small>
                    </td>
                    <td>
                      <Link className="adm-link" href={`/businesses/${l.businessId}`}>
                        {l.businessName}
                      </Link>
                    </td>
                    <td className="adm-cap">{l.kind}</td>
                    <td className="adm-num">
                      {formatPesos(l.rate)} / {l.kind === "venue" ? "day" : l.unit}
                    </td>
                    <td>
                      <span className="status-pill" data-status={statusKey}>
                        {statusLabel}
                      </span>
                    </td>
                    <td>
                      <div className="adm-row-actions">
                        <button
                          type="button"
                          className="adm-mini-btn"
                          disabled={busyKey === `pause:${l.id}`}
                          onClick={() =>
                            void runAction(`pause:${l.id}`, {
                              action: "toggle_pause",
                              listingId: l.id,
                            })
                          }
                        >
                          {l.paused ? "Resume" : "Pause"}
                        </button>
                        <button
                          type="button"
                          className="adm-mini-btn"
                          disabled={busyKey === `pub:${l.id}`}
                          onClick={() =>
                            void runAction(`pub:${l.id}`, {
                              action: "toggle_publish",
                              listingId: l.id,
                            })
                          }
                        >
                          {l.published ? "Unpublish" : "Publish"}
                        </button>
                        {l.published && !l.paused ? (
                          <Link
                            className="adm-icon-link"
                            href={`/${l.kind === "venue" ? "venues" : "equipment"}/${l.slug}`}
                            aria-label={`Open ${l.name}`}
                          >
                            <ExternalLink size={14} aria-hidden="true" />
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    No matching listings.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AdminRequestsView() {
  const { snapshot, busyKey, runAction } = useAdmin();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  if (!snapshot) {
    return <AdminLoadingSkeleton />;
  }

  const q = search.trim().toLowerCase();
  const rows = snapshot.requests.filter(
    (r) =>
      (statusFilter === "all" ||
        (statusFilter === "disputed" ? Boolean(r.disputed) : r.status === statusFilter)) &&
      (!q ||
        `${r.id} ${r.listingName} ${r.businessName} ${r.organizerName} ${r.organizerEmail} ${r.city}`
          .toLowerCase()
          .includes(q)),
  );

  return (
    <div className="adm-stack">
      <div className="adm-page-head">
        <div>
          <h1>Requests</h1>
          <p>Monitor booking requests, quotes, and flagged disputes.</p>
        </div>
        <div className="adm-controls">
          <div className="adm-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search requests…"
              aria-label="Search requests"
            />
          </div>
          <select
            className="adm-select"
            aria-label="Filter request status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="disputed">Disputed only</option>
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="adm-card adm-card-flush">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Listing &amp; business</th>
                <th>Organizer</th>
                <th>Dates</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong className="adm-mono">{r.id}</strong>
                    <small>{r.direct ? "Direct record" : "Marketplace"}</small>
                  </td>
                  <td>
                    <strong>{r.listingName}</strong>
                    <small>{r.businessName}</small>
                  </td>
                  <td>
                    <strong>{r.organizerName}</strong>
                    <small>{r.organizerEmail}</small>
                  </td>
                  <td>
                    <span>{formatDateRange(r.date, r.endDate || undefined)}</span>
                    <small>{r.city}</small>
                  </td>
                  <td className="adm-num">
                    {r.totalCentavos !== null ? formatPesos(r.totalCentavos) : "—"}
                  </td>
                  <td>
                    <div className="adm-status-stack">
                      <span className="status-pill" data-status={r.status}>
                        {STATUS_LABELS[r.status]}
                      </span>
                      {r.disputed ? (
                        <span className="adm-dispute-tag" title={r.disputed}>
                          <AlertTriangle size={12} aria-hidden="true" />
                          Disputed
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    {r.disputed ? (
                      <button
                        type="button"
                        className="adm-mini-btn"
                        disabled={busyKey === `dispute:${r.id}`}
                        onClick={() =>
                          void runAction(`dispute:${r.id}`, {
                            action: "resolve_dispute",
                            requestId: r.id,
                          })
                        }
                      >
                        Resolve dispute
                      </button>
                    ) : (
                      <span className="adm-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={7} className="adm-empty">
                    No matching requests.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AdminBusinessesView() {
  const { snapshot } = useAdmin();
  const [search, setSearch] = useState("");

  if (!snapshot) {
    return <AdminLoadingSkeleton />;
  }

  const q = search.trim().toLowerCase();
  const rows = snapshot.businesses.filter(
    (b) => !q || `${b.name} ${b.city} ${b.email}`.toLowerCase().includes(q),
  );

  return (
    <div className="adm-stack">
      <div className="adm-page-head">
        <div>
          <h1>Businesses</h1>
          <p>All registered venue and rental storefronts on Yard.</p>
        </div>
        <div className="adm-controls">
          <div className="adm-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search businesses…"
              aria-label="Search businesses"
            />
          </div>
        </div>
      </div>

      <section className="adm-card adm-card-flush">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>Location &amp; coverage</th>
                <th>Contact</th>
                <th>Listings</th>
                <th>Requests</th>
                <th>Storefront</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.name}</strong>
                  </td>
                  <td>
                    <span>{b.city}</span>
                    {b.coverage.length ? <small>{b.coverage.join(", ")}</small> : null}
                  </td>
                  <td>
                    <span>{b.email}</span>
                    {b.phone ? <small>{b.phone}</small> : null}
                  </td>
                  <td className="adm-num">{b.listingCount}</td>
                  <td className="adm-num">{b.requestCount}</td>
                  <td>
                    <Link className="adm-link" href={`/businesses/${b.id}`}>
                      Open storefront <ExternalLink size={13} aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    No matching businesses.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AdminUsersView() {
  const { snapshot, busyKey, runAction } = useAdmin();
  const [search, setSearch] = useState("");

  if (!snapshot) {
    return <AdminLoadingSkeleton />;
  }

  const q = search.trim().toLowerCase();
  const rows = snapshot.users.filter(
    (u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q),
  );

  return (
    <div className="adm-stack">
      <div className="adm-page-head">
        <div>
          <h1>Users</h1>
          <p>Accounts, email verification status, and activity counts.</p>
        </div>
        <div className="adm-controls">
          <div className="adm-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users…"
              aria-label="Search users"
            />
          </div>
        </div>
      </div>

      <section className="adm-card adm-card-flush">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Status</th>
                <th>Businesses</th>
                <th>Requests</th>
                <th>Saved</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <small>{u.email}</small>
                  </td>
                  <td>
                    <span
                      className="status-pill"
                      data-status={u.verified ? "confirmed" : "pending"}
                    >
                      {u.verified ? "Verified" : "Unverified"}
                    </span>
                  </td>
                  <td className="adm-num">{u.businessCount}</td>
                  <td className="adm-num">{u.requestCount}</td>
                  <td className="adm-num">{u.savedCount}</td>
                  <td>
                    {!u.verified ? (
                      <button
                        type="button"
                        className="adm-mini-btn"
                        disabled={busyKey === `verify:${u.id}`}
                        onClick={() =>
                          void runAction(`verify:${u.id}`, {
                            action: "verify_user",
                            userId: u.id,
                          })
                        }
                      >
                        Verify user
                      </button>
                    ) : (
                      <span className="adm-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="adm-empty">
                    No registered users yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AdminEmailsView() {
  const { snapshot, busyKey, runAction } = useAdmin();

  if (!snapshot) {
    return <AdminLoadingSkeleton />;
  }

  return (
    <div className="adm-stack">
      <div className="adm-page-head">
        <div>
          <h1>Email queue</h1>
          <p>Recent outbound verification, recovery, and booking notification jobs.</p>
        </div>
        <button
          type="button"
          className="adm-btn adm-btn-primary"
          disabled={busyKey === "flush_mail"}
          onClick={() => void runAction("flush_mail", { action: "flush_mail" })}
        >
          <Mail size={14} aria-hidden="true" />
          <span>{busyKey === "flush_mail" ? "Flushing…" : "Flush queue now"}</span>
        </button>
      </div>

      <section className="adm-card adm-card-flush">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Recipient</th>
                <th>Subject</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.emailJobs.map((job) => (
                <tr key={job.id}>
                  <td>{job.to}</td>
                  <td>{job.subject}</td>
                  <td>
                    <span className="status-pill" data-status={job.sent ? "confirmed" : "quoted"}>
                      {job.sent ? "Sent" : "Queued"}
                    </span>
                  </td>
                </tr>
              ))}
              {!snapshot.emailJobs.length ? (
                <tr>
                  <td colSpan={3} className="adm-empty">
                    Email queue is empty.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
