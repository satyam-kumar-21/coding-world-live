import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, BookOpen, MoveUpRight } from "lucide-react";
import { PageEnter } from "@/components/animations/page-enter";
import { Reveal } from "@/components/animations/reveal";
import { CoursesPreview } from "@/components/home/courses-preview";
import { LearningAreas } from "@/components/home/learning-areas";
import { RoadmapPreview } from "@/components/home/roadmap-preview";
import { ArrowLink } from "@/components/ui/arrow-link";
import { SocialIcon } from "@/components/ui/social-icon";
import { createPageMetadata } from "@/lib/metadata";
import { siteConfig } from "@/lib/site";

export const metadata = createPageMetadata({
  title: "Coding World | Learn Web Development, Programming & AI",
  description:
    "Build practical technology skills with web development, programming, app development, and generative AI learning paths from Coding World.",
  path: "/",
  keywords: [
    "coding",
    "learn web development",
    "programming for beginners",
    "web development course",
    "software development learning",
    "developer roadmaps",
    "full-stack web development",
    "MERN stack course",
    "React.js course",
    "Node.js backend course",
    "backend development course",
    "app development",
    "generative AI learning",
    "Coding World",
  ],
});

const principles = [
  ["01", "Learn with clarity", "Make complex ideas easier to understand."],
  ["02", "Practice with purpose", "Connect concepts to practical work."],
  ["03", "Build with confidence", "Grow by making, reflecting, and iterating."],
];

