import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { getServiceBySlug, services } from "@/lib/services";
import { SURVEY_URL } from "@/lib/links";
import { ogDefaults, twitterDefaults, SITE_URL } from "@/lib/seo";
import { Reveal } from "@/components/studio/Reveal";
import { PageShapes } from "@/components/studio/PageShapes";

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  const path = service ? `/services/${service.slug}` : "/services";
  const title = service?.name ?? "Service not found";
  const description = service?.description;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      ...ogDefaults,
      title,
      description,
      url: path,
    },
    twitter: {
      ...twitterDefaults,
      title,
      description,
    },
  };
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) notFound();

  const siteUrl = SITE_URL;
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
      { "@type": "ListItem", position: 2, name: "Services", item: `${siteUrl}/#services` },
      { "@type": "ListItem", position: 3, name: service.name, item: `${siteUrl}/services/${service.slug}` },
    ],
  };

  return (
    <article className="detail-page shell">
      <PageShapes set="service" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/">Home</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/#services">Services</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{service.name}</li>
        </ol>
      </nav>
      <Reveal className="detail-hero">
        <Link href="/#services" className="back-link" data-reveal-controls="">
          <ArrowLeft size={17} />
          All services
        </Link>
        <div className="detail-grid">
          <div>
            <h1>
              <span className="rise-mask">
                <span className="rise">
                  {service.name}
                  <span className="brand-period">.</span>
                </span>
              </span>
            </h1>
            <p className="detail-lead">{service.line}</p>
            <p className="detail-body">{service.description}</p>
            <p className="detail-body">{service.detail}</p>
            <Reveal className="detail-inclusions">
              <h2>What we can help with.</h2>
              <ul>
                {service.items.map((item) => (
                  <li key={item}>
                    <Check size={20} />
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
          <Reveal as="aside" className="detail-aside" data-reveal-controls="">
            <h2>Scoped to your business.</h2>
            <p>We quote after we understand the work. No public price list.</p>
            <Link href={SURVEY_URL} className="button">
              Sign me up <ArrowUpRight size={20} />
            </Link>
            <p>
              Start with our short business enquiry form. We’ll use what you share
              to understand the problem and the right next step.
            </p>
          </Reveal>
        </div>
      </Reveal>
      <Reveal className="price-detail">
        <h2>A clear scope. An agreed plan.</h2>
        <p>
          Inclusions, hand-off rules and any third-party costs are agreed in
          writing before work starts.
        </p>
        <p>
          Third-party subscriptions, usage and ongoing support are discussed
          before you commit.
        </p>
      </Reveal>
    </article>
  );
}
