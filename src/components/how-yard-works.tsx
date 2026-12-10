import Link from "next/link";

const ENTRY_PATHS = [
  {
    title: "Need a venue?",
    description: "Search by date, city and guest count. Choose a space and request a quote.",
    action: "Find a venue",
    href: "/venues",
  },
  {
    title: "Already have a space?",
    description:
      "Browse chairs, tents, sound and lighting. Choose your date, delivery city and quantity.",
    action: "Rent equipment",
    href: "/equipment",
  },
  {
    title: "Need both?",
    description:
      "Book a venue first. Your date and city carry into equipment search and stay editable.",
    action: "Plan both",
    href: "/venues?flow=both",
  },
] as const;

const CONTEXT_NOTES = [
  {
    title: "Request. Review. Confirm.",
    body: "The business sends a final quote and its own terms. You accept it, then Yard rechecks availability and reserves the date and quantity. Pending requests do not hold stock.",
  },
  {
    title: "Coordinate directly.",
    body: "Arrange payment, delivery and fulfilment with the business. Yard collects no rental payment; confirmation is not a payment receipt.",
  },
  {
    title: "Book only what you need.",
    body: "Venues and equipment are searched and booked separately. There are no forced packages.",
  },
  {
    title: "Local availability, priced in pesos.",
    body: "Browse rentals across Cebu City, Mandaue, Lapu-Lapu and Talisay. Select your event date to check venue availability or equipment stock.",
  },
] as const;

export function HowYardWorks() {
  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>How it works</span>
      </nav>

      <header className="page-heading">
        <h1>One event. Start anywhere.</h1>
        <p>Find a space, rent equipment, or plan both, with separate bookings.</p>
      </header>

      <section className="how-entry-grid" aria-label="Entry paths">
        {ENTRY_PATHS.map((entry) => (
          <article key={entry.title} className="how-entry-card">
            <div className="how-entry-copy">
              <h2>{entry.title}</h2>
              <p>{entry.description}</p>
            </div>
            <Link href={entry.href} className="primary-button-pill">
              {entry.action}
            </Link>
          </article>
        ))}
      </section>

      <section className="how-notes-stack" aria-label="How Yard works details">
        {CONTEXT_NOTES.map((note) => (
          <article key={note.title} className="how-note-card">
            <h2>{note.title}</h2>
            <p>{note.body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
