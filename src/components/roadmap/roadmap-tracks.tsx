import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/animations/reveal";
import { roadmaps } from "@/lib/roadmaps";

export function RoadmapTracks() {
  return (
    <div className="roadmap-directory">
      {roadmaps.map((roadmap, index) => (
        <Reveal key={roadmap.slug} delay={index * 0.06}>
          <article className="roadmap-directory-card">
            <div className="directory-card-top">
              <span className="directory-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="roadmap-level">Beginner <ArrowRight size={13} /> Advanced</span>
            </div>
            <h2>{roadmap.title}</h2>
            <p>{roadmap.description}</p>
            <ol className="directory-stages">
              {roadmap.stages.map((stage) => (
                <li key={stage.level}>
                  <span>{stage.level.split(" / ")[1]}</span>
                  <span>{stage.title}</span>
                </li>
              ))}
            </ol>
            <Link className="text-link" href={`/roadmap/${roadmap.slug}`}>
              View complete roadmap <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </article>
        </Reveal>
      ))}
    </div>
  );
}
