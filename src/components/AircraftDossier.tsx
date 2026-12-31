import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Camera, Eye, FileText, Loader2, MapPin, Plane, Radio, Route as RouteIcon, Clock } from "lucide-react";
import { getAircraftDossier } from "@/lib/aircraft-dossier.functions";
import { ageInDays, countItems, pacific } from "@/lib/aircraft-dossier";

type Row = Record<string, unknown>;

const str = (v: unknown): string | null => (v == null || v === "" ? null : String(v));
const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const fmt = (v: unknown, unit = ""): string => {
  const n = num(v);
  return n == null ? "—" : `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}${unit}`;
};
const obj = (v: unknown): Row => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});

function AsOf({ iso }: { iso: unknown }) {
  const s = str(iso);
  const age = ageInDays(s);
  if (!s) return null;
  return (
    <span className={`text-[10px] normal-case tracking-normal ${age != null && age > 30 ? "neon-text-orange" : "text-muted-foreground"}`}>
      stored {pacific(s, false)}
      {age != null && age > 30 ? ` · ${age} days old` : ""}
    </span>
  );
}

function Block({ icon, title, asOf, children }: { icon: React.ReactNode; title: string; asOf?: unknown; children: React.ReactNode }) {
  return (
    <section className="panel p-4 space-y-3">
      <h3 className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-primary">
        {icon} {title} <AsOf iso={asOf} />
      </h3>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-sm text-foreground break-words">{value}</div>
    </div>
  );
}

