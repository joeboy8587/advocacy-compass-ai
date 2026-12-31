import { neonQuery } from "./neon.server";
import { parseAircraftQuery, registrationVariants, type StoredRow } from "./aircraft-dossier";

// Read-only aircraft dossier assembled from the stored summary tables, so one
// lookup never scans the full sightings table. Nothing here scores, clears or
// condemns an aircraft: every block is a stored record shown with its date.

type Row = StoredRow;

export interface AircraftDossier {
  query: string;
  hex: string | null;
  found: boolean;
  profile: Row | null;
  semantic: Row | null;
  narrative: { full_text: string; created_at: string } | null;
  fingerprint: Row | null;
  watchlist: Row[];
  corridor: Row[];
  signal: Row | null;
  screenshots: Row[];
  stored: Record<string, Row | null>;
  storedEmpty: boolean;
}

const STORED_PARTS = ["base", "faa", "geo", "zones", "anom", "viol", "patterns"] as const;

async function safe<T>(p: Promise<T[]>): Promise<T[]> {
  try {
    return await p;
  } catch (e) {
    console.error("[dossier] read failed:", (e as Error).message);
    return [];
  }
}

async function resolveHex(regs: string[]): Promise<string | null> {
  const fromProfiles = await safe(
    neonQuery<{ hex: string }>(
      `SELECT upper(icao_hex) AS hex FROM aircraft_profiles
        WHERE upper(observed_registration) = ANY($1::text[])
        ORDER BY total_detections DESC NULLS LAST LIMIT 1`,
      [regs],
    ),
  );
  if (fromProfiles[0]?.hex) return fromProfiles[0].hex;
  const fromFaa = await safe(
    neonQuery<{ hex: string }>(
      `SELECT upper(mode_s_code_hex) AS hex FROM faa_master
        WHERE n_number = ANY($1::text[]) AND mode_s_code_hex IS NOT NULL LIMIT 1`,
      [regs],
    ),
  );
  if (fromFaa[0]?.hex) return fromFaa[0].hex.trim();
  const fromWatch = await safe(
    neonQuery<{ hex: string }>(
      `SELECT upper(icao24) AS hex FROM watchtower_tracked_aircraft WHERE upper(tail_number) = ANY($1::text[]) LIMIT 1`,
      [regs],
    ),
  );
  return fromWatch[0]?.hex ?? null;
}

