import { PageEnter } from "@/components/animations/page-enter";
import { CourseStore } from "@/components/courses/course-store";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Programming Courses | Coding World",
  description:
    "Browse practical programming and technology courses from Coding World. Learn with clear lessons, useful resources, and two-year course access.",
  path: "/courses",
});

export default function CoursesPage() {
  return (
    <PageEnter>
      <section className="route-hero course-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container course-hero-inner">
          <div>
            <span className="eyebrow">CODING WORLD ACADEMY</span>
            <h1>Build real skills. <span className="gradient-text">One lesson at a time.</span></h1>
            <p className="body-copy">Explore practical, self-paced courses designed to make complex technology easier to understand and apply.</p>
          </div>
          <div className="course-signal" aria-hidden="true">
            <div className="signal-ring"><span /><span /></div>
            <div className="signal-label"><span>CODING WORLD</span><strong>LEARN BY BUILDING</strong><small>YOUR NEXT SKILL STARTS HERE</small></div>
          </div>
        </div>
      </section>
      <CourseStore />
    </PageEnter>
  );
}
