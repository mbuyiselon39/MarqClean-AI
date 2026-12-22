import type { ReactNode } from "react";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main-content" className="flex-1 pt-16">{children}</main>
      <SiteFooter />
    </div>
  );
}

/** Standard page intro for secondary pages. `crumbs` sits above the eyebrow. */
export function Intro({ eyebrow, title, text, crumbs, children }: { eyebrow?: string; title: string; text?: string; crumbs?: ReactNode; children?: ReactNode }) {
  return (
    <section className="border-b border-line bg-surface">
      <div className="container-page py-10 sm:py-12">
        {crumbs}
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="mt-3 max-w-3xl text-3xl font-bold sm:text-4xl">{title}</h1>
        {text ? <p className="lead mt-4 max-w-2xl">{text}</p> : null}
        {children ? <div className="mt-6 flex flex-wrap gap-3">{children}</div> : null}
      </div>
    </section>
  );
}
