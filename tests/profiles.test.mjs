import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"

test("custom product profiles do not break the baseline suite", (t) => {
  mkdirSync(".vibe", { recursive: true })
  const checkout = mkdtempSync(resolve(".vibe", "profiles-"))
  t.after(() => rmSync(checkout, { recursive: true, force: true }))
  const skipped = new Set([".git", ".vibe", "node_modules"])
  for (const entry of readdirSync("."))
    if (!skipped.has(entry)) cpSync(entry, join(checkout, entry), { recursive: true })
  symlinkSync(resolve("node_modules"), join(checkout, "node_modules"), "dir")
  const base = JSON.parse(readFileSync("products/default.json", "utf8"))
  const profiles = {
    "regression-profile-copy.json": base,
    "regression-profile-settings.json": { ...base, settings: { ...base.settings, name: "Variant" } },
  }
  for (const [file, profile] of Object.entries(profiles))
    writeFileSync(join(checkout, "products", file), JSON.stringify(profile))
  // A nested runner skips its files when it inherits the parent's test context.
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const result = spawnSync(
    process.execPath,
    ["--test", "--test-reporter=tap", "--test-name-pattern=regression-profile-", "tests/factory.test.mjs"],
    { cwd: checkout, env, encoding: "utf8", timeout: 90000 },
  )
  const output = result.stdout + result.stderr
  assert.equal(result.status, 0, output)
  for (const file of Object.keys(profiles))
    assert(new RegExp("^\\s*ok \\d+ - " + file, "m").test(output), output)
})
