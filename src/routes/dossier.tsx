import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { IdCard, Search } from "lucide-react";
import { AircraftDossier } from "@/components/AircraftDossier";

export const Route = createFileRoute("/dossier")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = search["q"];
    return typeof q === "string" && q.trim() ? { q: q.trim().slice(0, 40) } : {};
  },
  head: () => ({
    meta: [
      { title: "Aircraft Dossier — Watchtower Command Center" },
      { name: "description", content: "One page per aircraft: identity, behaviour summary, where it spends its time, watchlist notes, antenna signal and earlier radar screenshots." },
      { property: "og:title", content: "Aircraft Dossier — Watchtower Command Center" },
      { property: "og:description", content: "Everything stored about one aircraft, pulled together from the summary records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DossierPage,
});

const EXAMPLES = ["N913KC", "N478CA", "N312PM", "AE06D9"];

function DossierPage() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(q ?? "");
  const go = (value: string) => {
    const v = value.trim();
    setText(v);
    navigate({ to: ".", search: v ? { q: v } : {} });
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold text-primary uppercase tracking-widest">
          <IdCard className="size-5" /> Aircraft Dossier
        </h1>
        <p className="text-sm text-muted-foreground max-w-3xl">
          Type a tail number or six-character address to see everything already stored about that aircraft in one place. Each block shows the date it was stored, so older figures are easy to spot.
        </p>
      </header>

      <section className="panel p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(text);
          }}
          className="flex gap-2"
        >
          <label htmlFor="dossier-q" className="sr-only">Tail number or address</label>
          <input
            id="dossier-q"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tail number or address, e.g. N913KC or A5DF05"
            className="flex-1 min-w-0 bg-input border border-border rounded-sm px-3 py-2 text-sm"
          />
          <button className="flex items-center gap-1 bg-primary text-primary-foreground rounded-sm px-4 text-xs uppercase tracking-widest shrink-0">
            <Search className="size-4" /> Open
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          Try:
          {EXAMPLES.map((e) => (
            <button key={e} onClick={() => go(e)} className="border border-border rounded-sm px-2 py-1 hover:border-accent text-foreground">
              {e}
            </button>
          ))}
        </div>
      </section>

      <AircraftDossier query={q ?? null} />
    </div>
  );
}
