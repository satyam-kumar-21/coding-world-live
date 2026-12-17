import type { Metadata } from "next";
import { ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageEnter } from "@/components/animations/page-enter";
import { Reveal } from "@/components/animations/reveal";
import { createPageMetadata } from "@/lib/metadata";
import { getRoadmap, roadmaps } from "@/lib/roadmaps";
import { siteConfig } from "@/lib/site";

type RoadmapPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return roadmaps.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: RoadmapPageProps): Promise<Metadata> {
  const { slug } = await params;
  const roadmap = getRoadmap(slug);

  if (!roadmap) {
    return {
      title: "Roadmap not found | Coding World",
      robots: { index: false, follow: false },
    };
  }

  return createPageMetadata({
    title: roadmap.metaTitle,
    description: roadmap.metaDescription,
    path: `/roadmap/${roadmap.slug}`,
    keywords: [
      roadmap.title,
      `${roadmap.title} roadmap`,
      `${roadmap.title} learning path`,
      ...roadmap.stages.flatMap((stage) => stage.topics.slice(0, 2)),
    ],
  });
}

export default async function RoadmapDetailPage({ params }: RoadmapPageProps) {
  const { slug } = await params;
  const roadmap = getRoadmap(slug);
  if (!roadmap) notFound();

  const roadmapIndex = roadmaps.findIndex((item) => item.slug === roadmap.slug);
  const nextRoadmap = roadmaps[(roadmapIndex + 1) % roadmaps.length];
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Roadmaps", item: `${siteConfig.url}/roadmap` },
      { "@type": "ListItem", position: 3, name: roadmap.title, item: `${siteConfig.url}/roadmap/${roadmap.slug}` },
    ],
  };

  return (
    <PageEnter>
      <section className="route-hero roadmap-detail-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link><span aria-hidden="true">/</span>
            <Link href="/roadmap">Roadmaps</Link><span aria-hidden="true">/</span>
            <span aria-current="page">{roadmap.title}</span>
          </nav>
          <span className="eyebrow">Suggested learning path / Beginner to advanced</span>
          <h1>{roadmap.title} <span className="gradient-text">Roadmap</span></h1>
          <p className="body-copy">{roadmap.description}</p>
          <div className="roadmap-meta">
            <span><strong>{String(roadmap.stages.length).padStart(2, "0")}</strong> learning stages</span>
            <span><strong>Beginner</strong> to <strong>advanced</strong></span>
            <span>Self-paced guide</span>
          </div>
        </div>
      </section>

      <section className="roadmap-detail-overview">
        <div className="container roadmap-overview-grid">
          <Reveal>
            <span className="eyebrow">Before you begin</span>
            <h2>Start where you are.</h2>
          </Reveal>
          <Reveal>
            <p className="body-copy">{roadmap.prerequisites}</p>
            <p className="roadmap-guide-note">
              This is a suggested learning guide—not an active course. Move at your
              own pace, revisit fundamentals whenever you need, and adapt the
              sequence to your goals.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section-space roadmap-detail-section">
        <div className="container roadmap-detail-layout">
          <aside className="roadmap-toc">
            <span className="eyebrow">On this path</span>
            <nav aria-label={`${roadmap.title} roadmap stages`}>
              {roadmap.stages.map((stage, index) => (
                <a key={stage.level} href={`#stage-${index + 1}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>{stage.title}
                </a>
              ))}
            </nav>
            <Link className="text-link" href="/roadmap">
              <ArrowLeft size={15} aria-hidden="true" /> All roadmaps
            </Link>
          </aside>

          <div className="roadmap-detail-stages">
            {roadmap.stages.map((stage, index) => (
              <Reveal key={stage.level}>
                <article className="roadmap-detail-stage" id={`stage-${index + 1}`}>
                  <div className="detail-stage-index">
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    {index < roadmap.stages.length - 1 && <span className="detail-stage-line" />}
                  </div>
                  <div className="detail-stage-content">
                    <span className="eyebrow">{stage.level}</span>
                    <h2>{stage.title}</h2>
                    <p className="body-copy">{stage.focus}</p>
                    <h3>What to learn</h3>
                    <ul>
                      {stage.topics.map((topic) => <li key={topic}>{topic}</li>)}
                    </ul>
                    <div className="stage-project">
                      <span className="stage-project-icon"><ArrowDown size={16} aria-hidden="true" /></span>
                      <div><span>Put it into practice</span><p>{stage.practice}</p></div>
                    </div>
                    <p className="stage-milestone">
                      <strong>Checkpoint</strong>
                      <span>{stage.milestone}</span>
                    </p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="roadmap-detail-next">
        <div className="container roadmap-detail-next-inner">
          <div>
            <span className="eyebrow">Keep exploring</span>
            <h2>Next up: {nextRoadmap.title}</h2>
          </div>
          <Link className="button button-secondary" href={`/roadmap/${nextRoadmap.slug}`}>
            Explore this roadmap <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData) }}
      />
    </PageEnter>
  );
}
