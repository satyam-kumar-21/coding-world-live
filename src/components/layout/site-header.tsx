"use client";

import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AuthDialog } from "@/components/auth/auth-dialog";
import { useAuthSession } from "@/lib/auth-client";
import { Logo } from "@/components/layout/logo";
import { siteConfig } from "@/lib/site";

export function SiteHeader() {
  const pathname = usePathname();
  const {
    user: sessionUser,
    error: sessionError,
    refresh: refreshSession,
  } = useAuthSession();
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduceMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();

  useMotionValueEvent(scrollY, "change", (currentY) => {
    const previousY = scrollY.getPrevious() ?? 0;
    setScrolled(currentY > 24);

    if (currentY <= 80) {
      setHidden(false);
    } else if (currentY - previousY > 6) {
      setHidden(true);
    } else if (previousY - currentY > 6) {
      setHidden(false);
    }
  });

  return (
    <>
    <header
      className={`site-header${scrolled ? " is-scrolled" : ""}${hidden && !open ? " is-hidden" : ""}`}
    >
      <motion.span
        className="reading-progress"
        style={{ scaleX: scrollYProgress }}
        aria-hidden="true"
      />
      <nav className="nav-shell container" aria-label="Main navigation">
        <Logo />
        <div className="desktop-nav">
          {siteConfig.navigation.map((item) => (
            <Link
              href={item.href}
              key={item.href}
              className={`nav-link${pathname === item.href || (item.href === "/roadmap" && pathname.startsWith("/roadmap/")) ? " active" : ""}`}
              aria-current={pathname === item.href || (item.href === "/roadmap" && pathname.startsWith("/roadmap/")) ? "page" : undefined}
            >
              {item.label}
              {pathname === item.href && (
                <motion.span
                  layoutId="nav-indicator"
                  className="nav-indicator"
                  transition={{ duration: reduceMotion ? 0 : 0.22 }}
                />
              )}
            </Link>
          ))}
        </div>
        <div className="nav-actions">
          <Link className="nav-cta" href="/roadmap">
            Start exploring <span aria-hidden="true">↗</span>
          </Link>
          <button
            className="auth-trigger"
            type="button"
            onClick={() => setAuthOpen(true)}
          >
            {sessionUser ? "Account" : "Sign in"}
          </button>
        </div>
        <button
          className="menu-toggle"
          type="button"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-navigation"
            className="mobile-nav"
            aria-label="Mobile navigation"
            initial={reduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          >
            {siteConfig.navigation.map((item) => (
              <Link
                href={item.href}
                key={item.href}
                onClick={() => setOpen(false)}
                className={pathname === item.href ? "mobile-active" : ""}
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.label}
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
            <button
              className="mobile-auth-trigger"
              type="button"
              onClick={() => {
                setOpen(false);
                setAuthOpen(true);
              }}
            >
              {sessionUser ? "Account" : "Sign in"} <span aria-hidden="true">↗</span>
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
    <AuthDialog
      open={authOpen}
      onOpenChange={setAuthOpen}
      currentUser={sessionUser}
      onSessionChange={refreshSession}
      sessionError={sessionError}
    />
    </>
  );
}
