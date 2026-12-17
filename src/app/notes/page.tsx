import { PageEnter } from "@/components/animations/page-enter";
import { ResourceLibrary } from "@/components/notes/resource-library";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Programming Notes and Study Resources | Coding World",
  description:
    "Explore upcoming programming notes and study resources for JavaScript, React, Node.js, Python, and generative AI from Coding World.",
  path: "/notes",
  keywords: [
    "programming notes",
    "JavaScript study notes",
    "React learning resources",
    "Node.js notes",
    "Python programming resources",
    "generative AI learning resources",
  ],
});

export default function NotesPage() {
  return (
    <PageEnter>
      <section className="route-hero notes-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">The learning library</span>
          <h1>Clear notes. <span className="gradient-text">Room to understand.</span></h1>
          <p className="body-copy">A future home for study notes and technical resources that help you revisit concepts, strengthen fundamentals, and keep learning.</p>
        </div>
      </section>
      <section className="section-space notes-library-section">
        <div className="container">
          <ResourceLibrary />
        </div>
      </section>
    </PageEnter>
  );
}