function Ranked({ label, value }: { label: string; value: unknown }) {
  const items = countItems(value).slice(0, 8);
  if (!items.length) return null;
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <li key={i.k} className="border border-border rounded-sm px-2 py-0.5 text-xs">
            {i.k.replace(/_/g, " ")} <span className="text-muted-foreground">· {i.n.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HourBars({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours);
  return (
    <div>
      <div className="flex items-end gap-px h-16" role="img" aria-label="Sightings by hour of day, Pacific daylight time">
        {hours.map((n, h) => (
          <div key={h} className="flex-1 bg-accent/70 rounded-t-[1px]" style={{ height: `${Math.max(2, (n / max) * 100)}%` }} title={`${h}:00 — ${n.toLocaleString("en-US")} sightings`} />
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
        <span>midnight</span>
        <span>6am</span>
        <span>noon</span>
        <span>6pm</span>
        <span>11pm</span>
      </div>
    </div>
  );
}

export function AircraftDossier({ query }: { query: string | null }) {
  const fn = useServerFn(getAircraftDossier);
  const [showText, setShowText] = useState(false);
  const q = (query ?? "").trim();
  const res = useQuery({
    queryKey: ["aircraft-dossier", q.toUpperCase()],
    queryFn: () => fn({ data: { q } }),
    enabled: !!q,
    staleTime: 5 * 60_000,
  });

  if (!q) return null;
  if (res.isLoading) {
    return (
      <div className="panel p-4 text-xs text-muted-foreground inline-flex items-center gap-2">
        <Loader2 className="size-3 animate-spin" /> Pulling the stored records for {q.toUpperCase()}…
      </div>
    );
  }
  if (res.isError) {
    return (
      <div role="alert" className="panel p-4 text-xs text-destructive">
        The dossier could not be loaded: {(res.error as Error).message}
      </div>
    );
  }
  const d = res.data;
  if (!d) return null;
  if (!d.found) {
    return (
      <div className="panel p-4 text-sm text-muted-foreground" data-testid="dossier-empty">
        No stored records for <span className="text-foreground">{q.toUpperCase()}</span>
        {d.hex ? ` (address ${d.hex})` : ""}. Check the tail number or six-character address and try again.
      </div>
    );
  }

  const p = d.profile ?? {};
  const s = d.semantic ?? {};
  const fp = d.fingerprint ?? {};
  const dist = obj(fp["distance_stats"]);
  const home = obj(dist["home_base"]);
  const time = obj(fp["temporal_signature"]);
  const hoursRaw = time["hour_local_pdt"];
  const hours = Array.isArray(hoursRaw) && hoursRaw.length === 24 ? hoursRaw.map((n) => Number(n) || 0) : null;
  const cells = Array.isArray(fp["h3_top_cells"]) ? (fp["h3_top_cells"] as Row[]).slice(0, 5) : [];
  const flags = obj(s["operator_flags"]);
  const reg = str(p["observed_registration"]) ?? str(s["registration"]);
  const owner = str(p["registered_owner"]) ?? str(s["registered_owner"]);
  const reasons = Array.isArray(p["anomaly_reasons"]) ? (p["anomaly_reasons"] as unknown[]).map(String) : [];
  const labels = [
    p["is_military"] === true || s["is_military"] === true ? "Military (stored label)" : null,
    s["is_kcso"] === true ? "Kern Sheriff (stored label)" : null,
    s["is_shell"] === true ? "Shell-network link (stored label)" : null,
    str(p["tactical_role"]),
  ].filter((x): x is string => !!x);

  return (
    <div className="space-y-4" data-testid="aircraft-dossier">
      <section className="panel p-4 space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Plane className="size-5 text-accent" /> {reg ?? "No registration on file"}
          </h2>
          <span className="text-xs text-muted-foreground">address {d.hex ?? "unknown"}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Fact label="Registered owner" value={owner ?? "—"} />
          <Fact label="Aircraft" value={str(p["aircraft_model"]) ?? "—"} />
          <Fact label="Most-seen county" value={str(p["primary_county"]) ?? "—"} />
          <Fact label="Sightings on record" value={fmt(p["total_detections"])} />
          <Fact label="First seen" value={pacific(str(p["first_seen"]))} />
          <Fact label="Last seen" value={pacific(str(p["last_seen"]))} />
          <Fact label="Lowest height" value={fmt(p["min_altitude"], " ft")} />
          <Fact label="Highest height" value={fmt(p["max_altitude"], " ft")} />
        </div>
        {labels.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {labels.map((l) => (
              <li key={l} className="border border-border rounded-sm px-2 py-0.5 text-xs">{l}</li>
            ))}
          </ul>
        )}
        {reasons.length > 0 && (
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Why the model flagged it</div>
            <ul className="flex flex-wrap gap-1.5">
              {reasons.map((r) => (
                <li key={r} className="border border-border rounded-sm px-2 py-0.5 text-xs">{r.replace(/_/g, " ")}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Owner, type and labels are stored records to weigh alongside behaviour. They neither clear nor condemn this aircraft.
        </p>
      </section>

      {d.watchlist.length > 0 && (
        <Block icon={<Eye className="size-4" />} title="On your watchlist">
          <ul className="space-y-2">
            {d.watchlist.map((w, i) => (
              <li key={i} className="text-sm">
                <p className="text-foreground">{str(w["description"]) ?? "No note recorded."}</p>
                <p className="text-[11px] text-muted-foreground">
                  Added {pacific(str(w["created_at"]), false)} · {w["is_active"] === false ? "inactive" : "active"}
                </p>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {d.semantic && (
        <Block icon={<RouteIcon className="size-4" />} title="Behaviour summary" asOf={s["updated_at"]}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Fact label="Night flying" value={fmt(s["night_pct"], "%")} />
            <Fact label="Loitering" value={fmt(s["loiter_pct"], "%")} />
            <Fact label="Sightings summarised" value={fmt(s["det_count"])} />
            <Fact label="Shell-network links" value={fmt(flags["shell_links"])} />
          </div>
          <Ranked label="Counties" value={s["top_counties"]} />
          <Ranked label="Anomaly types recorded" value={s["top_anomaly_types"]} />
          <Ranked label="Rule flags recorded" value={s["top_violations"]} />
        </Block>
      )}

      {d.fingerprint && (
        <Block icon={<MapPin className="size-4" />} title="Where it spends its time" asOf={fp["updated_at"]}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Fact
              label="Most-returned point"
              value={num(home["lat"]) != null && num(home["lon"]) != null ? `${num(home["lat"])!.toFixed(4)}, ${num(home["lon"])!.toFixed(4)}` : "—"}
            />
            <Fact label="Typical distance from it" value={fmt(dist["p50_km"], " km")} />
            <Fact label="95% of sightings within" value={fmt(dist["p95_km"], " km")} />
            <Fact label="Farthest" value={fmt(dist["max_km"], " km")} />
          </div>
          {cells.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Most-visited map cells (share of sightings)</div>
              <ul className="space-y-1">
                {cells.map((c) => {
                  const pct = num(c["pct"]) ?? 0;
                  return (
                    <li key={String(c["cell"])} className="grid grid-cols-[9rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs">
                      <span className="font-mono text-muted-foreground truncate">{String(c["cell"])}</span>
                      <span className="h-2 bg-muted rounded-sm overflow-hidden">
                        <span className="block h-full bg-accent" style={{ width: `${Math.min(100, pct)}%` }} />
                      </span>
                      <span className="text-right">{pct.toFixed(1)}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {hours && (
            <div>
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
                <Clock className="size-3" /> Hour of day (Pacific daylight time)
              </div>
              <HourBars hours={hours} />
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            Built from {fmt(fp["source_detection_count"])} positioned sightings. Hours use a fixed daylight-time offset, so winter flights read one hour late.
          </p>
        </Block>
      )}

      {d.corridor.length > 0 && (
        <Block icon={<RouteIcon className="size-4" />} title="Corridor record">
          <ul className="space-y-2">
            {d.corridor.map((c, i) => (
              <li key={i} className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Fact label="Zone" value={(str(c["zone_name"]) ?? "—").replace(/_/g, " ")} />
                <Fact label="Recorded role" value={(str(c["network_role"]) ?? "—").replace(/_/g, " ")} />
                <Fact label="Pattern" value={str(c["pattern"]) ?? "—"} />
                <Fact label="Sightings in zone" value={fmt(c["zone_detections"])} />
              </li>
            ))}
          </ul>
        </Block>
      )}

      {d.signal && (
        <Block icon={<Radio className="size-4" />} title="Heard by your own antenna" asOf={d.signal["last_seen"]}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Fact label="Signal strength" value={fmt(d.signal["rssi"], " dBFS")} />
            <Fact label="Last heard" value={pacific(str(d.signal["last_seen"]))} />
          </div>
        </Block>
      )}

      {d.screenshots.length > 0 && (
        <Block icon={<Camera className="size-4" />} title={`Earlier radar screenshots (${d.screenshots.length})`}>
          <ul className="divide-y divide-border">
            {d.screenshots.map((x) => (
              <li key={String(x["id"])} className="py-2 text-xs grid gap-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
                <span className="text-muted-foreground">
                  {str(x["forensic_timestamp"]) ?? "no time read"}
                  <span className="block text-[10px]">phone clock · {str(x["forensic_timestamp_source"]) ?? "source unknown"}</span>
                </span>
                <span className="min-w-0">
                  <span className="text-foreground">
                    {[str(x["aircraft_type"]), num(x["altitude_ft"]) != null ? `${fmt(x["altitude_ft"])} ft` : null, num(x["ground_speed_kts"]) != null ? `${fmt(x["ground_speed_kts"])} kts` : null]
                      .filter(Boolean)
                      .join(" · ") || "No readings extracted"}
                  </span>
                  <span className="block text-muted-foreground truncate">{str(x["location"]) ?? "location not read"}</span>
                  <span className="block text-[10px] text-muted-foreground truncate">{str(x["source_file"])}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">Times are the phone's own Pacific clock as stored; compare against sightings in UTC before linking.</p>
        </Block>
      )}

      {d.narrative && (
        <Block icon={<FileText className="size-4" />} title="Written dossier" asOf={d.narrative.created_at}>
          <button onClick={() => setShowText((v) => !v)} className="border border-border rounded-sm px-3 py-1.5 text-xs hover:border-accent">
            {showText ? "Hide the full text" : "Show the full text"}
          </button>
          {showText && <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{d.narrative.full_text}</p>}
        </Block>
      )}

      {d.storedEmpty && (
        <p className="text-[11px] text-muted-foreground">
          The seven stored dossier tables hold no rows for this aircraft at the moment, so this page reads the behaviour summary, location fingerprint, watchlist, corridor, antenna and screenshot records instead.
        </p>
      )}
    </div>
  );
}
