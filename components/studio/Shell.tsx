"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ArrowRight, Menu, X } from "lucide-react";
import { m, useReducedMotion } from "framer-motion";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  SURVEY_URL,
  PHONE_DISPLAY,
  PHONE_HREF,
  LEAD_EMAIL,
  LEAD_EMAIL_HREF,
  POLICY_EMAIL,
  POLICY_EMAIL_HREF,
  PRIVACY_EMAIL,
  PRIVACY_EMAIL_HREF,
} from "@/lib/links";

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <span className={large ? "wordmark wordmark-large" : "wordmark"}>
      Good<span className="brand-apostrophe">’</span>Ai<span className="brand-period">.</span>
    </span>
  );
}

export function StudioHeader() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  // CSS hides the menu button and sheet from 761px up; close the dialog too, or its focus trap and scroll lock stay on.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 761px)");
    const closeOnDesktop = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  // phones dial straight away; with a mouse there is nothing to dial with, so the first click shows the number
  const [showNumber, setShowNumber] = useState(false);
  const callAgent = (e: React.MouseEvent) => {
    if (!showNumber && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      setShowNumber(true);
    }
  };
  return (
    <header className="site-header">
      <Sheet open={open} onOpenChange={setOpen}>
      <div className="shell header-inner">
        <Link className="brand-link" href="/" aria-label="Good'Ai home" onClick={() => setOpen(false)}>
          <Brand />
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="/#services">What we do</Link>
          <Link href="/#approach">How we work</Link>
          <Link href="/admin-engine">Under the hood</Link>
          <Link href="/blog">Blog</Link>
          <a href={PHONE_HREF} className="header-phone" onClick={callAgent}>
            <span aria-live="polite">
              {showNumber ? (
                <>
                  <span className="sr-only">Call our AI voice agent on </span>
                  {PHONE_DISPLAY}
                </>
              ) : (
                "Call our agent"
              )}
            </span>
          </a>
        </nav>
        <Link href={SURVEY_URL} className="button button-small header-cta">
          Let’s talk <ArrowUpRight size={17} />
        </Link>
        <SheetTrigger asChild>
          <button ref={menu} type="button" className="menu-toggle" aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <X /> : <Menu />}
          </button>
        </SheetTrigger>
      </div>
      {/* Handbook 04-micro-interactions/drawer-slide, on the shadcn Sheet (Radix dialog: focus trap, Escape, scroll lock) */}
        <SheetContent side="right">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
        <nav id="mobile-nav" className="mobile-nav" aria-label="Mobile navigation">
          <Link href="/#services" onClick={() => setOpen(false)}>
            What we do <ArrowRight />
          </Link>
          <Link href="/#approach" onClick={() => setOpen(false)}>
            How we work <ArrowRight />
          </Link>
          <Link href="/admin-engine" onClick={() => setOpen(false)}>
            Under the hood <ArrowRight />
          </Link>
          <Link href="/blog" onClick={() => setOpen(false)}>
            Blog <ArrowRight />
          </Link>
          <a href={PHONE_HREF} onClick={() => setOpen(false)}>
            Call our AI agent <ArrowRight />
          </a>
          <Link href={SURVEY_URL} onClick={() => setOpen(false)}>
            Sign me up <ArrowUpRight />
          </Link>
        </nav>
        </SheetContent>
      </Sheet>
    </header>
  );
}

function FooterAnimatedLink({
  href,
  children,
  isAnchor = false,
}: {
  href: string;
  children: React.ReactNode;
  isAnchor?: boolean;
}) {
  const shouldReduceMotion = useReducedMotion();
  const isExternal = href.startsWith("http");

  const underlineVariants = {
    initial: { scaleX: 0, opacity: 0 },
    hover: { scaleX: 1, opacity: 1 },
  };

  const transition = {
    duration: 0.35,
    ease: [0.16, 1, 0.3, 1] as const,
  };

  if (isAnchor || isExternal) {
    return (
      <m.a
        href={href}
        className="relative inline-flex items-center gap-1 group"
        initial="initial"
        whileHover="hover"
        whileFocus="hover"
        {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        <span>{children}</span>
        {!shouldReduceMotion && (
          <m.span
            className="absolute bottom-0 left-0 right-0 h-0.5 bg-current origin-left"
            variants={underlineVariants}
            transition={transition}
          />
        )}
      </m.a>
    );
  }

  return (
    <m.div
      className="relative inline-flex items-center group"
      initial="initial"
      whileHover="hover"
      whileFocus="hover"
    >
      <Link href={href} className="relative inline-flex items-center gap-1">
        <span>{children}</span>
        {!shouldReduceMotion && (
          <m.span
            className="absolute bottom-0 left-0 right-0 h-0.5 bg-current origin-left"
            variants={underlineVariants}
            transition={transition}
          />
        )}
      </Link>
    </m.div>
  );
}

export function StudioFooter() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-top">
          <p>
            Built in Perth.<br />
            Good wherever you work.<br />
            <a href={PHONE_HREF} className="footer-phone">
              {PHONE_DISPLAY}
            </a>
            <br />
            <span className="phone-caption">Business line / AI voice agent</span>
          </p>
          <nav aria-label="Footer navigation">
            <FooterAnimatedLink href="/#services">Services</FooterAnimatedLink>
            <FooterAnimatedLink href="/#approach">Our approach</FooterAnimatedLink>
            <FooterAnimatedLink href="/admin-engine">Under the hood</FooterAnimatedLink>
            <FooterAnimatedLink href="/blog">Blog</FooterAnimatedLink>
            <FooterAnimatedLink href={SURVEY_URL}>
              Get in touch <ArrowUpRight size={14} />
            </FooterAnimatedLink>
          </nav>
        </div>
        <Link href="/" className="footer-wordmark" aria-label="Good'Ai home">
          <Brand large />
        </Link>
        <div className="footer-bottom flex flex-col gap-2 pt-4 text-xs text-muted-foreground border-t border-brand-paper/20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span>© 2026 Good AI. Perth, Western Australia.</span>
            <div className="flex items-center gap-3">
              <FooterAnimatedLink href="/terms">Terms of Use</FooterAnimatedLink>
              <span>•</span>
              <FooterAnimatedLink href="/privacy">Privacy Policy</FooterAnimatedLink>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>
              Contact:{" "}
              <a href={LEAD_EMAIL_HREF} className="underline underline-offset-4 transition-colors duration-200 hover:text-brand-coral focus-visible:text-brand-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-coral">
                {LEAD_EMAIL}
              </a>
            </span>
            <span>•</span>
            <span>
              Legal &amp; Policy:{" "}
              <a href={POLICY_EMAIL_HREF} className="underline underline-offset-4 transition-colors duration-200 hover:text-brand-coral focus-visible:text-brand-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-coral">
                {POLICY_EMAIL}
              </a>
            </span>
            <span>•</span>
            <span>
              Data &amp; Privacy:{" "}
              <a href={PRIVACY_EMAIL_HREF} className="underline underline-offset-4 transition-colors duration-200 hover:text-brand-coral focus-visible:text-brand-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-coral">
                {PRIVACY_EMAIL}
              </a>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
