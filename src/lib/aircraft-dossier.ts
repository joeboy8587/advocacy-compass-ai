// Client-safe helpers for the Aircraft Dossier.

export type AircraftQuery =
  | { kind: "hex"; hex: string }
  | { kind: "registration"; registrations: string[] }
  | { kind: "empty" };

/**
 * Reads what the investigator typed. A US tail number (N + digit) is always a
 * registration; six hex characters are a transponder address; anything else is
 * tried as a registration with and without the leading N.
 */
export function parseAircraftQuery(raw: string): AircraftQuery {
  const q = raw.trim().toUpperCase().replace(/[\s-]/g, "").replace(/^~/, "");
  if (!q) return { kind: "empty" };
  if (/^N[0-9][A-Z0-9]{0,4}$/.test(q)) return { kind: "registration", registrations: [q, q.slice(1)] };
  if (/^[0-9A-F]{6}$/.test(q)) return { kind: "hex", hex: q };
  return { kind: "registration", registrations: /^[0-9]/.test(q) ? [`N${q}`, q] : [q] };
}

/** Every spelling one registration is stored under across the tables. */
export function registrationVariants(reg: string | null | undefined): string[] {
  const r = (reg ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
  if (!r) return [];
  if (/^N[0-9]/.test(r)) return [r, r.slice(1)];
  if (/^[0-9]/.test(r)) return [`N${r}`, r];
  return [r];
}

export type CountItem = { k: string; n: number };

/** Summary tables store ranked lists as [{k, n}]; anything else is ignored. */
export function countItems(value: unknown): CountItem[] {
  if (!Array.isArray(value)) return [];
  const out: CountItem[] = [];
  for (const v of value) {
    if (v && typeof v === "object" && "k" in v) {
      const o = v as { k: unknown; n?: unknown };
      out.push({ k: String(o.k), n: Number(o.n ?? 0) });
    }
  }
  return out;
}

/** How many days old a stored summary is, so stale figures are labelled. */
export function ageInDays(iso: string | null | undefined, now: Date = new Date()): number | null {
  if (!iso) return null;
  // Postgres prints "2026-09-13 03:58:41+00"; browsers need "T" and a full offset.
  const t = Date.parse(iso.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}

/** Pacific-time display for a stored timestamp; blank when it cannot be read. */
export function pacific(iso: string | null | undefined, withTime = true): string {
  if (!iso) return "—";
  const t = Date.parse(iso.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  if (Number.isNaN(t)) return iso;
  return new Date(t).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric", month: "short", day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** Plain stored values, as they cross from the server to the page. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type StoredRow = { [key: string]: Json };
