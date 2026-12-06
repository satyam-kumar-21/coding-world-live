"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!node) return;

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const context = gsap.context(() => {
        const revealItems = node.querySelectorAll<HTMLElement>("[data-reveal-item]");
        const targets: HTMLElement[] = revealItems.length ? Array.from(revealItems) : [node];

        gsap.fromTo(
          targets,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            delay,
            stagger: revealItems.length ? 0.12 : 0,
            ease: "power3.out",
            scrollTrigger: { trigger: node, start: "top 88%", once: true },
          },
        );
      }, node);
      return () => context.revert();
    });

    return () => media.revert();
  }, [delay]);

  return (
    <div ref={element} className={className}>
      {children}
    </div>
  );
}