export async function fetchAircraftDossier(raw: string): Promise<AircraftDossier> {
  const parsed = parseAircraftQuery(raw);
  const empty: AircraftDossier = {
    query: raw.trim(), hex: null, found: false, profile: null, semantic: null, narrative: null, fingerprint: null,
    watchlist: [], corridor: [], signal: null, screenshots: [], stored: {}, storedEmpty: true,
  };
  if (parsed.kind === "empty") return empty;

  const typedRegs = parsed.kind === "registration" ? parsed.registrations : [];
  const hex = parsed.kind === "hex" ? parsed.hex : await resolveHex(typedRegs);
  const hexes = hex ? [hex, hex.toLowerCase(), `~${hex}`] : [];

  const [profile, semantic, narrative, fingerprint, corridor, signal, ...stored] = await Promise.all([
    hex
      ? safe(
          neonQuery<Row>(
            `SELECT icao_hex, first_seen::text, last_seen::text, total_detections, avg_altitude, min_altitude, max_altitude,
                    primary_county, observed_registration, observed_callsigns, anomaly_reasons, ml_classification,
                    registered_owner, aircraft_model, is_military, tactical_role, profile_updated_at::text
               FROM aircraft_profiles WHERE icao_hex = ANY($1::text[]) ORDER BY total_detections DESC NULLS LAST LIMIT 1`,
            [hexes],
          ),
        )
      : Promise.resolve([] as Row[]),
    hex
      ? safe(
          neonQuery<Row>(
            `SELECT icao_hex, registration, registered_owner, aircraft_model, operator_flags, return_regularity, det_count,
                    first_seen::text, last_seen::text, loiter_pct, night_pct, top_counties, top_anomaly_types, top_violations,
                    is_military, is_kcso, is_shell, updated_at::text
               FROM aircraft_semantic_profiles WHERE icao_hex = ANY($1::text[]) LIMIT 1`,
            [hexes],
          ),
        )
      : Promise.resolve([] as Row[]),
    hex
      ? safe(
          neonQuery<{ full_text: string; created_at: string }>(
            `SELECT full_text, created_at::text FROM aircraft_embedding_text_cache
              WHERE icao_hex = ANY($1::text[]) AND full_text IS NOT NULL LIMIT 1`,
            [hexes],
          ),
        )
      : Promise.resolve([] as { full_text: string; created_at: string }[]),
    hex
      ? safe(
          neonQuery<Row>(
            `SELECT icao_hex, h3_top_cells, bbox, distance_stats, temporal_signature, coverage_pct,
                    source_detection_count, updated_at::text
               FROM aircraft_spatial_fingerprints WHERE icao_hex = ANY($1::text[])
              ORDER BY source_detection_count DESC NULLS LAST LIMIT 1`,
            [hexes],
          ),
        )
      : Promise.resolve([] as Row[]),
    hex
      ? safe(
          neonQuery<Row>(
            `SELECT registration, registered_owner, zone_name, zone_detections, network_role, pattern, min_altitude,
                    avg_altitude, first_seen::text, last_seen::text
               FROM corridor_aircraft WHERE upper(icao_hex) = $1`,
            [hex],
          ),
        )
      : Promise.resolve([] as Row[]),
    hex
      ? safe(neonQuery<Row>(`SELECT rssi, flight, last_seen::text FROM aircraft_rssi WHERE icao_hex = ANY($1::text[]) LIMIT 1`, [hexes]))
      : Promise.resolve([] as Row[]),
    ...STORED_PARTS.map((part) =>
      hex
        ? safe(neonQuery<Row>(`SELECT * FROM aircraft_dossier_${part} WHERE lower(icao_hex::text) = $1 LIMIT 1`, [hex.toLowerCase()]))
        : Promise.resolve([] as Row[]),
    ),
  ]);

  const regs = [
    ...new Set([
      ...typedRegs,
      ...registrationVariants(profile[0]?.["observed_registration"] as string | null),
      ...registrationVariants(semantic[0]?.["registration"] as string | null),
    ]),
  ];

  const [watchlist, screenshots] = await Promise.all([
    safe(
      neonQuery<Row>(
        `SELECT icao24, tail_number, callsign, description, is_active, created_at::text
           FROM watchtower_tracked_aircraft
          WHERE ($1::text IS NOT NULL AND upper(icao24) = $1) OR upper(tail_number) = ANY($2::text[])
          ORDER BY created_at DESC`,
        [hex, regs],
      ),
    ),
    regs.length
      ? safe(
          neonQuery<Row>(
            `SELECT id, source_file, registration, callsign, aircraft_type, altitude_ft, ground_speed_kts, location,
                    forensic_timestamp::text, forensic_timestamp_source, image_hash
               FROM flightradar24_vision_extracts WHERE upper(registration) = ANY($1::text[])
              ORDER BY forensic_timestamp DESC NULLS LAST LIMIT 25`,
            [regs],
          ),
        )
      : Promise.resolve([] as Row[]),
  ]);

  const storedMap: Record<string, Row | null> = {};
  STORED_PARTS.forEach((part, i) => {
    storedMap[part] = stored[i]?.[0] ?? null;
  });

  const found = !!(profile[0] || semantic[0] || narrative[0] || fingerprint[0] || watchlist.length || corridor.length || screenshots.length);
  return {
    query: raw.trim(),
    hex,
    found,
    profile: profile[0] ?? null,
    semantic: semantic[0] ?? null,
    narrative: narrative[0] ?? null,
    fingerprint: fingerprint[0] ?? null,
    watchlist,
    corridor,
    signal: signal[0] ?? null,
    screenshots,
    stored: storedMap,
    storedEmpty: Object.values(storedMap).every((v) => v == null),
  };
}
