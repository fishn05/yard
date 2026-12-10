import Link from "next/link";
const sections = [
  [
    "Information Yard uses",
    "Your account includes your name, email address and securely hashed password. Booking requests also include your event date, location, quantity or guest count, contact number and any notes you choose to share.",
  ],
  [
    "Who can see your information",
    "Your requests are accessible to your signed-in account and the owner of the business receiving them. Public storefront contacts are the details a business chooses to publish, separate from its private owner-account email.",
  ],
  [
    "How information is used",
    "Yard uses these details to manage requests, quotes, reservations, saved items and account recovery. Businesses use the request details to respond and arrange fulfilment directly. Do not include payment-card details or sensitive documents in event notes.",
  ],
  [
    "Cookies and saved activity",
    "A secure session cookie keeps you signed in. Saved listings and businesses are stored with your account. A temporary browser draft can preserve event notes while you complete a request. The interactive map loads public map tiles from OpenFreeMap and OpenStreetMap-related services.",
  ],
  [
    "Your choices",
    "You can remove saved items, update business contacts, withdraw an unconfirmed request, cancel a booking or sign out from your account. Download your account activity from Account settings. Booking history records the arrangements and changes shared with the business.",
  ],
];
export default function Page() {
  return (
    <main id="main-content" className="container yard-page legal-page">
      <div className="yard-heading">
        <h1>Privacy Policy</h1>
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
