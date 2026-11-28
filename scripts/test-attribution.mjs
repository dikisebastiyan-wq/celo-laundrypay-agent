// Pure-Node test for scripts/lib/attribution.mjs — NO external dependencies.
// Run: node scripts/test-attribution.mjs
// Checks the ERC-8021 Schema 0 encoder against the reference vector and
// round-trips encode -> decode, including the multi-code case.
import { strict as assert } from "node:assert";
import {
  toDataSuffix,
  fromDataSuffix,
  hasTag,
  isTagged,
  appendTag,
} from "./lib/attribution.mjs";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  ok: ${name}`);
}

// 1. Reference vector (cross-checked against the @celo/attribution-tags SDK):
//    toDataSuffix("celo_deadbeefcafe") must produce exactly this suffix:
//    code bytes (17) + 0x11 (length 17) + 0x00 (schema 0) + 16-byte marker.
check("reference vector celo_deadbeefcafe", () => {
  const got = toDataSuffix("celo_deadbeefcafe");
  assert.equal(
    got,
    "0x63656c6f5f646561646265656663616665110080218021802180218021802180218021",
  );
});

// 2. Decode round-trip.
check("fromDataSuffix decodes the vector", () => {
  const parsed = fromDataSuffix(
    "0x63656c6f5f646561646265656663616665110080218021802180218021802180218021",
  );
  assert.deepEqual(parsed, { codes: ["celo_deadbeefcafe"], schemaId: 0 });
});

// 3. Multi-code: joined with ",", length counts the commas.
check("multi-code join + decode", () => {
  const suffix = toDataSuffix(["my_app", "celo_1234567890ab"]);
  const parsed = fromDataSuffix(suffix);
  assert.deepEqual(parsed.codes, ["my_app", "celo_1234567890ab"]);
  assert.equal(parsed.schemaId, 0);
});

// 4. appendTag + hasTag on realistic calldata (ERC20 approve selector).
check("appendTag to calldata + hasTag", () => {
  const approveData =
    "0x095ea7b3000000000000000000000000a9aa0a64769cbed4d3b1ceb4df01cde915c235b3" +
    "00000000000000000000000000000000000000000000000000000000000f4240";
  const tagged = appendTag(approveData, "celo_deadbeefcafe");
  assert.ok(tagged.startsWith(approveData));
  assert.ok(isTagged(tagged));
  assert.ok(hasTag(tagged, "celo_deadbeefcafe"));
  assert.ok(!hasTag(tagged, "celo_000000000000"));
  assert.ok(!isTagged(approveData));
});

// 5. Double-tagging is refused (indexers read only the last tag).
check("appendTag refuses already-tagged data", () => {
  const tagged = appendTag("0x1234", "celo_deadbeefcafe");
  assert.throws(() => appendTag(tagged, "celo_deadbeefcafe"), /already tagged/);
});

// 6. Invalid codes are rejected.
check("invalid codes rejected", () => {
  assert.throws(() => toDataSuffix("Celo_ABC"), /Invalid attribution code/);
  assert.throws(() => toDataSuffix("has,comma"), /Invalid attribution code/);
  assert.throws(() => toDataSuffix("a".repeat(33)), /Invalid attribution code/);
  assert.throws(() => toDataSuffix([]), /at least one code/);
});

// 7. Non-suffixed data parses to null.
check("fromDataSuffix returns null without marker", () => {
  assert.equal(fromDataSuffix("0x1234"), null);
  assert.equal(fromDataSuffix("not hex"), null);
});

console.log(`\nattribution: ${passed}/7 checks passed`);
