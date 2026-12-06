import { PageEnter } from "@/components/animations/page-enter";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Terms of Use | Coding World",
  description: "Current terms information for the frontend Coding World website.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <PageEnter>
      <section className="route-hero">
        <div className="container">
          <span className="eyebrow">Site information</span>
          <h1>A simple note on <span className="gradient-text">what’s here.</span></h1>
          <p className="body-copy">Coding World is currently a frontend learning-platform preview. Course enrollment, downloads, accounts, and message delivery are not available.</p>
        </div>
      </section>
      <section className="section-space legal-content">
        <div className="container">
          <h2>Educational content</h2>
          <p>Roadmaps on this site are suggested learning sequences for general educational exploration. They are not a guarantee of course availability, employment, certification, or a particular outcome.</p>
          <h2>Availability</h2>
          <p>Planned course and resource categories are labeled as in preparation. No purchases or registrations can be made through this website.</p>
        </div>
      </section>
    </PageEnter>
  );
}
