import type { Metadata } from "next";
import { FloatingShapes } from "@/components/studio/FloatingShapes";
import dynamic from "next/dynamic";

import "./globals.css";
import "./goodai-tokens.css";
import "./studio-controls.css";
import { StudioHeader, StudioFooter } from "@/components/studio/Shell";
import { LazyMotionProvider } from "@/components/providers/LazyMotionProvider";
import { PHONE_E164, LEAD_EMAIL } from "@/lib/links";
import { SITE_URL } from "@/lib/seo";
import { PRELOADER_SEEN_SCRIPT } from "@/lib/preloader";

// Dynamic imports for client-only components (code-split but still SSR-safe)
const Preloader = dynamic(() => import("@/components/ui/Preloader").then((m) => m.Preloader));
const MascotWidget = dynamic(() => import("@/components/studio/MascotWidget").then((m) => m.MascotWidget));
const SmoothScroll = dynamic(() => import("@/components/studio/SmoothScroll").then((m) => m.SmoothScroll));
const ScrollFx = dynamic(() => import("@/components/studio/ScrollFx").then((m) => m.ScrollFx));
const Analytics = dynamic(() => import("@vercel/analytics/next").then((m) => m.Analytics));

export const metadata: Metadata = {
  title: { default: "Good'Ai — Good work. More life.", template: "%s — Good'Ai" },
  description: "Practical AI and automation for businesses with better things to do. Voice agents, connected workflows and custom assistants. Built in Perth, working everywhere.",
  metadataBase: new URL(SITE_URL),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Good'Ai — Good work. More life.",
    description: "Less chasing. Less copying. More of the work you actually care about.",
    url: `${SITE_URL}/`,
    siteName: "Good'Ai",
    locale: "en_AU",
    type: "website",
    images: [{ url: "/images/coastal-phone.webp", width: 1536, height: 1024, alt: "Good'Ai — Good work. More life." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Good'Ai — Good work. More life.",
    description: "Less chasing. Less copying. More of the work you actually care about.",
    images: ["/images/coastal-phone.webp"],
  },
};
const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "Good'Ai",
  url: SITE_URL,
  description: "AI voice agents and automation studio.",
  telephone: PHONE_E164,
  email: LEAD_EMAIL,
  address: { "@type": "PostalAddress", addressLocality: "Perth", addressRegion: "WA", addressCountry: "AU" },
  areaServed: "Perth, Western Australia",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the inline script below may add data-preloader-seen to <html> before React hydrates.
    <html lang="en-AU" suppressHydrationWarning>
      <body>
        {/* Before first paint: a repeat load in this session skips the splash (lib/preloader.ts). */}
        <script dangerouslySetInnerHTML={{ __html: PRELOADER_SEEN_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <LazyMotionProvider>
          <Preloader />
          <FloatingShapes />
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <StudioHeader />
          <main id="main">{children}</main>
          <StudioFooter />
          <MascotWidget />
          <SmoothScroll />
          <ScrollFx />
        </LazyMotionProvider>
        <Analytics />
      </body>
    </html>
  );
}
