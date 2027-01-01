import assert from "node:assert/strict"
import { hash } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { pathToFileURL } from "node:url"

// Exercise the shipped core modules without compiling the factory. There are two
// recorded contracts, so follow the input digest of the implementation under test.
async function recordedModule(t, name) {
  const raw = readFileSync(new URL("../records/manifest.json", import.meta.url))
  assert.equal(hash("sha256", raw), readFileSync(new URL("../records.sha256", import.meta.url), "utf8").trim())
  const matches = Object.values(JSON.parse(raw).entries).filter((entry) => entry.stepId === name)
  assert.equal(matches.length, 1, "Expected one recorded " + name + " implementation")
  const [entry] = matches
  const dir = mkdtempSync(join(tmpdir(), "recorded-compiler-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  function materialize(file, records) {
    const record = records.find((item) => item.path === "src/" + file)
    assert.ok(record, "Missing recorded file " + file)
    const { sha256 } = record
    assert.match(sha256, /^[a-f0-9]{64}$/)
    const bytes = readFileSync(new URL("../records/blobs/" + sha256, import.meta.url))
    assert.equal(hash("sha256", bytes), sha256, file)
    writeFileSync(join(dir, file), bytes)
  }
  materialize("contracts.mjs", entry.meta.inputs)
  materialize(name + ".mjs", entry.outputs)
  return import(pathToFileURL(join(dir, name + ".mjs")))
}

function plugin(name, options = {}) {
  return Object.freeze({
    name,
    phase: "syntax",
    transform: () => assert.fail("Ordering executed a transform"),
    ...options,
  })
}

test("three plugins take the first legal permutation for every phase and non-self edge assignment", async (t) => {
  const { order } = await recordedModule(t, "plugins")
  const names = ["z", "a", "m"]
  const edges = [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]]
  const subsets = Array.from({ length: 2 ** edges.length }, (_, mask) =>
    edges.filter((_, bit) => mask & (1 << bit)))
  const permutations = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  let accepted = 0
  let cycles = 0
  for (let phases = 0; phases < 8; phases++) {
    const validation = names.map((_, i) => Boolean(phases & (1 << i)))
    const phaseOrder = edges.filter(([from, to]) => !validation[from] && validation[to])
    // Each directed edge can be declared by either endpoint, both, or neither.
    for (const before of subsets) {
      for (const after of subsets) {
        const plugins = Object.freeze(names.map((name, i) => plugin(name, {
          phase: validation[i] ? "validation" : "syntax",
          before: Object.freeze(before.filter(([from]) => from === i).map(([, to]) => names[to])),
          after: Object.freeze(after.filter(([, to]) => to === i).map(([from]) => names[from])),
        })))
        // Enumerate complete schedules in registration order, independently of
        // how the sorter chooses the next ready plugin.
        const local = [...before, ...after].filter(([from, to]) => validation[from] === validation[to])
        const required = phaseOrder.concat(local)
        const expected = permutations.find((p) => required.every(([from, to]) => p.indexOf(from) < p.indexOf(to)))
        const label = JSON.stringify(plugins)
        if (expected) {
          const actual = order(plugins)
          assert.equal(actual.length, expected.length, label)
          expected.forEach((index, i) => assert.equal(actual[i], plugins[index], label))
          accepted++
        } else {
          assert.throws(() => order(plugins), /Plugin cycle/, label)
          cycles++
        }
      }
    }
  }
  // In one phase the counts of DAGs with 0..3 edges are 1, 6, 12, 6.
  // Each edge has three encodings. A split has seven legal encodings for
  // its same-phase pair and four unconstrained cross-phase edges.
  const legal = 2 * (1 + 6 * 3 + 12 * 3 ** 2 + 6 * 3 ** 3) + 6 * 7 * 4 ** 4
  assert.equal(accepted, legal)
  assert.equal(cycles, 8 * 4 ** 6 - legal)
})

test("a self-dependency blocks a phase even after unrelated plugins can run", async (t) => {
  const { order } = await recordedModule(t, "plugins")
  for (const key of ["before", "after"]) {
    const blocked = plugin("blocked", { phase: "validation", [key]: ["blocked"] })
    assert.throws(() => order([blocked, plugin("lower"), plugin("check", { phase: "validation" })]), /Plugin cycle/)
  }
})

// Model the source as individual UTF-16 units tagged with their original
// offsets. Splice backwards so the two ranges retain their input coordinates.
function spliceModel(source, prior, edits) {
  const units = source.split("").map((char, i) => [char, prior[i]])
  units.push(["", prior[source.length]])
  for (const { start, end, text } of edits.toReversed()) {
    const inserted = text.split("").map((char) => [char, prior[start]])
    units.splice(start, end - start, ...inserted)
  }
  return { text: units.map(([char]) => char).join(""), map: units.map(([, offset]) => offset) }
}

test("all pairs of edits preserve UTF-16 anchors or reject ranges out of sequence", async (t) => {
  const { apply } = await recordedModule(t, "edits")
  const source = "A🌱\r\n"
  const prior = Object.freeze([2, 5, 5, 8, 9, 15])
  const choices = []
  for (let start = 0; start <= source.length; start++) {
    for (let end = start; end <= source.length; end++) {
      for (const text of ["", "x", "🦊"]) choices.push(Object.freeze({ start, end, text }))
    }
  }
  let accepted = 0
  let rejected = 0
  for (const first of choices) {
    for (const second of choices) {
      const edits = Object.freeze([first, second])
      const label = JSON.stringify(edits)
      if (first.end <= second.start) {
        assert.deepEqual(apply(source, edits, prior), spliceModel(source, prior, edits), label)
        accepted++
      } else {
        assert.throws(() => apply(source, edits, prior), /Invalid edit/, label)
        rejected++
      }
    }
  }
  // Four nondecreasing endpoints among six boundaries give C(9, 4)
  // possibilities, each with three replacement choices per edit.
  assert.equal(accepted, 126 * 3 ** 2)
  assert.equal(rejected, 63 ** 2 - accepted)
})

test("a second transform replaces from a deletion boundary through an insertion at the old EOF", async (t) => {
  const { apply } = await recordedModule(t, "edits")
  const first = apply("abcde", [
    { start: 1, end: 4, text: "" },
    { start: 5, end: 5, text: "🌱" },
  ])
  assert.deepEqual(first, { text: "ae🌱", map: [0, 4, 5, 5, 5] })
  assert.deepEqual(apply(first.text, [
    { start: 1, end: 4, text: "XY" },
    { start: 4, end: 4, text: "!" },
  ], first.map), { text: "aXY!", map: [0, 4, 4, 5, 5] })
})