export default function HomePage() {
  return (
    <PageEnter>
      <section className="hero">
        <div className="hero-grid grid-lines" aria-hidden="true" />
        <div className="ambient hero-glow" aria-hidden="true" />
        <div className="hero-ring" aria-hidden="true"><span /><span /></div>
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Learn. Build. Innovate.</span>
            <h1 className="display">
              Your Next Chapter in Tech <span className="gradient-text">Starts Here.</span>
            </h1>
            <p className="hero-description">
              Coding World is a learning platform for developers who want to
              understand technology, build real-world projects, and grow with the
              future of software and AI.
            </p>
            <div className="hero-actions">
              <ArrowLink href="/roadmap">Explore learning paths</ArrowLink>
              <ArrowLink href="/about" secondary>Meet the founder</ArrowLink>
            </div>
            <p className="hero-topics">Web development <i /> App development <i /> Generative AI</p>
          </div>
          <a className="scroll-cue" href="#introduction">
            <span>Scroll to explore</span><ArrowDown size={16} />
          </a>
          <div className="hero-coordinate" aria-hidden="true">CW—001 / LEARNING, IN MOTION</div>
        </div>
      </section>

      <section className="section-space intro-section" id="introduction">
        <div className="container intro-layout">
          <Reveal className="intro-kicker"><span className="eyebrow">The world keeps moving</span></Reveal>
          <Reveal className="intro-copy">
            <h2 className="section-title">Technology is moving forward. <span className="gradient-text">So should we.</span></h2>
            <p className="body-copy">
              Coding World exists to make technology easier to understand.
              Through structured learning, practical examples, developer-focused
              resources, and project-based education, we’re creating space to
              learn one meaningful concept at a time.
            </p>
            <Link className="text-link" href="/about">Get to know our purpose <span aria-hidden="true">↗</span></Link>
          </Reveal>
          <div className="intro-footnote"><span>01 / 06</span><span>Curiosity is a good place to start.</span></div>
        </div>
      </section>

      <LearningAreas />

      <section className="section-space philosophy-section">
        <div className="container">
          <Reveal>
            <div className="philosophy-heading">
              <span className="eyebrow">How we think about learning</span>
              <h2 className="section-title">
                Understand the concepts.<br />
                <span className="gradient-text">Build the skills. Create something real.</span>
              </h2>
            </div>
          </Reveal>
          <div className="principle-grid">
            {principles.map(([number, title, copy], index) => (
              <Reveal key={number} delay={index * 0.08}>
                <article className="principle" data-reveal-item>
                  <span>{number}</span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <RoadmapPreview />

      <section className="section-space founder-section">
        <div className="container founder-layout">
          <Reveal className="founder-portrait-wrap">
            <div className="founder-portrait">
              <Image
                src={siteConfig.founderImage}
                alt="Replaceable portrait placeholder for Satyam, founder of Coding World"
                fill
                sizes="(max-width: 760px) 100vw, 42vw"
              />
              <span className="portrait-caption">A note from the founder</span>
              <span className="portrait-index">CW / PEOPLE 001</span>
            </div>
          </Reveal>
          <Reveal className="founder-copy">
            <span className="eyebrow">A personal beginning</span>
            <h2 className="section-title">Built by a developer. <span className="gradient-text">Designed for learners.</span></h2>
            <p className="body-copy">
              Hi, I’m Satyam, the creator behind Coding World. My goal is to make
              technology easier to understand and help aspiring developers build
              practical skills through clear explanations, structured learning,
              and hands-on projects.
            </p>
            <p className="body-copy">
              This is my effort to create a place where learners can explore web
              development, software engineering, and emerging AI technologies one
              concept at a time. This is just the beginning.
            </p>
            <div className="founder-signoff"><strong>Satyam</strong><span>Founder, Coding World</span></div>
            <ArrowLink href="/about">More about Coding World</ArrowLink>
          </Reveal>
        </div>
      </section>

      <CoursesPreview />

      <section className="social-feature">
        <div className="container social-feature-inner">
          <Reveal className="social-feature-copy">
            <span className="eyebrow">Let’s keep learning together</span>
            <h2 className="section-title">Find Coding World <span className="gradient-text">out in the world.</span></h2>
            <p className="body-copy">Follow along for ideas, learning content, and updates from Coding World.</p>
          </Reveal>
          <div className="social-feature-links">
            {siteConfig.socialLinks.map((social, index) => {
              return (
                <Reveal key={social.label} delay={index * 0.08}>
                  <a
                    className="social-feature-link"
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit Coding World on ${social.label}, ${social.handle}`}
                  >
                    <span className="social-feature-icon">
                      <SocialIcon platform={social.label === "YouTube" ? "youtube" : "instagram"} />
                    </span>
                    <span><strong>{social.label}</strong><small>{social.handle}</small></span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </a>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-space notes-preview">
        <div className="container notes-preview-grid">
          <Reveal>
            <span className="eyebrow">Resources, taking shape</span>
            <h2 className="section-title">Clear notes. <span className="gradient-text">Better understanding.</span></h2>
          </Reveal>
          <Reveal className="notes-preview-aside">
            <div className="notes-icon"><BookOpen size={24} strokeWidth={1.5} /></div>
            <p className="body-copy">
              Explore learning notes and technical resources designed to help you
              revise concepts, strengthen fundamentals, and keep learning.
            </p>
            <Link href="/notes" className="text-link">Explore notes <span aria-hidden="true">↗</span></Link>
            <span className="resource-status">The library is being prepared; no downloads are live yet.</span>
          </Reveal>
        </div>
      </section>

      <section className="final-cta">
        <div className="ambient cta-glow" aria-hidden="true" />
        <div className="container final-cta-inner">
          <Reveal>
            <span className="eyebrow">Your next step starts now</span>
            <h2 className="section-title">Keep learning.<br /><span className="gradient-text">Keep building.</span></h2>
            <p className="body-copy">Your journey into technology starts with one concept, one project, and one step forward.</p>
            <div className="hero-actions">
              <ArrowLink href="/roadmap">Explore the roadmap</ArrowLink>
              <ArrowLink href="/contact" secondary>Get in touch</ArrowLink>
            </div>
          </Reveal>
          <div className="cta-mark" aria-hidden="true"><MoveUpRight size={88} strokeWidth={0.8} /></div>
        </div>
      </section>
    </PageEnter>
  );
}
