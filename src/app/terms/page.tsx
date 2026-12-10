import Link from "next/link";
const sections = [
  [
    "What Yard provides",
    "Yard helps organizers discover venues and rental businesses, send requests and review quotes. Each listing has a separate request, quote and booking. Yard is not the venue operator, rental supplier, payment processor or delivery provider.",
  ],
  [
    "Requests and confirmation",
    "Sending a request does not reserve availability. A business sends its quote and terms. An organizer\u2019s acceptance confirms a reservation only after Yard rechecks the date and quantity. A quote can expire or become unavailable before acceptance.",
  ],
  [
    "Payment and fulfilment",
    "Rental payment, deposits, delivery, setup, collection and any refunds are arranged directly between the organizer and business. A Yard confirmation is not a payment receipt. Review all business-provided terms before accepting a quote.",
  ],
  [
    "Changes and cancellation",
    "A proposed change does not replace an existing confirmed booking. Accepting a revised quote replaces the reservation only if the new availability check succeeds. Cancellation releases the reserved date or quantity. Refunds follow the agreement made directly with the business.",
  ],
  [
    "Business responsibilities",
    "Publish accurate prices, contacts and availability; use photographs you are authorized to use. Record direct bookings and keep blocked stock current. Policies and care notes are optional, but any terms supplied must be clear before the organizer accepts.",
  ],
  [
    "Yard fees",
    "No customer service fee is added to the displayed rental estimate. Business commission and settlement rules require a separate agreed configuration before fees are charged. Stock photographs in the initial catalog are placeholders, not photographs of the named sample businesses.",
  ],
];
export default function Page() {
  return (
    <main id="main-content" className="container yard-page legal-page">
      <div className="yard-heading">
        <h1>Terms of Use</h1>
        <p>How Yard handles discovery, requests and direct business arrangements.</p>
      </div>
      {sections.map(([title, copy]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{copy}</p>
        </section>
      ))}
      <Link className="secondary-button" href="/account">
        Account settings
      </Link>
    </main>
  );
}
