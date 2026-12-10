"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" className="page-shell container">
      <section className="error-shell" role="alert" aria-labelledby="route-error-title">
        <span className="empty-icon" aria-hidden="true">
          <AlertTriangle size={26} />
        </span>
        <p className="eyebrow">SOMETHING WENT WRONG</p>
        <h1 id="route-error-title">We hit an unexpected snag</h1>
        <p className="state-body">
          {error.message ||
            "This page ran into a temporary issue. Try reloading or jump back to search."}
        </p>
        <div className="state-actions">
          <button type="button" className="primary-button-pill" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>Try again</span>
          </button>
          <Link href="/" className="secondary-button-pill">
            Back to home
          </Link>
          <Link href="/venues" className="secondary-button-pill">
            Browse venues
          </Link>
          <Link href="/equipment" className="secondary-button-pill">
            Browse equipment
          </Link>
        </div>
      </section>
    </main>
  );
}
