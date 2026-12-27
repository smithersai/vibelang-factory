import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { test } from "node:test"

test("plan and the local executable receive the same declared model and step key", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "factory packet-"))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const product = {
    id: "fixture", architecture: "example", scope: "core", language: "javascript", settings: {},
    files: { contracts: "src/contracts.mjs", integration: "src/index.mjs" },
  }
  writeFileSync(join(cwd, "product.json"), JSON.stringify(product))
  mkdirSync(join(cwd, "prompts"))
  for (const id of Object.keys(product.files)) {
    writeFileSync(join(cwd, "prompts", id + ".md"), "Example\n## Tests first\nCheck\n## Implementation\nBuild")
  }
  const agent = join(cwd, "fixture.mjs")
  writeFileSync(agent, `#!/usr/bin/env node
import { readFileSync } from "node:fs"
const { model, stepKey } = JSON.parse(readFileSync(0, "utf8"))
process.stdout.write("// " + JSON.stringify({ model, stepKey }) + "\\n")
`, { mode: 0o755 })

  const model = "fixture/local-2.1"
  const cli = (command, ...args) => execFileSync(process.execPath, [
    resolve("factory.mjs"), command, "--product", "product.json", "--cold",
    "--agent", agent, "--model", model, "--limit", "4", ...args,
  ], { cwd, env: { PATH: process.env.PATH }, timeout: 30_000 })
  cli("plan", "--packets", "packets")
  const packet = JSON.parse(readFileSync(join(cwd, "packets/contracts-test.json"), "utf8"))
  cli("record", "--out", "recorded")
  const source = readFileSync(join(cwd, "recorded/workspace/tests/contracts.test.mjs"), "utf8")
  assert.equal(packet.model, model)
  assert.ok(packet.stepKey)
  assert.equal(source, "// " + JSON.stringify({ model, stepKey: packet.stepKey }) + "\n")
})
