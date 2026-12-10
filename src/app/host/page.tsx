import Link from "next/link";
import { CalendarCheck2, FileText, Store } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Store,
    title: "Your storefront & catalog",
    body: "Publish venues or rental equipment with your own rates, capacities, and coverage areas.",
  },
  {
    icon: CalendarCheck2,
    title: "Live availability calendar",
    body: "Block dates anytime. Stock only reserves once an organizer accepts your quote.",
  },
  {
    icon: FileText,
    title: "Direct payment & fulfilment",
    body: "Send itemized quotes with your own terms, then handle payment, setup, and delivery directly.",
  },
] as const;

export default function Page() {
  return (
    <main id="main-content" className="container host-landing">
      <section className="host-hero" aria-labelledby="host-hero-title">
        <div className="host-hero-copy">
          <span className="host-eyebrow">For Metro Cebu businesses</span>
          <h1 id="host-hero-title">Bring your business to Yard.</h1>
          <p className="host-hero-lead">
            Connect your event venues or rental catalog with organizers across Metro Cebu. Keep
            availability up to date and send quotes on your own terms.
          </p>
          <div className="yard-actions">
            <Link className="primary-button" href="/host/profile">
              Set up your business
            </Link>
            <Link className="secondary-button" href="/host/dashboard">
              Open business workspace
            </Link>
          </div>
          <p className="host-hero-note">
            Already have a Yard account? Use the same sign-in — your organizer and business
            workspaces stay separate.
          </p>
        </div>

        <div className="host-hero-media">
          <img
            className="host-intro-photo"
            src="/images/stock/d81e3.png"
            alt="Real stock placeholder: tent prepared for an outdoor event"
          />
        </div>
      </section>

      <section className="host-highlights" aria-label="How hosting on Yard works">
        {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
          <article className="host-highlight-card" key={title}>
            <span className="host-highlight-icon" aria-hidden="true">
              <Icon size={20} strokeWidth={1.8} />
            </span>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
