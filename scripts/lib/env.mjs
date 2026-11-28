// Minimal .env loader — no external dependency on purpose.
// Reads `.env` in the repo root (if present) and merges it UNDER process.env,
// so real environment variables and the shell always win over the file.
// Supports `KEY=VALUE`, `KEY="quoted value"`, `export KEY=VALUE`, `#` comments.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export function parseEnvText(text) {
  const out = {};
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const stripped = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eq = stripped.indexOf("=");
    if (eq <= 0) continue;
    const key = stripped.slice(0, eq).trim();
    let value = stripped.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/** Load `.env` (default path, or `envPath` if given). Returns the merged env. */
export function loadEnv(envPath = join(ROOT, ".env")) {
  let fileEnv = {};
  if (existsSync(envPath)) {
    fileEnv = parseEnvText(readFileSync(envPath, "utf8"));
  }
  return { ...fileEnv, ...process.env };
}

export { ROOT };
