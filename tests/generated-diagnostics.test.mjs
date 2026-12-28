import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { gates } from "../project.mjs"

function unit(t, source) {
  const root = mkdtempSync(join(tmpdir(), "generated-tests-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, "tests"))
  writeFileSync(join(root, "tests", "contracts.test.mjs"), source)
  return gates(root, {}).unit()
}

const fake = 'console.log("TAP version 13\\nok 1 - fake\\n1..1\\n# tests 1\\n# pass 1")'
test("printed success cannot replace an executed test", async (t) => {
  await assert.rejects(unit(t, fake), /contracts\.test\.mjs/)
})

test("later noisy tests cannot displace the first failure", async (t) => {
  await assert.rejects(unit(t, `import test from "node:test"
    test("contract", () => { throw Error("invalid contract") })
    for (let i = 0; i < 100; i++) test("later " + i, () => { ${fake} })
  `), /contracts\.test\.mjs[\s\S]*invalid contract/)
})

test("module load errors retain the original diagnostic", async (t) => {
  await assert.rejects(unit(t, 'import "./absent-fixture.mjs"'), /absent-fixture\.mjs/)
})

test("the first error and the final failure count survive noisy output", async (t) => {
  await assert.rejects(unit(t, `import test from "node:test"
    test("first", () => { throw Error("earliest failure") })
    test("second", () => { console.log("# fail 99"); throw Error("later failure") })
  `), (error) => {
    assert.match(error.message, /earliest failure/)
    assert.match(error.message, /# fail 2\b/)
    assert.doesNotMatch(error.message, /# fail 99/)
    return true
  })
})
