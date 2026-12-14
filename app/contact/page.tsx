import Link from "next/link";
import { ArrowLeft, PhoneCall } from "lucide-react";
import { PHONE_DISPLAY, PHONE_HREF } from "@/lib/links";
import { SussTheFussCard } from "@/components/studio/SussTheFussCard";
import { PageShapes } from "@/components/studio/PageShapes";
import type { Metadata } from "next";
import { ogDefaults, twitterDefaults } from "@/lib/seo";

const description = "Tell us what’s taking up your afternoons and where to send the fix.";

export const metadata: Metadata = {
  title: "Contact",
  description,
  alternates: { canonical: "/contact" },
  openGraph: { ...ogDefaults, title: "Contact — Good'Ai", description, url: "/contact" },
  twitter: { ...twitterDefaults, title: "Contact — Good'Ai", description },
};

export default function ContactPage() {
  // No background of its own: the site paper shows through, with the brand shapes and plant shadows behind.
  return (
    <div className="min-h-[100dvh] text-brand-ink py-16 px-4">
      <div className="contact-page">
        <PageShapes set="contact" />
        <Link href="/" className="back-link">
          <ArrowLeft size={17} />
          Back to Good’Ai
        </Link>

        <div className="mt-6">
          <SussTheFussCard />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 pb-24 text-sm md:pb-0">
          <a href={PHONE_HREF} className="inline-flex items-center gap-2 text-link">
            <PhoneCall size={16} />
            Rather talk? Call {PHONE_DISPLAY}
          </a>
        </div>
      </div>
    </div>
  );
}