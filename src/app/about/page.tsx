import Image from "next/image";
import { PageEnter } from "@/components/animations/page-enter";
import { Reveal } from "@/components/animations/reveal";
import { ArrowLink } from "@/components/ui/arrow-link";
import { createPageMetadata } from "@/lib/metadata";
import { siteConfig } from "@/lib/site";

export const metadata = createPageMetadata({
  title: "About Coding World | Our Mission and Founder Satyam",
  description:
    "Meet Coding World founder Satyam and learn about the platform's approach to practical programming, web development, and technology education.",
  path: "/about",
  keywords: [
    "about Coding World",
    "Coding World founder",
    "programming education",
    "practical technology learning",
    "web development learning platform",
  ],
});

export default function AboutPage() {
  return (
    <PageEnter>
      <section className="route-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">A little about us</span>
          <h1>Built for the <span className="gradient-text">curious,</span> by someone who cares about the craft.</h1>
          <p className="body-copy">Coding World is a growing learning platform focused on making technology clearer, more practical, and easier to explore.</p>
        </div>
      </section>
      <section className="section-space about-story">
        <div className="container about-story-grid">
          <Reveal><span className="eyebrow">The idea</span></Reveal>
          <Reveal>
            <h2 className="section-title">Technology should feel <span className="gradient-text">within reach.</span></h2>
            <p className="body-copy">The internet is full of information. Finding a path through it can still feel difficult. Coding World is being built to make that journey more approachable, with structured learning, practical examples, developer-focused resources, and project-based education.</p>
            <p className="body-copy">The focus is on understanding why things work—not simply collecting tools or chasing trends.</p>
          </Reveal>
        </div>
      </section>
      <section className="about-founder">
        <div className="container about-founder-grid">
          <Reveal className="about-founder-image">
            <Image src={siteConfig.founderImage} alt="Replaceable portrait placeholder for Satyam" fill sizes="(max-width: 760px) 100vw, 40vw" />
            <span>Founder / Coding World</span>
          </Reveal>
          <Reveal className="about-founder-copy">
            <span className="eyebrow">A note from the founder</span>
            <h2 className="section-title">Hello, I’m Satyam.</h2>
            <p className="body-copy">My goal is to make technology easier to understand and help aspiring developers build practical skills through clear explanations, structured learning, and hands-on projects.</p>
            <p className="body-copy">Coding World is my effort to create a place where learners can explore web development, software engineering, and emerging AI technologies one concept at a time.</p>
            <p className="body-copy">This is just the beginning. I’m building Coding World with a long-term vision of creating valuable learning resources, practical bootcamps, and technology courses for the next generation of developers.</p>
            <div className="founder-signoff"><strong>Satyam</strong><span>Founder, Coding World</span></div>
          </Reveal>
        </div>
      </section>
      <section className="section-space about-principles">
        <div className="container">
          <Reveal>
            <span className="eyebrow">Our learning philosophy</span>
            <h2 className="section-title">A useful foundation for <span className="gradient-text">what comes next.</span></h2>
          </Reveal>
          <div className="about-principle-grid">
            <article><span>01</span><h3>Clarity over noise</h3><p>Make complex technology easier to approach without losing what matters.</p></article>
            <article><span>02</span><h3>Practice with purpose</h3><p>Connect ideas to examples and projects that help understanding take root.</p></article>
            <article><span>03</span><h3>Keep learning</h3><p>Technology changes. Curiosity, patience, and a strong foundation travel well.</p></article>
          </div>
        </div>
      </section>
      <section className="section-space about-vision">
        <div className="container vision-inner">
          <Reveal>
            <span className="eyebrow">The long view</span>
            <h2 className="section-title">A place to learn, make, and <span className="gradient-text">grow together.</span></h2>
            <p className="body-copy">Over time, Coding World aims to bring together practical learning resources, suggested pathways, useful notes, courses, bootcamps, and a developer community. For now, this site is the starting point—not a claim that those future offerings are already available.</p>
            <div className="hero-actions">
              <ArrowLink href="/roadmap">Explore suggested roadmaps</ArrowLink>
              <ArrowLink href="/courses" secondary>See what’s in the works</ArrowLink>
            </div>
          </Reveal>
          <div className="vision-orbit" aria-hidden="true"><span>Curiosity</span><span>Practice</span><span>Progress</span></div>
        </div>
      </section>
    </PageEnter>
  );
}
