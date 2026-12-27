import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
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
