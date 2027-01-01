import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArchiveRestore, Search } from "lucide-react";
import { ExportBar } from "@/components/ExportBar";
import { LoadErrorPanel } from "@/components/LoadErrorPanel";
import { getSetAsideRows, getSetAsideSummary } from "@/lib/set-aside.functions";

export const Route = createFileRoute("/set-aside")({
  head: () => ({
    meta: [
      { title: "Set-Aside Records // Watchtower" },
      {
        name: "description",
        content: "Violation labels an earlier cleanup moved out of the live record, kept visible for human review.",
      },
      { property: "og:title", content: "Set-Aside Records // Watchtower" },
      {
        property: "og:description",
        content: "Outside-agency and non-standard transponder records that were set aside, shown read-only for review.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SetAsidePage,
  errorComponent: ({ error, reset }) => (
    <LoadErrorPanel error={error} reset={reset} title="The set-aside records didn't load" />
  ),
});

type Kind = "outside" | "nonstandard";

const KINDS: Array<{ key: Kind; label: string; groupTitle: string; why: string }> = [
  {
    key: "outside",
    label: "Outside-agency flights",
    groupTitle: "By registered owner",
    why: "These labels came from Kern County Sheriff air-unit policy rules being applied to aircraft the registry does not show as Kern County Sheriff. A cleanup on October 13 moved the labels here. The owners include other sheriff's offices and also private companies — check the owner list rather than assuming every one is another agency.",
  },
  {
    key: "nonstandard",
    label: "Non-standard transponders",
    groupTitle: "By aircraft address",
    why: "These labels were raised against transponder addresses that do not match a U.S. registration, many with no tail number or owner on record. A cleanup on October 14 moved the labels here. An unmatched address is unexplained, not explained away.",
  },
];

function pacific(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

const chip = (on: boolean) =>
  `px-3 py-1.5 text-[11px] border rounded-sm text-left ${
    on ? "bg-accent/20 border-accent text-accent" : "border-border text-muted-foreground hover:border-accent"
  }`;

function SetAsidePage() {
  const [kind, setKind] = useState<Kind>("outside");
  const [group, setGroup] = useState("");
  const [rule, setRule] = useState("");
  const [search, setSearch] = useState("");
  const meta = KINDS.find((k) => k.key === kind) ?? KINDS[0];

  const summary = useQuery({ queryKey: ["set-aside-summary", kind], queryFn: () => getSetAsideSummary({ data: { kind } }) });
  const rows = useQuery({
    queryKey: ["set-aside-rows", kind, group, rule, search],
    queryFn: () =>
      getSetAsideRows({
        data: {
          kind,
          ...(group ? { group } : {}),
          ...(rule ? { rule } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      }),
  });

  const pick = (k: Kind) => {
    setKind(k);
    setGroup("");
    setRule("");
    setSearch("");
  };
  const s = summary.data;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="text-2xl neon-text-orange flex items-center gap-2">
          <ArchiveRestore className="size-6" /> Set-Aside Records
        </h1>
        <p className="text-xs text-muted-foreground mt-1 max-w-3xl">
          Violation labels that an earlier cleanup moved out of the live record. They are shown here in full so nothing
          is hidden from review. They are <span className="text-accent">not counted</span> in violation totals, scores
          or case files, and this page changes nothing.
        </p>
        <div className="mt-3">
          <ExportBar
            rows={rows.data as unknown as Array<Record<string, unknown>>}
            fileName={`set-aside-${kind}`}
            note="csv = rows shown · print = full page"
          />
        </div>
      </header>

      <div className="no-print flex flex-wrap gap-2" role="tablist" aria-label="Set-aside group">
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            role="tab"
            aria-selected={kind === k.key}
            onClick={() => pick(k.key)}
            className={`px-3 py-1.5 text-[11px] uppercase tracking-widest border rounded-sm ${
              kind === k.key ? "bg-accent/20 border-accent text-accent" : "border-border text-muted-foreground hover:border-accent"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <section className="panel p-4 space-y-3">
        <div className="text-xs uppercase tracking-widest neon-text-green">Why these were set aside</div>
        <p className="text-xs text-muted-foreground max-w-3xl">{meta?.why}</p>
        {summary.isError ? (
          <div role="alert" className="text-xs text-destructive">The totals didn't load. Refresh the page to try again.</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: "Labels set aside", value: s ? s.records.toLocaleString() : "…" },
              { label: "Aircraft", value: s ? s.aircraft.toLocaleString() : "…" },
              { label: "Earliest", value: s ? pacific(s.first_at) : "…" },
              { label: "Latest", value: s ? pacific(s.last_at) : "…" },
            ].map((t) => (
              <div key={t.label} className="border border-border rounded-sm p-3">
                <div className="text-sm neon-text-green font-mono">{t.value}</div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{t.label}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel p-4 space-y-2">
        <div className="text-xs uppercase tracking-widest neon-text-green">{meta?.groupTitle}</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setGroup("")} className={chip(group === "")}>All</button>
          {s?.groups.map((g) => (
            <button key={g.key} type="button" onClick={() => setGroup(g.key)} className={chip(group === g.key)}>
              {g.label} <span className="ml-1 text-foreground">{g.records.toLocaleString()}</span>
              {kind === "outside" && <span className="ml-1 opacity-60">· {g.aircraft} ac</span>}
            </button>
          ))}
        </div>
        <div className="text-xs uppercase tracking-widest neon-text-green pt-2">By rule applied</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRule("")} className={chip(rule === "")}>All</button>
          {s?.rules.map((r) => (
            <button key={r.rule} type="button" onClick={() => setRule(r.rule)} className={`${chip(rule === r.rule)} font-mono`}>
              {r.rule} <span className="ml-1 text-foreground">{r.records.toLocaleString()}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="no-print relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search set-aside records"
          placeholder="Search by tail number, owner or address…"
          className="w-full bg-input/50 border border-border rounded-sm pl-10 pr-3 py-2 text-sm font-mono focus:border-accent outline-none"
        />
      </div>

      <section className="panel">
        <div className="overflow-auto max-h-[70vh]">
          <table className="w-full text-xs font-mono">
            <thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border sticky top-0 bg-card">
              <tr>
                <th className="text-left p-2">When</th>
                <th className="text-left p-2">Aircraft</th>
                <th className="text-left p-2">Owner on the label</th>
                <th className="text-left p-2">Rule applied</th>
                <th className="text-right p-2">Height (ft)</th>
                <th className="text-left p-2">Position</th>
                <th className="text-left p-2">Original sighting</th>
              </tr>
            </thead>
            <tbody>
              {rows.isLoading ? (
                <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Loading records…</td></tr>
              ) : rows.isError ? (
                <tr><td colSpan={7} role="alert" className="p-6 text-center text-destructive">The records didn't load. Refresh the page to try again.</td></tr>
              ) : !rows.data?.length ? (
                <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No set-aside records match these filters.</td></tr>
              ) : (
                rows.data.map((v, i) => (
                  <tr key={`${v.detection_id}-${v.rule_violated}-${i}`} className="border-b border-border/30 hover:bg-sidebar-accent/30">
                    <td className="p-2 whitespace-nowrap">{pacific(v.captured_at)}</td>
                    <td className="p-2">
                      <div className="neon-text-orange">{v.registration ?? "No tail number"}</div>
                      <div className="text-[10px] text-muted-foreground">{v.icao_hex}</div>
                    </td>
                    <td className="p-2">{v.owner_name ?? "No owner on record"}</td>
                    <td className="p-2">
                      <div>{v.rule_violated ?? "—"}</div>
                      <div className="text-[10px] text-muted-foreground">{v.statute_reference ?? ""}</div>
                    </td>
                    <td className="p-2 text-right">{v.altitude_ft?.toLocaleString() ?? "—"}</td>
                    <td className="p-2 whitespace-nowrap">
                      {v.latitude != null && v.longitude != null ? `${v.latitude.toFixed(4)}, ${v.longitude.toFixed(4)}` : "—"}
                    </td>
                    <td className="p-2">
                      {v.sighting_still_live ? (
                        <span className="text-accent">Still in live sightings</span>
                      ) : (
                        <span className="text-destructive">Not found in live sightings</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="p-2 text-[10px] text-muted-foreground border-t border-border">
          Showing the 300 most recent matching records. Use the filters or search to reach older ones.
        </div>
      </section>
    </div>
  );
}
