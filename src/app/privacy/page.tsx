import { PageEnter } from "@/components/animations/page-enter";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Privacy Information | Coding World",
  description: "Current privacy information for the frontend Coding World website.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <PageEnter>
      <section className="route-hero">
        <div className="container">
          <span className="eyebrow">Site information</span>
          <h1>Privacy, <span className="gradient-text">without guesswork.</span></h1>
          <p className="body-copy">This frontend-only website does not submit or store contact form entries. No analytics, account, or payment integrations are configured.</p>
        </div>
      </section>
      <section className="section-space legal-content">
        <div className="container">
          <h2>Current website behavior</h2>
          <p>The contact form is a client-side demonstration. Submitting it only validates the fields in your browser and does not transmit or persist the information. Do not enter sensitive personal information.</p>
          <h2>Future updates</h2>
          <p>If services that collect or process information are added, this page should be updated with accurate details before those features become available.</p>
        </div>
      </section>
    </PageEnter>
  );
}
