import { test } from "node:test";
import assert from "node:assert/strict";
import { regexEntities, ANALYZE_SYSTEM } from "./vault.server";

const names = (text: string, type: string) => regexEntities(text).filter((e) => e.type === type).map((e) => e.name);

test("court dockets and records-request IDs are linked as cases", () => {
  const text = "Wiley v. Espinoza, Kern Super. Ct. No. 26CUB04570; see also BCV-20-102971 and request RR-2026-1666.";
  assert.deepEqual(names(text, "case").sort(), ["26CUB04570", "BCV-20-102971", "RR-2026-1666"]);
});

test("state and federal statutes are linked alongside FAA rules", () => {
  const text = "Petition under Cal. Civ. Code § 52.3; reply due under Gov. Code section 7922.535(a); claim under 42 U.S.C. § 1983; 14 CFR 91.119.";
  const regs = names(text, "regulation");
  assert.ok(regs.includes("Cal. Civ. Code § 52.3"));
  assert.ok(regs.includes("Gov. Code section 7922.535(a)"));
  assert.ok(regs.includes("42 U.S.C. § 1983"));
  assert.ok(regs.includes("14 CFR 91.119"));
});

test("indexing instructions treat every file as part of the Kern County record", () => {
  assert.match(ANALYZE_SYSTEM, /needs no aircraft in it to matter/);
  assert.match(ANALYZE_SYSTEM, /Do not add disclaimers/);
  assert.match(ANALYZE_SYSTEM, /Add no facts, motives or conclusions of your own/);
});
