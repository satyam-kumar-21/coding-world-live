import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { siteConfig } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <Logo />
            <p>
              A clearer way to understand technology, build practical skills, and
              keep moving forward.
            </p>
          </div>
          <div className="footer-column">
            <span className="footer-label">Explore</span>
            <Link href="/about">Our story</Link>
            <Link href="/roadmap">Learning roadmaps</Link>
            <Link href="/notes">Notes & resources</Link>
            <Link href="/courses">Upcoming courses</Link>
          </div>
          <div className="footer-column">
            <span className="footer-label">Keep in touch</span>
            <Link href="/contact">Contact Coding World</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
          <div className="footer-column">
            <span className="footer-label">Follow along</span>
            {siteConfig.socialLinks.map((social) => (
              <a
                href={social.href}
                key={social.label}
                target="_blank"
                rel="noopener noreferrer"
              >
                {social.label} <span className="footer-social-handle">{social.handle}</span>
              </a>
            ))}
          </div>
          <Link className="footer-top" href="#main-content" aria-label="Back to top">
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Coding World. Built for curious minds.</span>
          <span>Learn with clarity. Build with purpose.</span>
        </div>
      </div>
    </footer>
  );
}
