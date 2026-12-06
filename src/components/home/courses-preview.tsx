import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Reveal } from "@/components/animations/reveal";
import { homeCourseCategories } from "@/lib/site";

export function CoursesPreview() {
  return (
    <section className="section-space courses-preview">
      <div className="container">
        <Reveal>
          <div className="course-preview-panel">
            <div className="course-preview-copy">
              <span className="eyebrow">In the making</span>
              <span className="coming-pill"><Sparkles size={13} /> Coming soon</span>
              <h2 className="section-title">Something exciting is in the works.</h2>
              <p className="body-copy">
                We’re preparing structured courses and practical bootcamps to help
                you take your next step in technology.
              </p>
              <Link href="/courses" className="button">
                Explore upcoming courses <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="course-preview-list" aria-label="Planned learning categories">
              {homeCourseCategories.map((name, index) => (
                <div className="upcoming-item" key={name}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <span>{name}</span>
                  <span className="upcoming-status">Planned</span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
