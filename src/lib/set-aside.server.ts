import { neonQuery } from "./neon.server";

// Read-only window onto violation labels that an earlier cleanup moved out of the
// live table. Nothing here is written back: these rows stay out of violation
// totals, scores and investigator memory until a human review decides otherwise.

export type SetAsideKind = "outside" | "nonstandard";

const TABLES: Record<SetAsideKind, string> = {
  outside: "archive.violation_classifications_kcso_scope_bak_20261013",
  nonstandard: "archive.violation_classifications_phantom_hex_bak_20261014",
};

export interface SetAsideSummary {
  records: number;
  aircraft: number;
  first_at: string | null;
  last_at: string | null;
  groups: Array<{ key: string; label: string; records: number; aircraft: number }>;
  rules: Array<{ rule: string; records: number }>;
}

export async function fetchSetAsideSummary(kind: SetAsideKind): Promise<SetAsideSummary> {
  const t = TABLES[kind];
  const groupSql =
    kind === "outside"
      ? `SELECT coalesce(nullif(btrim(owner_name), ''), 'No owner on record') AS key,
                coalesce(nullif(btrim(owner_name), ''), 'No owner on record') AS label,
                count(*)::int AS records, count(DISTINCT icao_hex)::int AS aircraft
           FROM ${t} GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 40`
      : `SELECT icao_hex AS key,
                coalesce(max(nullif(btrim(registration), '')), icao_hex) AS label,
                count(*)::int AS records, 1 AS aircraft
           FROM ${t} GROUP BY icao_hex ORDER BY 3 DESC LIMIT 40`;
  const [totals, groups, rules] = await Promise.all([
    neonQuery<{ records: number; aircraft: number; first_at: string | null; last_at: string | null }>(
      `SELECT count(*)::int AS records, count(DISTINCT icao_hex)::int AS aircraft,
              min(captured_at)::text AS first_at, max(captured_at)::text AS last_at FROM ${t}`,
    ),
    neonQuery<{ key: string; label: string; records: number; aircraft: number }>(groupSql),
    neonQuery<{ rule: string; records: number }>(
      `SELECT rule_violated AS rule, count(*)::int AS records FROM ${t} GROUP BY 1 ORDER BY 2 DESC LIMIT 20`,
    ),
  ]);
  const top = totals[0];
  return {
    records: top?.records ?? 0,
    aircraft: top?.aircraft ?? 0,
    first_at: top?.first_at ?? null,
    last_at: top?.last_at ?? null,
    groups,
    rules,
  };
}

export interface SetAsideRow {
  detection_id: string;
  captured_at: string;
  icao_hex: string | null;
  registration: string | null;
  owner_name: string | null;
  rule_violated: string | null;
  statute_reference: string | null;
  altitude_ft: number | null;
  speed_kts: number | null;
  latitude: number | null;
  longitude: number | null;
  description: string | null;
  sha256_hash: string | null;
  sighting_still_live: boolean;
}

export async function fetchSetAsideRows(input: {
  kind: SetAsideKind;
  group?: string | undefined;
  rule?: string | undefined;
  search?: string | undefined;
}): Promise<SetAsideRow[]> {
  const t = TABLES[input.kind];
  const where: string[] = ["true"];
  const params: unknown[] = [];
  if (input.group) {
    params.push(input.group);
    where.push(
      input.kind === "outside"
        ? `coalesce(nullif(btrim(v.owner_name), ''), 'No owner on record') = $${params.length}`
        : `v.icao_hex = $${params.length}`,
    );
  }
  if (input.rule) {
    params.push(input.rule);
    where.push(`v.rule_violated = $${params.length}`);
  }
  const term = input.search?.trim();
  if (term) {
    params.push(`%${term}%`);
    where.push(
      `(v.icao_hex ILIKE $${params.length} OR v.registration ILIKE $${params.length} OR v.owner_name ILIKE $${params.length})`,
    );
  }
  return neonQuery<SetAsideRow>(
    `SELECT v.detection_id::text AS detection_id, v.captured_at::text AS captured_at, v.icao_hex,
            nullif(btrim(v.registration), '') AS registration, v.owner_name, v.rule_violated,
            v.statute_reference, v.altitude_ft::int AS altitude_ft, round(v.speed_kts)::int AS speed_kts,
            v.latitude::float8 AS latitude, v.longitude::float8 AS longitude, v.description, v.sha256_hash,
            EXISTS (SELECT 1 FROM detections d WHERE d.id = v.detection_id) AS sighting_still_live
       FROM (SELECT * FROM ${t} v WHERE ${where.join(" AND ")} ORDER BY v.captured_at DESC LIMIT 300) v
      ORDER BY v.captured_at DESC`,
    params,
  );
}
