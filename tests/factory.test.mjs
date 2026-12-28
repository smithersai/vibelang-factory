import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, writeFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { previewSteps, runFactory } from "../factory/engine.mjs"
import { authorSettings } from "../factory/prompts.mjs"
import { currentBundle } from "../factory/bundle.mjs"
import configured from "../products/default.json" with { type: "json" }
// Exercise the recorded baseline independently of personal settings and choices.
const records = JSON.parse(readFileSync("records/manifest.json", "utf8"))
const config = Object.values(records.entries).find((e) => e.stepId === "rules")
const product = {
  ...configured,
  choices: {},
  settings: JSON.parse(readFileSync("records/blobs/" + config.outputs[0].sha256, "utf8")),
}
const settings = {
  product,
  author: authorSettings({}),
  seedDir: "records",
  expectedSeedDigest: readFileSync("records.sha256", "utf8").trim(),
}
function scratch(t) {
  mkdirSync(".vibe", { recursive: true })
  const dir = mkdtempSync(resolve(".vibe", "test-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
test("fresh verified replay and config-only invalidation", async (t) => {
  assert(currentBundle())
  const dir = scratch(t),
    report = await runFactory({ ...settings, outDir: join(dir, "one") })
  assert.equal(report.misses, 0)
  assert.equal(report.hits, Object.keys(product.files).length * 3 + 1)
  assert.equal(report.hits, report.journaledEvidenceCount)
  const other = await runFactory({
    ...settings,
    outDir: join(dir, "two"),
    product: { ...product, settings: { ...product.settings, name: "Variant" } },
  })
  assert.deepEqual(
    other.steps.filter((s) => s.cache === "miss").map((s) => s.stepId),
    ["rules"],
  )
  assert.equal(other.files[product.files.integration], report.files[product.files.integration])
  await assert.rejects(runFactory({ ...settings, outDir: join(dir, "one") }), /EEXIST/)
})
test("empty builds require answers and changing stored bytes blocks replay", async (t) => {
  const dir = scratch(t)
  const rows = await previewSteps({ ...settings, seedDir: join(dir, "empty"), expectedSeedDigest: null })
  assert.deepEqual(
    rows.filter((s) => s.status === "author").map((s) => s.id),
    ["contracts-test"],
  )
  const copy = join(dir, "records")
  cpSync(settings.seedDir, copy, { recursive: true })
  const manifest = JSON.parse(readFileSync(join(copy, "manifest.json")))
  const record = Object.values(manifest.entries)[0]
  writeFileSync(join(copy, "blobs", record.outputs[0].sha256), "changed")
  await assert.rejects(
    runFactory({ ...settings, seedDir: copy, outDir: join(dir, "tamper") }),
    /digest|tamper|mismatch/i,
  )
})
import { execFileSync } from "node:child_process"
import { readdirSync } from "node:fs"
import { planFor } from "../factory/engine.mjs"

for (const file of readdirSync("products").filter((f) => f.endsWith(".json") && f !== "default.json")) {
  const selected = JSON.parse(readFileSync(join("products", file)))
  // Only the shipped profiles have known records and differences.
  // Custom profiles may change any step or still await an author.
  if (file === "repository.json") {
    test(file + " compiles its real contract, opens the test lanes and refuses incomplete CI", async (t) => {
      const dir = scratch(t)
      const args = { ...settings, product: selected }
      const rows = await previewSteps(args)
      const { steps } = planFor(selected)
      const lanes = Object.keys(selected.files).slice(1)
      assert.equal(rows.length, 1 + 3 * Object.keys(selected.files).length)
      assert.deepEqual(
        rows.filter((s) => s.status === "author").map((s) => s.id),
        lanes.map((id) => id + "-test"),
      )
      for (const id of lanes) {
        const impl = steps.find((s) => s.id === id)
        assert(impl.dependsOn.includes(id + "-test"))
        assert(impl.reads.includes(selected.files.contracts))
        if (id !== "integration")
          assert(steps.find((s) => s.id === "integration").reads.includes(selected.files[id]))
      }
      const prepared = await runFactory({ ...args, outDir: join(dir, "ports"), testsOnly: "interfaces" })
      assert.equal(prepared.hits, 4)
      assert.equal(prepared.misses, 0)
      execFileSync(process.execPath, ["--test", "tests/contracts.test.mjs"], {
        cwd: prepared.workDir,
        stdio: "pipe",
        timeout: 90000,
      })
      await assert.rejects(runFactory({ ...args, outDir: join(dir, "incomplete") }), /No verified record/)
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            ["factory.mjs", "ci", "--product", "products/" + file, "--interfaces"],
            { stdio: "pipe" },
          ),
        /cannot verify/,
      )
    })
  } else if (file === "check.json") {
    test(file + " reuses every unaffected module", async () => {
      const baseline = await previewSteps(settings)
      const next = await previewSteps({ ...settings, product: selected })
      assert(next.every((s) => s.status === "reuse"))
      assert.deepEqual(
        next.filter((s, i) => s.stepKey !== baseline[i].stepKey).map((s) => s.id),
        ["integration-doc", "integration-test", "integration"],
      )
    })
  } else {
    test(file + " plans every declared output", async () => {
      const rows = await previewSteps({ ...settings, product: selected })
      assert.equal(rows.length, 1 + 3 * Object.keys(selected.files).length)
      for (const [id, path] of Object.entries(selected.files))
        assert.equal(rows.find((s) => s.id === id)?.path, path)
    })
  }
}
