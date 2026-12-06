import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/animations/reveal";

const steps = [
  ["01", "Foundations", "Get comfortable with the essential ideas."],
  ["02", "Core technologies", "Learn the tools that bring ideas to life."],
  ["03", "Real-world projects", "Turn understanding into useful work."],
  ["04", "Advanced skills", "Go deeper and find your areas of focus."],
  ["05", "Portfolio & growth", "Reflect, share, and keep moving forward."],
];

export function RoadmapPreview() {
  return (
    <section className="section-space roadmap-preview">
      <div className="container roadmap-preview-grid">
        <Reveal>
          <div className="roadmap-intro">
            <span className="eyebrow">A path, not a race</span>
            <h2 className="section-title">
              Progress is built <span className="gradient-text">one step at a time.</span>
            </h2>
            <p className="body-copy">
              A good roadmap makes the next step clearer. Explore suggested
              learning sequences and shape them around your own goals.
            </p>
            <Link href="/roadmap" className="button button-secondary roadmap-button">
              Explore the roadmap <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>
        <div className="roadmap-steps">
          {steps.map(([number, title, description], index) => (
            <Reveal key={number} delay={index * 0.05}>
              <div className="roadmap-step" data-reveal-item>
                <span className="step-number">{number}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <span className="step-dot" aria-hidden="true" />
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
