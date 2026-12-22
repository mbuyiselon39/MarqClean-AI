import { useEffect, useState } from "react";
import { Download, ShoppingCart } from "lucide-react";
import { TEMPLATES, type TemplateInfo } from "../../shared/templates";
import { api, errorMessage, postToGateway } from "../lib/api";
import { money } from "../lib/format";
import { navigate, scrollToAnchor, useLocation } from "../lib/router";
import { useSession } from "../lib/session";
import { Intro } from "../site/MarketingLayout";
import { Badge, Notice, useApi } from "../ui/kit";

type Listing = { slug: string; priceCents: number; active: boolean; owned: boolean };

export function TemplateGrid({ items = TEMPLATES }: { items?: TemplateInfo[] }) {
  const { user } = useSession();
  const { data } = useApi<{ items: Listing[] }>("/templates");
  const [error, setError] = useState("");
  const [buying, setBuying] = useState("");

  const buy = async (slug: string) => {
    if (!user) {
      navigate(`/signup?next=${encodeURIComponent(`/templates#${slug}`)}`);
      return;
    }
    setBuying(slug);
    setError("");
    try {
      postToGateway(await api<{ action: string; fields: Record<string, string> }>("/billing/purchase", { method: "POST", body: { slug } }));
    } catch (e) {
      setError(errorMessage(e));
      setBuying("");
    }
  };

  return (
    <div className="space-y-4">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((t) => {
          const listing = data?.items.find((i) => i.slug === t.slug);
          if (listing && !listing.active) return null;
          const price = listing?.priceCents ?? 0;
          const locked = price > 0 && !listing?.owned;
          return (
            <li key={t.slug} id={t.slug} className="card flex flex-col p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="blue">{t.category}</Badge>
                {price > 0 ? <Badge tone="amber">{listing?.owned ? "Purchased" : money(price / 100)}</Badge> : <Badge tone="green">Free</Badge>}
              </div>
              <h3 className="mt-3 text-lg font-semibold">{t.name}</h3>
              <p className="mt-1 text-sm text-ink-2">{t.summary}</p>
              <p className="mt-3 text-xs text-ink-3"><span className="font-semibold">Sheets:</span> {t.sheets.join(", ")}</p>
              <ul className="mt-2 flex flex-1 flex-wrap content-start gap-1.5">
                {t.features.map((f) => <li key={f} className="badge">{f}</li>)}
              </ul>
              <div className="mt-4">
                {locked ? (
                  <button type="button" className="btn btn-primary" onClick={() => void buy(t.slug)} disabled={buying === t.slug}>
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    {buying === t.slug ? "Opening PayFast" : `Buy for ${money(price / 100)}`}
                  </button>
                ) : (
                  <a className="btn btn-primary" href={`/api/templates/${t.slug}/download`} download={`marqclean-${t.slug}.xlsx`}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download Excel
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function Templates() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) scrollToAnchor(hash.slice(1));
  }, [hash]);
  return (
    <>
      <Intro eyebrow="Excel templates" title="Trackers and reports with working formulas" text="Download a workbook, replace the example rows with your own and keep going. Each one explains how to use it on the first sheet." />
      <div className="container-page py-12">
        <TemplateGrid />
      </div>
    </>
  );
}
