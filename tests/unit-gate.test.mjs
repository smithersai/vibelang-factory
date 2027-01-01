import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { test } from "node:test"
import report from "../checks/unit-reporter.mjs"
import { gates } from "../project.mjs"

function fixture(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), "factory checks-"))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, "tests"))
  for (const [name, source] of Object.entries(files)) writeFileSync(join(cwd, "tests", name), source)
  return gates(cwd, {}).unit
}

const passing = `import test from "node:test"
test("first", () => {})
test("second", () => {})
`

for (const [name, source] of [
  ["a placeholder", "// add tests later"],
  ["an empty suite", 'import { describe } from "node:test"; describe("empty", () => {})'],
  ["a failing TODO", passing + 'test.todo("unfinished", () => { throw Error("pending") })'],
  ["a skipped suite", passing + 'test.describe.skip("pending", () => {})'],
  ["a TODO suite", passing + 'test.describe.todo("pending", () => {})'],
  ["a skipped test", passing + 'test.skip("pending", () => {})'],
]) {
  test("unit rejects " + name + " even alongside multiple passing tests", async (t) => {
    const unit = fixture(t, { "good.test.mjs": passing, "incomplete.test.mjs": source })
    await assert.rejects(unit(), /incomplete\.test\.mjs/)
  })
}

test("unit rejects an empty tests directory before Node can discover unrelated tests", async (t) => {
  const unit = fixture(t, {})
  await assert.rejects(unit(), /Missing tests|Incomplete test coverage/)
})

test("unit counts real tests in suites and ignores TAP-looking logs", async (t) => {
  const unit = fixture(t, {
    "first.test.mjs": passing,
    "second.test.mjs": `import { describe, it } from "node:test"
describe("suite", () => it("ok", () => console.log("pass 999")))`,
  })
  assert.equal(await unit(), 3)
})

test("unit retains the original failure diagnostic", async (t) => {
  const unit = fixture(t, {
    "failed.test.mjs": 'import test from "node:test"; test("broken", () => { throw Error("fixture exploded") })',
  })
  await assert.rejects(unit(), /fixture exploded/)
})

test("the reporter identifies each unfinished file once across all three-result streams", async () => {
  const files = ["a.test.mjs", "b.test.mjs"]
  const pass = { type: "test:pass", flags: {} }
  const outcomes = [
    pass,
    { type: "test:pass", flags: { skip: "deferred" } },
    { type: "test:pass", flags: { todo: true } },
    { type: "test:fail", flags: { todo: "known issue" } },
  ]
  const cases = files.flatMap((file) => outcomes.map((outcome) => ({ file, outcome })))
  const streams = cases.flatMap((a) => cases.flatMap((b) => cases.map((c) => [a, b, c])))
  assert.equal(streams.length, 512)
  for (const results of streams) {
    const events = results.map(({ file, outcome }, i) => ({
      type: outcome.type,
      data: { file: resolve(file), name: "case " + i, ...outcome.flags },
    }))
    // A file is complete exactly when every one of its cases passed unconditionally.
    const unfinished = []
    const summaries = []
    for (const file of files) {
      const local = results.filter((result) => result.file === file)
      if (!local.length) continue
      const passed = local.filter((result) => result.outcome === pass).length
      if (passed !== local.length) unfinished.push(file)
      const counts = Object.freeze({ tests: local.length, passed, failed: 0 })
      summaries.push([file, counts])
      events.push({ type: "test:summary", data: { file: resolve(file), counts } })
    }
    events.push({ type: "test:summary", data: { counts: { tests: 3, failed: 0 } } })
    const chunks = await Array.fromAsync(report(events))
    const actual = JSON.parse(chunks.join(""))
    const label = JSON.stringify(results)
    assert.deepEqual(actual.summaries, summaries, label)
    assert.deepEqual(actual.unfinished.sort(), unfinished, label)
  }
})

test("a failing TODO cannot displace the first real failure or inflate its count", async (t) => {
  const unit = fixture(t, {
    "alpha.test.mjs": passing + 'console.error("unrelated diagnostic")',
    "beta.test.mjs": `import test from "node:test"
test.todo("pending", () => { throw Error("expected TODO error") })
test("broken", () => { throw Error("actual failure") })`,
  })
  await assert.rejects(unit(), (error) => {
    assert.match(error.message, /beta\.test\.mjs broken[\s\S]*actual failure/)
    assert.match(error.message, /# fail 1\b/)
    assert.doesNotMatch(error.message, /expected TODO error|unrelated diagnostic/)
    return true
  })
})
