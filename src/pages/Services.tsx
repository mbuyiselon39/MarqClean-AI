/** The services catalogue at /services and one page per service. */
import { ArrowRight, Check, Mail } from "lucide-react";
import { SUPPORT_EMAIL } from "../content/legal";
import { SERVICES, type Service } from "../content/services";
import { Link } from "../lib/router";
import { Intro } from "../site/MarketingLayout";

const PROCESS: [string, string][] = [
  ["Understand", "We map the workflow, data sources, users and decision the solution needs to support."],
  ["Design", "We agree the model, automation approach, outputs, controls and acceptance criteria."],
  ["Build and test", "We develop the agreed solution and test it against representative scenarios and edge cases."],
  ["Hand over", "You receive the deliverables, supporting notes and a practical handover for ongoing use."],
];

const enquiryLink = (slug?: string) => `/automation${slug ? `?service=${slug}` : ""}#enquiry`;
const mailto = (subject: string) => `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;

function ServiceCards({ items }: { items: Service[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.slug}>
          <Link to={`/${item.slug}`} className="card card-link block h-full p-4">
            <p className="font-semibold">{item.title}</p>
            <p className="mt-1 text-sm text-ink-3">{item.summary}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NextStep({ slug, title }: { slug?: string; title: string }) {
  return (
    <section className="card flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between" aria-labelledby="next-step">
      <div>
        <h2 id="next-step" className="text-xl font-bold">{title}</h2>
        <p className="mt-1 max-w-xl text-sm text-ink-3">Tell us about your current process, the information involved and what a useful result would look like.</p>
      </div>
      <Link to={enquiryLink(slug)} className="btn btn-primary shrink-0">Send an enquiry<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </section>
  );
}

function Catalogue() {
  const groups = [...new Set(SERVICES.map((item) => item.category))];
  return (
    <>
      <Intro eyebrow="Consulting services" title="Practical systems. Clearer decisions." text="Specialist Excel, financial modelling, data automation and reporting services for teams that need more from their data and processes.">
        <Link to={enquiryLink()} className="btn btn-primary">Discuss a project</Link>
        <a href="#service-catalogue" className="btn btn-secondary">Explore services</a>
      </Intro>
      <div className="container-page space-y-14 py-10 sm:py-12">
        <section id="service-catalogue" aria-labelledby="catalogue-heading">
          <h2 id="catalogue-heading" className="text-2xl font-bold">Services for the work behind the numbers</h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-3">Each engagement starts with your process, source data and intended outcome. Scope, deliverables and technology are agreed before implementation.</p>
          {groups.map((group) => (
            <div key={group} className="mt-8">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-3">{group}</h3>
              <ServiceCards items={SERVICES.filter((item) => item.category === group)} />
            </div>
          ))}
        </section>
        <section aria-labelledby="delivery-heading">
          <h2 id="delivery-heading" className="text-2xl font-bold">How we deliver</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS.map(([title, text], i) => (
              <li key={title} className="border-t-2 border-accent pt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-3">Step {i + 1}</p>
                <h3 className="mt-1 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-ink-3">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <NextStep title="Have a project in mind?" />
      </div>
    </>
  );
}

function Detail({ service }: { service: Service }) {
  const related = SERVICES.filter((item) => item.category === service.category && item.slug !== service.slug).slice(0, 3);
  return (
    <>
      <Intro
        eyebrow={service.category}
        title={service.title}
        text={service.summary}
        crumbs={
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-ink-3">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li><Link className="text-link underline" to="/services">All services</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{service.title}</li>
            </ol>
          </nav>
        }
      >
        <Link to={enquiryLink(service.slug)} className="btn btn-primary">Discuss this service</Link>
        <a href={mailto(`Enquiry: ${service.title}`)} className="btn btn-secondary"><Mail className="h-4 w-4" aria-hidden="true" />Email us</a>
      </Intro>
      <div className="container-page space-y-14 py-10 sm:py-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section aria-labelledby="how-heading">
            <h2 id="how-heading" className="text-2xl font-bold">How we help</h2>
            <p className="mt-4 text-ink-2">{service.detail}</p>
            <div className="mt-6 rounded-r-md border-l-4 border-accent bg-accent-tint p-4">
              <p className="text-sm font-semibold">What this delivers</p>
              <p className="mt-1 text-sm text-ink-2">{service.outcome}</p>
            </div>
          </section>
          <aside className="card card-pad self-start" aria-labelledby="deliverables-heading">
            <h2 id="deliverables-heading" className="font-semibold">Typical deliverables</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {service.deliverables.map((item) => (
                <li key={item} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </aside>
        </div>
        <section aria-labelledby="uses-heading">
          <h2 id="uses-heading" className="text-2xl font-bold">Common applications</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {service.useCases.map((item) => <li key={item} className="rounded-md border border-line bg-surface px-4 py-3 text-sm font-medium">{item}</li>)}
          </ul>
        </section>
        {related.length ? (
          <section aria-labelledby="related-heading">
            <h2 id="related-heading" className="mb-5 text-2xl font-bold">Related services</h2>
            <ServiceCards items={related} />
          </section>
        ) : null}
        <NextStep slug={service.slug} title="Let's scope the right solution" />
      </div>
    </>
  );
}

export default function ServicesPage({ slug }: { slug: string }) {
  const service = SERVICES.find((item) => item.slug === slug);
  return service ? <Detail service={service} /> : <Catalogue />;
}
