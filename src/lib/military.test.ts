import { describe, it } from "node:test";
import assert from "node:assert/strict";
const expect = (actual: unknown) => ({
  toBe: (expected: unknown) => assert.equal(actual, expected),
  toEqual: (expected: unknown) => assert.deepEqual(actual, expected),
});
import { inDodAddressBlock, militaryBases } from "./military";

describe("military identification basis", () => {
  it("recognises addresses inside the U.S. military block, in either letter case", () => {
    expect(inDodAddressBlock("AE4D58")).toBe(true);
    expect(inDodAddressBlock("ae4d58")).toBe(true);
    expect(inDodAddressBlock("ADF7C8")).toBe(true);
    expect(inDodAddressBlock("AFFFFF")).toBe(true);
  });

  it("does not place civil or malformed addresses in the block", () => {
    expect(inDodAddressBlock("ADF7C7")).toBe(false);
    expect(inDodAddressBlock("A1D898")).toBe(false);
    expect(inDodAddressBlock("~AE4D5")).toBe(false);
    expect(inDodAddressBlock(null)).toBe(false);
  });

  it("lists every basis that applies and none that does not", () => {
    expect(militaryBases({ icao_hex: "AE4D58", is_military: true, tactical_role: null })).toEqual([
      "dod_block",
      "profile_flag",
    ]);
    expect(militaryBases({ icao_hex: "A1D898", is_military: true, tactical_role: null })).toEqual(["profile_flag"]);
    expect(militaryBases({ icao_hex: "A12345", is_military: false, tactical_role: "KCSI AERIAL PATROL" })).toEqual([
      "tactical_role",
    ]);
  });
});
