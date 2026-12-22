import Logo from "../ui/Logo";
import { Link } from "../lib/router";
import { SOLUTION_LINKS } from "./nav";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "Product",
    links: [
      ["Data cleaning", "/data-cleaner"],
      ["Reconciliation Hub", "/reconciliation-hub"],
      ["Excel automation", "/excel-automation"],
      ["Data Toolbox", "/data-toolbox"],
      ["Excel templates", "/templates"],
      ["Pricing", "/pricing"],
    ],
  },
  { title: "Solutions", links: SOLUTION_LINKS.map((l) => [l.label, l.path]) },
  {
    title: "Resources",
    links: [
      ["Data health check", "/health-check"],
      ["Savings calculator", "/savings-calculator"],
      ["Free tools", "/tools"],
      ["Excel for Data Analysis", "/excel-learning"],
      ["Formula cheat sheet", "/excel-learning/formula-cheat-sheet"],
      ["Excel Academy", "/excel-academy"],
      ["Consulting services", "/services"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Contact and support", "/contact"],
      ["Accessibility", "/accessibility"],
      ["Privacy policy", "/privacy"],
      ["Terms of service", "/terms"],
      ["Cookie policy", "/cookies"],
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className="no-print border-t border-line bg-navy text-slate-300" aria-labelledby="footer-heading">
      <div className="container-page py-12">
        <h2 id="footer-heading" className="sr-only">Site links</h2>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="col-span-2 lg:col-span-1">
            <Logo className="!text-white" />
            <p className="mt-4 text-sm font-semibold text-white">Your Business Operations, Simplified.</p>
            <p className="mt-2 text-sm text-slate-400">Clean Data. Smarter Workflows. Better Decisions.</p>
            <p className="mt-4 text-xs text-slate-400">Built in South Africa. Designed with POPIA and GDPR principles in mind.</p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{column.title}</h3>
              <ul className="mt-3 space-y-2">
                {column.links.map(([label, path]) => (
                  <li key={path}>
                    <Link to={path} className="text-sm text-slate-300 hover:text-white">{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-6 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} MarqClean AI. All rights reserved.</p>
          <p>
            A product of{" "}
            <a href="https://www.vertexsg.co.za" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Vertex Stream Technologies</a>
            {" "}· Johannesburg, South Africa
          </p>
        </div>
      </div>
    </footer>
  );
}
