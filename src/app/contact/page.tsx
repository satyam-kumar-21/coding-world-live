import { ArrowUpRight, BookOpenCheck, MessageCircle, UsersRound } from "lucide-react";
import { PageEnter } from "@/components/animations/page-enter";
import { ContactForm } from "@/components/contact/contact-form";
import { Reveal } from "@/components/animations/reveal";
import { createPageMetadata } from "@/lib/metadata";
import { siteConfig } from "@/lib/site";

export const metadata = createPageMetadata({
  title: "Contact Coding World | Learning and Collaboration",
  description:
    "Contact Coding World with questions about programming courses, learning resources, educational collaborations, or the Coding World platform.",
  path: "/contact",
  keywords: [
    "contact Coding World",
    "programming course questions",
    "technology education collaboration",
    "Coding World support",
  ],
});

const reasons = [
  { icon: MessageCircle, title: "General questions", copy: "Share a thought or ask about the Coding World project." },
  { icon: BookOpenCheck, title: "Learning inquiries", copy: "Tell us what topics or resources would help you learn." },
  { icon: UsersRound, title: "Collaboration", copy: "Explore a future idea or potential educational collaboration." },
];

export default function ContactPage() {
  const email = siteConfig.contactEmail;

  return (
    <PageEnter>
      <section className="route-hero contact-hero">
        <div className="ambient route-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">Start a conversation</span>
          <h1>Good ideas begin with <span className="gradient-text">a hello.</span></h1>
          <p className="body-copy">Questions about learning, a future course, or an idea you’d like to explore? We’d be glad to hear what’s on your mind.</p>
        </div>
      </section>
      <section className="section-space contact-section">
        <div className="container contact-layout">
          <div className="contact-reasons">
            <Reveal>
              <span className="eyebrow">What can we help with?</span>
              <h2 className="section-title">Let’s make it <span className="gradient-text">a thoughtful exchange.</span></h2>
            </Reveal>
            {reasons.map(({ icon: Icon, title, copy }, index) => (
              <Reveal key={title} delay={index * 0.05}>
                <div className="contact-reason">
                  <span><Icon size={19} strokeWidth={1.6} /></span>
                  <div><h3>{title}</h3><p>{copy}</p></div>
                </div>
              </Reveal>
            ))}
            {email ? (
              <a className="contact-email" href={`mailto:${email}`}>{email} <ArrowUpRight size={15} /></a>
            ) : (
              <p className="contact-email-placeholder">A verified contact email can be added in the project configuration.</p>
            )}
          </div>
          <Reveal><ContactForm /></Reveal>
        </div>
      </section>
    </PageEnter>
  );
}
