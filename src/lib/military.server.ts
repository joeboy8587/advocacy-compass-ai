import { neonQuery } from "./neon.server";

// Read-only board of aircraft identified as military or tactical. Identification
// comes from three stored facts (address block, profile flag, tactical role) and
// is shown as a basis, never as a score or a finding.

const IN_BLOCK = `(upper(p.icao_hex) COLLATE "C" BETWEEN 'ADF7C8' AND 'AFFFFF')`;
const SCOPE = `(p.is_military IS TRUE OR ${IN_BLOCK} OR nullif(btrim(p.tactical_role), '') IS NOT NULL)`;

export type MilitaryGroup = "all" | "dod" | "flagged" | "tactical";
export type MilitaryWindow = "any" | "24h" | "7d";

export interface MilitaryRow {
  icao_hex: string;
  registration: string | null;
  owner: string | null;
  model: string | null;
  callsigns: string[];
  county: string | null;
  total_detections: number;
  first_seen: string | null;
  last_seen: string | null;
  min_altitude: number | null;
  avg_altitude: number | null;
  is_military: boolean;
  tactical_role: string | null;
}

export interface MilitaryStats {
  total: number;
  dod_block: number;
  flagged_outside_block: number;
  tactical: number;
  seen_24h: number;
  seen_7d: number;
  kern: number;
}

export async function fetchMilitaryStats(): Promise<MilitaryStats> {
  const rows = await neonQuery<Record<keyof MilitaryStats, number>>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE ${IN_BLOCK})::int AS dod_block,
            count(*) FILTER (WHERE p.is_military IS TRUE AND NOT ${IN_BLOCK})::int AS flagged_outside_block,
            count(*) FILTER (WHERE nullif(btrim(p.tactical_role), '') IS NOT NULL)::int AS tactical,
            count(*) FILTER (WHERE p.last_seen > now() - interval '24 hours')::int AS seen_24h,
            count(*) FILTER (WHERE p.last_seen > now() - interval '7 days')::int AS seen_7d,
            count(*) FILTER (WHERE p.primary_county = 'KERN')::int AS kern
       FROM aircraft_profiles p
      WHERE ${SCOPE}`,
  );
  return (
    rows[0] ?? { total: 0, dod_block: 0, flagged_outside_block: 0, tactical: 0, seen_24h: 0, seen_7d: 0, kern: 0 }
  );
}

export async function fetchMilitaryBoard(input: {
  group: MilitaryGroup;
  window: MilitaryWindow;
  kernOnly: boolean;
  search?: string | undefined;
}): Promise<MilitaryRow[]> {
  const where: string[] = [SCOPE];
  const params: unknown[] = [];
  if (input.group === "dod") where.push(IN_BLOCK);
  if (input.group === "flagged") where.push(`p.is_military IS TRUE AND NOT ${IN_BLOCK}`);
  if (input.group === "tactical") where.push(`nullif(btrim(p.tactical_role), '') IS NOT NULL`);
  if (input.window === "24h") where.push(`p.last_seen > now() - interval '24 hours'`);
  if (input.window === "7d") where.push(`p.last_seen > now() - interval '7 days'`);
  if (input.kernOnly) where.push(`p.primary_county = 'KERN'`);
  const term = input.search?.trim();
  if (term) {
    params.push(`%${term}%`);
    where.push(`(p.icao_hex ILIKE $1 OR p.observed_registration ILIKE $1 OR p.registered_owner ILIKE $1
                 OR p.aircraft_model ILIKE $1 OR p.tactical_role ILIKE $1
                 OR array_to_string(p.observed_callsigns, ' ') ILIKE $1)`);
  }
  return neonQuery<MilitaryRow>(
    `SELECT p.icao_hex,
            nullif(btrim(p.observed_registration), '') AS registration,
            p.registered_owner AS owner,
            p.aircraft_model AS model,
            coalesce(p.observed_callsigns[1:4], '{}') AS callsigns,
            p.primary_county AS county,
            coalesce(p.total_detections, 0)::int AS total_detections,
            p.first_seen::text AS first_seen,
            p.last_seen::text AS last_seen,
            p.min_altitude::int AS min_altitude,
            round(p.avg_altitude)::int AS avg_altitude,
            coalesce(p.is_military, false) AS is_military,
            nullif(btrim(p.tactical_role), '') AS tactical_role
       FROM aircraft_profiles p
      WHERE ${where.join(" AND ")}
      ORDER BY p.last_seen DESC NULLS LAST
      LIMIT 300`,
    params,
  );
}

export interface MilitarySighting {
  captured_at: string;
  callsign: string | null;
  altitude_ft: number | null;
  speed_kts: number | null;
  squawk: string | null;
  county: string | null;
  latitude: number | null;
  longitude: number | null;
  source_type: string | null;
}

export async function fetchMilitarySightings(icao: string): Promise<MilitarySighting[]> {
  return neonQuery<MilitarySighting>(
    `SELECT captured_at::text AS captured_at, nullif(btrim(callsign), '') AS callsign,
            altitude_ft::int AS altitude_ft, round(speed_kts)::int AS speed_kts, squawk, county,
            latitude::float8 AS latitude, longitude::float8 AS longitude, source_type
       FROM detections
      WHERE upper(icao_hex::text) = upper($1)
      ORDER BY captured_at DESC
      LIMIT 25`,
    [icao],
  );
}
