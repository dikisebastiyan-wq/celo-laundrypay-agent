// ERC-8021 attribution data suffix — Schema 0, implemented locally from the spec
// (EIP-8021 / ERC-8021 "Transaction Attribution").
//
// Suffix layout, appended AFTER the transaction's normal calldata:
//   [codes (UTF-8, multiple codes joined with ",")] [codesLength (1 byte)]
//   [schemaId (1 byte, 0x00 for Schema 0)] [ERC marker (16 bytes: 0x8021 x8)]
//
// Example (verified against the reference vector):
//   toDataSuffix("celo_deadbeefcafe")
//   => 0x63656c6f5f646561646265656663616665110080218021802180218021802180218021
//        |---- "celo_deadbeefcafe" (17 bytes) ----| 0x11 (len 17) | 0x00 | marker
//
// Why local instead of `@celo/attribution-tags`: the encoding is 10 lines and this
// keeps the agent dependency-free for the tagging path. The tag VALUE itself
// (`celo_` + 12 hex chars) is issued at Loops House / Celo Builders registration
// and must be pasted into ATTRIBUTION_TAG — it is NOT derived here.
//
// Rules enforced here:
//  - A code matches /^[a-z0-9_]{1,32}$/ (same rule as the reference SDK).
//  - NEVER append a suffix twice: appendTag() throws if the data is already tagged.
//  - The tag must be in the calldata WHEN the transaction is sent; it cannot be
//    added afterwards and cannot be backfilled.
export const ERC8021_MARKER_HEX = "80218021802180218021802180218021";
const CODE_RE = /^[a-z0-9_]{1,32}$/;

export function validateCode(code) {
  if (typeof code !== "string" || !CODE_RE.test(code)) {
    throw new Error(
      `Invalid attribution code ${JSON.stringify(code)} — must match /^[a-z0-9_]{1,32}$/`,
    );
  }
  return code;
}

/**
 * Build an ERC-8021 Schema 0 data suffix for one code or an array of codes.
 * Multiple codes are joined with "," (0x2C) — indexers read only the LAST tag,
 * so pass all codes in ONE suffix, never two suffixes.
 */
export function toDataSuffix(codes) {
  const list = Array.isArray(codes) ? codes : [codes];
  if (list.length === 0) throw new Error("toDataSuffix: at least one code required");
  list.forEach(validateCode);
  const joined = list.join(",");
  const codeBytes = Buffer.from(joined, "utf8");
  if (codeBytes.length > 255) {
    throw new Error(`toDataSuffix: codes payload too long (${codeBytes.length} > 255 bytes)`);
  }
  const suffix = Buffer.concat([
    codeBytes,
    Buffer.from([codeBytes.length, 0x00]),
    Buffer.from(ERC8021_MARKER_HEX, "hex"),
  ]);
  return "0x" + suffix.toString("hex");
}

/**
 * Parse an ERC-8021 suffix from the END of calldata.
 * Returns { codes: string[], schemaId: number } or null when no valid suffix
 * is present. Only Schema 0 is parsed (Schema 1/2 return { schemaId, codes: [] }
 * with a warning-free null codes list — callers that need them must extend this).
 */
export function fromDataSuffix(data) {
  if (typeof data !== "string" || !data.startsWith("0x")) return null;
  const hex = data.slice(2);
  const marker = ERC8021_MARKER_HEX;
  if (!hex.endsWith(marker)) return null;
  const beforeMarker = hex.slice(0, -marker.length);
  if (beforeMarker.length < 4) return null; // need at least codesLength + schemaId
  const schemaId = parseInt(beforeMarker.slice(-2), 16);
  const codesLength = parseInt(beforeMarker.slice(-4, -2), 16);
  if (schemaId !== 0) return { codes: [], schemaId };
  // The codes section is exactly the `codesLength` bytes right before the
  // length byte — NOT everything before it (calldata precedes the suffix).
  const codesHex = beforeMarker.slice(-4 - codesLength * 2, -4);
  if (codesHex.length !== codesLength * 2) return null;
  const codesStr = Buffer.from(codesHex, "hex").toString("utf8");
  return { codes: codesStr.length ? codesStr.split(",") : [], schemaId };
}

/** True when `data` already ends with a valid ERC-8021 suffix. */
export function isTagged(data) {
  return fromDataSuffix(data) !== null;
}

/** True when `data` carries `code` in its ERC-8021 suffix. */
export function hasTag(data, code) {
  const parsed = fromDataSuffix(data);
  return parsed !== null && parsed.codes.includes(code);
}

/**
 * Append an ERC-8021 suffix to calldata. Throws if the data is already tagged
 * (a second suffix would hide the first from indexers).
 */
export function appendTag(data, codes) {
  if (typeof data !== "string" || !data.startsWith("0x")) {
    throw new Error("appendTag: data must be a 0x hex string");
  }
  if (isTagged(data)) {
    throw new Error("appendTag: data is already tagged — refusing to add a second suffix");
  }
  return data + toDataSuffix(codes).slice(2);
}
