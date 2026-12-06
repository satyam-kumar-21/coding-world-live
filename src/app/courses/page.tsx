import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { PageEnter } from "@/components/animations/page-enter";
import { Reveal } from "@/components/animations/reveal";
import { createPageMetadata } from "@/lib/metadata";
import { courseCategories } from "@/lib/site";

export const metadata = createPageMetadata({
  title: "Upcoming Programming Courses and Bootcamps | Coding World",
  description:
    "Discover upcoming Coding World courses and bootcamps in web development, backend engineering, app development, and generative AI.",
  path: "/courses",
});

export default function CoursesPage() {
  return (
    <PageEnter>
      <section className="route-hero course-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container course-hero-inner">
          <div>
            <span className="eyebrow">Thoughtfully in the making</span>
            <div className="coming-pill"><Sparkles size={13} /> Coming soon</div>
            <h1>The next step in your learning journey <span className="gradient-text">is coming.</span></h1>
            <p className="body-copy">We’re working on practical technology courses and bootcamps designed around clear concepts, hands-on learning, and real-world projects.</p>
            <div className="hero-actions">
              <Link className="button" href="/roadmap">Explore the roadmap <ArrowUpRight size={16} /></Link>
              <Link className="button button-secondary" href="/contact">Get in touch <ArrowUpRight size={16} /></Link>
            </div>
          </div>
          <div className="course-signal" aria-hidden="true">
            <div className="signal-ring"><span /><span /></div>
            <div className="signal-label"><span>CODING WORLD</span><strong>IN PROGRESS</strong><small>BUILDING WITH INTENTION</small></div>
          </div>
        </div>
      </section>
      <section className="section-space course-categories-section">
        <div className="container">
          <Reveal>
            <span className="eyebrow">Areas on our horizon</span>
            <h2 className="section-title">Useful skills. <span className="gradient-text">Carefully taught.</span></h2>
          </Reveal>
          <div className="course-category-grid">
            {courseCategories.map((name, index) => (
              <Reveal key={name} delay={index * 0.05}>
                <article className="course-category-card">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <h3>{name}</h3>
                  <span className="category-upcoming">Planned topic <ArrowRight size={14} /></span>
                </article>
              </Reveal>
            ))}
          </div>
          <p className="course-disclaimer">These topics are planned areas of focus. Courses are not currently available, and no enrollment or notification list is active.</p>
        </div>
      </section>
    </PageEnter>
  );
}
