import { Code2, Layers3, Sparkles, Terminal } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/animations/reveal";
import { learningAreas } from "@/lib/site";

const visuals = {
  code: Code2,
  layers: Layers3,
  sparkles: Sparkles,
  terminal: Terminal,
};

export function LearningAreas() {
  return (
    <section className="section-space learning-section" id="learning">
      <div className="container">
        <Reveal>
          <div className="section-topline">
            <div>
              <span className="eyebrow">Explore what you can learn</span>
              <h2 className="section-title">
                Make room for <span className="gradient-text">what’s next.</span>
              </h2>
            </div>
            <p className="body-copy">
              Not a list of shortcuts. A place to build understanding that stays
              with you.
            </p>
          </div>
        </Reveal>
        <div className="learning-grid">
          {learningAreas.map((area, index) => {
            const Icon = visuals[area.icon];
            return (
              <Reveal key={area.number} delay={index * 0.06}>
                <article className={`learning-card tone-${area.tone}`}>
                  <div className="learning-art" aria-hidden="true">
                    <span className="art-orbit orbit-one" />
                    <span className="art-orbit orbit-two" />
                    <span className="art-core"><Icon size={28} strokeWidth={1.4} /></span>
                    <span className="art-index">{area.number}</span>
                  </div>
                  <div className="learning-card-copy">
                    <div className="tag-row">
                      {area.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}
                    </div>
                    <h3>{area.title}</h3>
                    <p>{area.description}</p>
                    <Link href="/roadmap" className="text-link">
                      Explore the learning path <span aria-hidden="true">↗</span>
                    </Link>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
