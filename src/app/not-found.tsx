import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main id="main-content" className="page-shell container">
      <section className="error-shell" aria-labelledby="not-found-title">
        <span className="empty-icon" aria-hidden="true">
          <Compass size={26} />
        </span>
        <p className="eyebrow">404 · PAGE NOT FOUND</p>
        <h1 id="not-found-title">We could not find that page</h1>
        <p className="state-body">
          The listing or link you followed may have moved. Start fresh from Metro Cebu venues,
          rental equipment, or the home search.
        </p>
        <div className="state-actions">
          <Link href="/" className="primary-button-pill">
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
