import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Everything under public/ is served as-is. Working notes, source maps, logs
// and env files must never live there. If a file here legitimately needs one
// of these names, widen the check on purpose and say why.
const BANNED = /(\.md|\.map|\.log|\.env)$|(^|[\/])\.env/i;

test("public/ holds no notes, maps, logs or env files", () => {
  const root = fileURLToPath(new URL("../public", import.meta.url));
  const files = readdirSync(root, { recursive: true }).map(String);
  const offenders = files.filter((f) => BANNED.test(f));
  assert.deepEqual(offenders, [], `served from public/: ${offenders.join(", ")}`);
});
