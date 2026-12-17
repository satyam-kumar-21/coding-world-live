import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { PageEnter } from "@/components/animations/page-enter";
import { RoadmapTracks } from "@/components/roadmap/roadmap-tracks";
import { Reveal } from "@/components/animations/reveal";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Developer Roadmaps | Web Development, Backend & AI",
  description:
    "Explore structured learning roadmaps for full stack development, backend engineering, app development, and generative AI.",
  path: "/roadmap",
  keywords: [
    "developer roadmaps",
    "web developer roadmap",
    "full-stack developer roadmap",
    "backend development roadmap",
    "app development roadmap",
    "generative AI roadmap",
    "programming learning path",
  ],
});

export default function RoadmapPage() {
  return (
    <PageEnter>
      <section className="route-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">A map for the road ahead</span>
          <h1>Make the next step <span className="gradient-text">a little clearer.</span></h1>
          <p className="body-copy">Suggested learning sequences for different areas of technology. Use them as a starting point, adapt them as you grow, and remember: progress isn’t a race.</p>
        </div>
      </section>
      <section className="section-space roadmap-page-section">
        <div className="container">
          <Reveal className="roadmap-page-heading">
            <span className="eyebrow">Choose an area to explore</span>
            <h2 className="section-title">Start with <span className="gradient-text">what interests you.</span></h2>
            <p className="body-copy">Each guide moves from the fundamentals toward more advanced practice, with project ideas to help put concepts to work.</p>
          </Reveal>
          <RoadmapTracks />
        </div>
      </section>
      <section className="roadmap-next">
        <div className="container roadmap-next-inner">
          <div><span className="eyebrow">Take your time</span><h2>One concept at a time is enough.</h2></div>
          <Link className="button button-secondary" href="/notes">Browse learning notes <ArrowUpRight size={16} /></Link>
        </div>
      </section>
    </PageEnter>
  );
}
