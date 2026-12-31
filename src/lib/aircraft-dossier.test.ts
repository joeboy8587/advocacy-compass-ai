import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAircraftQuery, registrationVariants, countItems, ageInDays } from "./aircraft-dossier";

test("a US tail number is a registration even when it looks like hex", () => {
  assert.deepEqual(parseAircraftQuery(" n478ca "), { kind: "registration", registrations: ["N478CA", "478CA"] });
  assert.deepEqual(parseAircraftQuery("N912KC"), { kind: "registration", registrations: ["N912KC", "912KC"] });
});

test("six hex characters are a transponder address, including ghost-marked ones", () => {
  assert.deepEqual(parseAircraftQuery("a5df05"), { kind: "hex", hex: "A5DF05" });
  assert.deepEqual(parseAircraftQuery("~29b671"), { kind: "hex", hex: "29B671" });
});

test("watchlist tails stored without the N are tried both ways", () => {
  assert.deepEqual(parseAircraftQuery("907SE"), { kind: "registration", registrations: ["N907SE", "907SE"] });
  assert.deepEqual(registrationVariants("N528AM"), ["N528AM", "528AM"]);
  assert.deepEqual(parseAircraftQuery("   "), { kind: "empty" });
});

test("ranked lists and summary age are read without guessing", () => {
  assert.deepEqual(countItems([{ k: "KERN", n: 2197 }, "junk", null]), [{ k: "KERN", n: 2197 }]);
  assert.deepEqual(countItems(null), []);
  assert.equal(ageInDays("2026-09-13 03:58:41.077116+00", new Date("2026-12-31T00:00:00Z")), 108);
  assert.equal(ageInDays(null), null);
});
