// Client-safe labels for why an aircraft appears on the Military & Tactical board.
// A label records the identification basis only; it is never a finding about conduct.

export type MilitaryBasis = "dod_block" | "profile_flag" | "tactical_role";

// 24-bit address range the ICAO allocation assigns to U.S. military aircraft.
const DOD_BLOCK_START = 0xadf7c8;
const DOD_BLOCK_END = 0xafffff;

export function inDodAddressBlock(hex: string | null | undefined): boolean {
  const clean = (hex ?? "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const n = Number.parseInt(clean, 16);
  return n >= DOD_BLOCK_START && n <= DOD_BLOCK_END;
}

export function militaryBases(input: {
  icao_hex: string | null;
  is_military: boolean | null;
  tactical_role: string | null;
}): MilitaryBasis[] {
  const out: MilitaryBasis[] = [];
  if (inDodAddressBlock(input.icao_hex)) out.push("dod_block");
  if (input.is_military) out.push("profile_flag");
  if (input.tactical_role?.trim()) out.push("tactical_role");
  return out;
}

export const BASIS_LABEL: Record<MilitaryBasis, string> = {
  dod_block: "U.S. military address block",
  profile_flag: "Flagged military in profile",
  tactical_role: "Tactical role noted",
};
