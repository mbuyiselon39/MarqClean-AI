import { useState } from "react";
import { Plus } from "lucide-react";

export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((item) => {
        const id = `faq-${item.q.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        const isOpen = open === item.q;
        return (
          <div key={item.q}>
            <h3>
              <button type="button" className="mc-faq-trigger flex w-full items-center justify-between gap-4 py-4 text-left text-base font-semibold" aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen(isOpen ? null : item.q)}>
                <span>{item.q}</span>
                <Plus className={`h-5 w-5 shrink-0 text-ink-3 transition-transform ${isOpen ? "rotate-45" : ""}`} aria-hidden="true" />
              </button>
            </h3>
            {isOpen ? <div id={id} className="pb-4 text-sm leading-relaxed text-ink-2"><p>{item.a}</p></div> : null}
          </div>
        );
      })}
    </div>
  );
}

export const HOME_FAQ = [
  { q: "Is MarqClean AI free?", a: "There is a Free plan at R0 with sample data and limited processing. Many browser tools, the Excel for Data Analysis course and the Excel Academy are free to use without an account. Paid plans raise the limits and add dashboards, saved projects and team features." },
  { q: "Do my files leave my browser?", a: "Files you clean or reconcile are processed on your device and are not uploaded. If you save a run to your account, we store file names, row counts and a result summary so you can see history and reports. Records you enter in the workspace, such as clients, invoices and tickets, are stored on our servers." },
  { q: "Which file types are supported?", a: "Cleaning and reconciliation accept CSV and Excel files. Bank statements can be PDF, TXT or CSV. Each tool shows the formats it accepts." },
  { q: "How large a file can I use?", a: "Files up to 100 MB can be opened in the browser, within your plan's row limit. Very large workbooks depend on your device's memory, so split them if processing is slow." },
  { q: "Does this replace Excel, Power Query or Power BI?", a: "No. MarqClean AI automates the repetitive cleaning, matching and reporting that usually happens before or after Excel." },
  { q: "What does the AI in MarqClean AI do?", a: "Cleaning and reconciliation use clear rules, validation and matching logic, not a generative model, so you can see why each change or match was made. Your data is not sent to an AI provider." },
  { q: "How do payments work?", a: "Paid plans are billed monthly in rand through PayFast. You can cancel at any time and keep access until the end of the period you have paid for." },
  { q: "Can you build something for our process?", a: "Yes. Use the custom automation enquiry to describe your current process and we will reply to arrange a discovery call." },
];
