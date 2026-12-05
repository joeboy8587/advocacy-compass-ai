import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plane, Search, X } from "lucide-react";
import { ExportBar } from "@/components/ExportBar";
import { LoadErrorPanel } from "@/components/LoadErrorPanel";
import { getMilitaryBoard, getMilitarySightings, getMilitaryStats } from "@/lib/military.functions";
import { BASIS_LABEL, militaryBases } from "@/lib/military";

export const Route = createFileRoute("/military")({
  head: () => ({
    meta: [
      { title: "Military & Tactical // Watchtower" },
      {
        name: "description",
        content: "Aircraft identified as military or tactical in Watchtower's records, with the basis for each identification.",
      },
      { property: "og:title", content: "Military & Tactical // Watchtower" },
      {
        property: "og:description",
        content: "Military and tactical aircraft seen in the monitored airspace, shown with how each was identified.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MilitaryPage,
  errorComponent: ({ error, reset }) => (
    <LoadErrorPanel error={error} reset={reset} title="The military board didn't load" />
  ),
});

type Group = "all" | "dod" | "flagged" | "tactical";
type Win = "any" | "24h" | "7d";

const GROUPS: Array<{ key: Group; label: string }> = [
  { key: "all", label: "All" },
  { key: "dod", label: "U.S. military address block" },
  { key: "flagged", label: "Flagged, outside the block" },
  { key: "tactical", label: "Tactical role noted" },
];
const WINDOWS: Array<{ key: Win; label: string }> = [
  { key: "24h", label: "Seen in 24 hours" },
  { key: "7d", label: "Seen in 7 days" },
  { key: "any", label: "Any time" },
];

function pacific(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

const chip = (on: boolean) =>
  `px-3 py-1.5 text-[11px] uppercase tracking-widest border rounded-sm ${
    on ? "bg-accent/20 border-accent text-accent" : "border-border text-muted-foreground hover:border-accent"
  }`;

function MilitaryPage() {
  const [group, setGroup] = useState<Group>("all");
  const [win, setWin] = useState<Win>("7d");
  const [kernOnly, setKernOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const stats = useQuery({ queryKey: ["military-stats"], queryFn: () => getMilitaryStats(), refetchInterval: 120_000 });
  const board = useQuery({
    queryKey: ["military-board", group, win, kernOnly, search],
    queryFn: () =>
      getMilitaryBoard({ data: { group, window: win, kernOnly, ...(search.trim() ? { search: search.trim() } : {}) } }),
    refetchInterval: 60_000,
  });
  const sightings = useQuery({
    queryKey: ["military-sightings", selected],
    queryFn: () => getMilitarySightings({ data: { icao: selected ?? "" } }),
    enabled: Boolean(selected),
  });

  const s = stats.data;
  const tiles: Array<{ label: string; value: number | undefined }> = [
    { label: "On the board", value: s?.total },
    { label: "Seen in 24 hours", value: s?.seen_24h },
    { label: "Seen in 7 days", value: s?.seen_7d },
    { label: "Mostly seen over Kern", value: s?.kern },
    { label: "In the military address block", value: s?.dod_block },
    { label: "Flagged, outside the block", value: s?.flagged_outside_block },
    { label: "Tactical role noted", value: s?.tactical },
  ];
  const selectedRow = board.data?.find((r) => r.icao_hex === selected);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="text-2xl neon-text-orange flex items-center gap-2">
          <Plane className="size-6" /> Military &amp; Tactical
        </h1>
        <p className="text-xs text-muted-foreground mt-1 max-w-3xl">
          Every aircraft our records identify as military or tactical, newest sighting first. Each row shows{" "}
          <span className="text-accent">why</span> it is on this board. Being listed is an identification, not a
          finding — judge each aircraft on what it did, the same as any other.
        </p>
        <div className="mt-3">
          <ExportBar
            rows={board.data as unknown as Array<Record<string, unknown>>}
            fileName="military-tactical"
            note="csv = rows shown · print = full page"
          />
        </div>
      </header>

      <section className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="panel p-3">
            <div className="text-xl neon-text-green font-mono">{t.value === undefined ? "…" : t.value.toLocaleString()}</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{t.label}</div>
          </div>
        ))}
      </section>

      <div className="no-print space-y-2">
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button key={g.key} type="button" onClick={() => setGroup(g.key)} className={chip(group === g.key)}>
              {g.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {WINDOWS.map((w) => (
            <button key={w.key} type="button" onClick={() => setWin(w.key)} className={chip(win === w.key)}>
              {w.label}
            </button>
          ))}
          <button type="button" onClick={() => setKernOnly((v) => !v)} className={chip(kernOnly)} aria-pressed={kernOnly}>
            Kern only
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search military and tactical aircraft"
            placeholder="Search by tail number, call sign, owner, model or address…"
            className="w-full bg-input/50 border border-border rounded-sm pl-10 pr-3 py-2 text-sm font-mono focus:border-accent outline-none"
          />
        </div>
      </div>

      {selected && (
        <section className="panel p-4" aria-label="Recent sightings">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-widest neon-text-green">
                Latest sightings — {selectedRow?.registration ?? selected}
              </div>
              <div className="text-[11px] text-muted-foreground mt-1">
                The 25 most recent positions we hold for this aircraft, in Pacific time.
              </div>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label="Close sightings" className="text-muted-foreground hover:text-accent">
              <X className="size-4" />
            </button>
          </div>
          {sightings.isLoading ? (
            <div className="text-xs text-muted-foreground mt-3">Loading sightings…</div>
          ) : sightings.isError ? (
            <div role="alert" className="text-xs text-destructive mt-3">The sightings didn't load. Close and try again.</div>
          ) : !sightings.data?.length ? (
            <div className="text-xs text-muted-foreground mt-3">No positions are held for this aircraft.</div>
          ) : (
            <div className="overflow-auto max-h-72 mt-3">
              <table className="w-full text-xs font-mono">
                <thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border">
                  <tr>
                    <th className="text-left p-2">When</th>
                    <th className="text-left p-2">Call sign</th>
                    <th className="text-right p-2">Height (ft)</th>
                    <th className="text-right p-2">Speed (kt)</th>
                    <th className="text-left p-2">Squawk</th>
                    <th className="text-left p-2">County</th>
                    <th className="text-left p-2">Position</th>
                    <th className="text-left p-2">Heard by</th>
                  </tr>
                </thead>
                <tbody>
                  {sightings.data.map((d) => (
                    <tr key={d.captured_at} className="border-b border-border/30">
                      <td className="p-2 whitespace-nowrap">{pacific(d.captured_at)}</td>
                      <td className="p-2">{d.callsign ?? "—"}</td>
                      <td className="p-2 text-right">{d.altitude_ft?.toLocaleString() ?? "—"}</td>
                      <td className="p-2 text-right">{d.speed_kts ?? "—"}</td>
                      <td className="p-2">{d.squawk ?? "—"}</td>
                      <td className="p-2">{d.county ?? "—"}</td>
                      <td className="p-2 whitespace-nowrap">
                        {d.latitude != null && d.longitude != null ? `${d.latitude.toFixed(4)}, ${d.longitude.toFixed(4)}` : "—"}
                      </td>
                      <td className="p-2">{d.source_type === "FIRST_PARTY_RTL_SDR" ? "Our antenna" : "Shared feed"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="panel">
        <div className="overflow-auto max-h-[70vh]">
          <table className="w-full text-xs font-mono">
            <thead className="text-[10px] uppercase tracking-widest text-muted-foreground border-b border-border sticky top-0 bg-card">
              <tr>
                <th className="text-left p-2">Last seen</th>
                <th className="text-left p-2">Aircraft</th>
                <th className="text-left p-2">Owner / model</th>
                <th className="text-left p-2">Why it is listed</th>
                <th className="text-left p-2">Call signs</th>
                <th className="text-left p-2">Mostly over</th>
                <th className="text-right p-2">Sightings</th>
                <th className="text-right p-2">Lowest (ft)</th>
              </tr>
            </thead>
            <tbody>
              {board.isLoading ? (
                <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">Loading aircraft…</td></tr>
              ) : board.isError ? (
                <tr><td colSpan={8} role="alert" className="p-6 text-center text-destructive">The list didn't load. It retries automatically in a minute.</td></tr>
              ) : !board.data?.length ? (
                <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No aircraft match these filters. Try "Any time" or clear the search.</td></tr>
              ) : (
                board.data.map((r) => (
                  <tr
                    key={r.icao_hex}
                    className={`border-b border-border/30 hover:bg-sidebar-accent/30 ${selected === r.icao_hex ? "bg-sidebar-accent/40" : ""}`}
                  >
                    <td className="p-2 whitespace-nowrap">{pacific(r.last_seen)}</td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => setSelected(r.icao_hex)}
                        className="text-left underline decoration-dotted underline-offset-2 hover:text-accent"
                        aria-label={`Show latest sightings for ${r.registration ?? r.icao_hex}`}
                      >
                        <span className="neon-text-orange">{r.registration ?? "No tail number"}</span>
                      </button>
                      <div className="text-[10px] text-muted-foreground">{r.icao_hex}</div>
                    </td>
                    <td className="p-2">
                      <div>{r.owner ?? "Owner not on record"}</div>
                      <div className="text-[10px] text-muted-foreground">{r.model ?? ""}</div>
                    </td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        {militaryBases(r).map((b) => (
                          <span key={b} className="px-1.5 py-0.5 border border-border rounded-sm text-[10px]">
                            {BASIS_LABEL[b]}
                          </span>
                        ))}
                      </div>
                      {r.tactical_role && <div className="text-[10px] text-muted-foreground mt-1">{r.tactical_role}</div>}
                    </td>
                    <td className="p-2">{r.callsigns.length ? r.callsigns.join(", ") : "—"}</td>
                    <td className="p-2">{r.county ?? "—"}</td>
                    <td className="p-2 text-right">{r.total_detections.toLocaleString()}</td>
                    <td className="p-2 text-right">{r.min_altitude?.toLocaleString() ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="p-2 text-[10px] text-muted-foreground border-t border-border">
          Showing up to 300 aircraft. Heights are as broadcast and can read below zero near the ground.
        </div>
      </section>
    </div>
  );
}
