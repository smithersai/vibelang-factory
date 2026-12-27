import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import { loadRuntime } from "../factory/bundle.mjs"
import { makeSteps } from "../factory/prompts.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const records = join(root, "records")
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"))
const manifest = readJson(join(records, "manifest.json"))
const seedDigest = readFileSync(join(root, "records.sha256"), "utf8").trim()
const profiles = Object.fromEntries(
  ["default", "check"].map((name) => [name, readJson(join(root, "products", name + ".json"))]),
)

function scratch(t) {
  // Keep the temporary generated modules within reach of the installed TypeScript.
  mkdirSync(join(root, ".vibe"), { recursive: true })
  const dir = mkdtempSync(join(root, ".vibe", "behavior-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function node(cwd, args) {
  return execFileSync(process.execPath, args, {
    cwd,
    env: { HOME: cwd, TMPDIR: cwd },
    stdio: "pipe",
    encoding: "utf8",
    timeout: 20_000,
  })
}

function planFixture(t) {
  const dir = scratch(t)
  for (const name of ["products", "prompts"]) {
    cpSync(join(root, name), join(dir, name), { recursive: true })
  }
  return dir
}

function plan(dir, ...args) {
  return node(dir, [join(root, "factory.mjs"), "plan", ...args])
}

const selectedPlans = new Map()
function replaySelection(profile) {
  if (!selectedPlans.has(profile)) {
    const selection = loadRuntime().then(({ previewSteps, authorSettings }) =>
      previewSteps({
        product: profiles[profile],
        seedDir: records,
        expectedSeedDigest: seedDigest,
        author: authorSettings({}),
      }),
    )
    selectedPlans.set(profile, selection)
  }
  return selectedPlans.get(profile)
}

async function compilerFixture(t, profile = "default", target) {
  const dir = scratch(t)
  const rows = await replaySelection(profile)
  // Use the real plan to choose verified blobs without starting a build or running generated tests.
  for (const path of [...Object.values(profiles[profile].files), "settings.json"]) {
    const row = rows.find((entry) => entry.path === path)
    assert.equal(row?.status, "reuse", "No recorded output for " + path)
    const [output] = manifest.entries[row.stepKey].outputs
    assert.equal(output.path, path)
    const destination = join(dir, path)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(join(records, "blobs", output.sha256), destination)
  }
  if (target !== undefined) {
    const file = join(dir, "settings.json")
    writeFileSync(file, JSON.stringify({ ...readJson(file), target }))
  }
  const moduleUrl = (name) => pathToFileURL(join(dir, profiles[profile].files[name])).href
  return { dir, moduleUrl }
}

const plugin = (name, fields = {}) => ({ name, phase: "syntax", transform: () => [], ...fields })

test("cold CLI planning uses a raw keyed answer to open the dependent packet", (t) => {
  const dir = planFixture(t)
  plan(dir, "--cold", "--packets", "first")
  assert.deepEqual(readdirSync(join(dir, "first")), ["contracts-test.json"])
  const first = readJson(join(dir, "first", "contracts-test.json"))
  assert.equal(first.path, "tests/contracts.test.mjs")
  assert.deepEqual(first.upstreamFiles.map((file) => file.path), ["docs/contracts.md"])

  mkdirSync(join(dir, "answers"))
  const answer = 'import test from "node:test"\r\ntest("entrée", () => {})\r\n'
  writeFileSync(join(dir, "answers", first.stepKey + ".txt"), answer)
  const output = plan(dir, "--cold", "--answers", "answers", "--packets", "second")
  assert.match(output, /^answered\s+contracts-test\s/m)
  assert.deepEqual(readdirSync(join(dir, "second")), ["contracts.json"])
  const next = readJson(join(dir, "second", "contracts.json"))
  assert.equal(next.path, "src/contracts.mjs")
  assert.notEqual(next.stepKey, first.stepKey)
  assert.equal(next.upstreamFiles.find((file) => file.path === first.path)?.content, answer)
  assert.ok(next.prompt.includes(answer))
})

test("editing a feature implementation brief opens only that author packet", (t) => {
  const dir = planFixture(t)
  const prompt = join(dir, "prompts", "plugins.md")
  const requirement = "Preserve the original plugin objects in the sorted list."
  writeFileSync(prompt, readFileSync(prompt, "utf8") + "\n" + requirement + "\n")
  const output = plan(dir, "--records", records, "--packets", "requests")
  assert.deepEqual(readdirSync(join(dir, "requests")), ["plugins.json"])
  const packet = readJson(join(dir, "requests", "plugins.json"))
  assert.equal(packet.path, "src/plugins.mjs")
  assert.ok(packet.prompt.includes(requirement))
  assert.ok(packet.upstreamFiles.some((file) => file.path === "tests/plugins.test.mjs"))
  assert.match(output, /^reuse\s+integration\s/m)
})

test("repository plan packets carry the selected shared contract and feature brief", (t) => {
  const dir = planFixture(t)
  const output = plan(dir, "--records", records, "--product", "products/repository.json", "--packets", "requests")
  const packet = readJson(join(dir, "requests", "configuration-test.json"))
  assert.equal(packet.path, "tests/configuration.test.mjs")
  const inputs = new Map(packet.upstreamFiles.map(({ path, content }) => [path, content]))
  assert.deepEqual([...inputs.keys()].sort(), ["docs/configuration.md", "src/contracts.mjs"])
  assert.match(inputs.get("src/contracts.mjs"), /export const ports\b/)
  assert.match(inputs.get("docs/configuration.md"), /^# Configuration\b/)
  assert.match(output, /^pending\s+configuration\s/m)
})

test("changing the model keeps fixed planning inputs reusable and changes the author key", (t) => {
  const dir = planFixture(t)
  for (const name of ["offline-one", "offline-two"]) {
    const output = plan(dir, "--records", records, "--model", name, "--packets", name)
    assert.match(output, /^reuse\s+contracts-doc\s/m)
    assert.match(output, /^reuse\s+rules\s/m)
    assert.deepEqual(readdirSync(join(dir, name)), ["contracts-test.json"])
  }
  const first = readJson(join(dir, "offline-one", "contracts-test.json"))
  const second = readJson(join(dir, "offline-two", "contracts-test.json"))
  assert.equal(first.prompt, second.prompt)
  assert.notEqual(first.stepKey, second.stepKey)
})

test("the default product emits a usable typed module and the check product emits no JavaScript", async (t) => {
  const input = "export function count(values: readonly string[]): number { return new Set(values).size }"
  const runnable = await compilerFixture(t)
  const checking = await compilerFixture(t, "check")
  const defaultResult = (await import(runnable.moduleUrl("integration"))).compile(input)
  const checkResult = (await import(checking.moduleUrl("integration"))).compile(input)
  assert.deepEqual(defaultResult.diagnostics, [])
  assert.deepEqual(checkResult, { js: "", diagnostics: [] })
  const bytes = Buffer.from(defaultResult.js).toString("base64")
  const { count } = await import("data:text/javascript;base64," + bytes)
  assert.equal(count(["oak", "elm", "oak"]), 2)
})

test("both products preserve diagnostic offsets across shrinking and growing plugin edits", async (t) => {
  const prefix = "// 🌱\r\n"
  const input = prefix + "bind first: string = 1;\r\nbind second: number = 'no';"
  for (const profile of ["default", "check"]) {
    const fixture = await compilerFixture(t, profile)
    const { compile } = await import(fixture.moduleUrl("integration"))
    const plugins = [
      plugin("validate", {
        phase: "validation",
        transform: (source) => {
          assert.equal(source, "export const first: string = 1;\r\nexport const second: number = 'no';")
          return []
        },
      }),
      plugin("lower", {
        after: ["strip-banner"],
        transform: (source) => Array.from(source.matchAll(/^bind\b/gm), ({ index }) => ({
          start: index, end: index + 4, text: "export const",
        })),
      }),
      plugin("strip-banner", { transform: () => [{ start: 0, end: prefix.length, text: "" }] }),
    ]
    const result = compile(input, plugins)
    assert.equal(result.js, "")
    assert.deepEqual(result.diagnostics.map(({ code, offset }) => [code, offset]), [
      [2322, input.indexOf("first")],
      [2322, input.indexOf("second")],
    ])
  }
})

test("changing the generated settings target changes syntax in emitted ECMAScript", async (t) => {
  const input = "export const size = (item?: { size: number }): number => item?.size ?? 0;"
  const modern = await compilerFixture(t, "default", "ES2022")
  const older = await compilerFixture(t, "default", "ES2019")
  const modernResult = (await import(modern.moduleUrl("integration"))).compile(input)
  const olderResult = (await import(older.moduleUrl("integration"))).compile(input)
  assert.deepEqual(modernResult.diagnostics, [])
  assert.deepEqual(olderResult.diagnostics, [])
  assert.match(modernResult.js, /item\?\.size\s*\?\?/)
  assert.match(olderResult.js, /export const size/)
  assert.doesNotMatch(olderResult.js, /\?\.|\?\?/)
})

test("an incomplete expression maps a parser diagnostic to the original EOF and blocks emit", async (t) => {
  const fixture = await compilerFixture(t)
  const { compile } = await import(fixture.moduleUrl("integration"))
  const input = "export const incomplete ="
  const result = compile(input, [plugin("prepend", {
    transform: () => [{ start: 0, end: 0, text: "// Prelude\n" }],
  })])
  assert.equal(result.js, "")
  assert.ok(result.diagnostics.some(({ code, offset }) => code === 1109 && offset === input.length))
})

test("the single-file compiler cannot resolve an ordinary neighboring source module", async (t) => {
  const fixture = await compilerFixture(t)
  writeFileSync(join(fixture.dir, "neighbor.ts"), "export const value = 5\n")
  const input = 'import { value } from "./neighbor"; export const copy = value;'
  const output = node(fixture.dir, ["--input-type=module", "--eval", `
    const { compile } = await import(process.argv[1])
    console.log(JSON.stringify(compile(process.argv[2])))
  `, fixture.moduleUrl("integration"), input])
  const result = JSON.parse(output)
  assert.equal(result.js, "")
  assert.deepEqual(result.diagnostics.map(({ code, offset }) => [code, offset]), [
    [2307, input.indexOf('"./neighbor"')],
  ])
})

test("an invalid edit stops compilation before the validation phase", async (t) => {
  const fixture = await compilerFixture(t)
  const { compile } = await import(fixture.moduleUrl("integration"))
  let validationCalls = 0
  const validate = plugin("validate", {
    phase: "validation",
    transform: () => {
      validationCalls++
      return []
    },
  })
  const broken = plugin("off-by-one", {
    transform: (source) => [{ start: source.length, end: source.length + 1, text: "" }],
  })
  assert.throws(() => compile("export const n = 1;", [validate, broken]), /Invalid edit/)
  assert.equal(validationCalls, 0)
})

test("plugin validation preserves a frozen registration without running its transform", async (t) => {
  const fixture = await compilerFixture(t)
  const { check } = await import(fixture.moduleUrl("contracts"))
  const registration = Object.freeze(plugin("transform-later", {
    forms: Object.freeze(["publish"]),
    before: Object.freeze(["finalize"]),
    after: Object.freeze(["prepare"]),
    transform: () => assert.fail("Registration ran the transform"),
  }))
  assert.equal(check(registration), registration)
})

test("plugin validation rejects malformed optional ordering lists", async (t) => {
  const fixture = await compilerFixture(t)
  const { check } = await import(fixture.moduleUrl("contracts"))
  assert.throws(() => check(plugin("first", { before: "last" })), TypeError)
  assert.throws(() => check(plugin("last", { after: ["first", " "] })), TypeError)
})

test("plugin ordering honors before edges without requiring absent optional plugins", async (t) => {
  const fixture = await compilerFixture(t)
  const { order } = await import(fixture.moduleUrl("plugins"))
  const terminal = plugin("terminal")
  const lower = plugin("lower", { before: ["terminal", "optional"], after: ["other-optional"] })
  const registration = Object.freeze([terminal, lower])
  const sorted = order(registration)
  assert.equal(sorted[0], lower)
  assert.equal(sorted[1], terminal)
  assert.deepEqual(registration, [terminal, lower])
})

test("ordering constraints across phases preserve syntax-before-validation order", async (t) => {
  const fixture = await compilerFixture(t)
  const { order } = await import(fixture.moduleUrl("plugins"))
  const validate = plugin("validate", { phase: "validation", before: ["lower"] })
  const lower = plugin("lower", { after: ["validate"] })
  assert.deepEqual(order([validate, lower]), [lower, validate])
})

test("inserting into empty input maps both halves of a surrogate pair and EOF to zero", async (t) => {
  const fixture = await compilerFixture(t)
  const { apply } = await import(fixture.moduleUrl("edits"))
  assert.deepEqual(apply("", [{ start: 0, end: 0, text: "🌱" }]), { text: "🌱", map: [0, 0, 0] })
})

test("adjacent replacements retain independent anchors in the prior source map", async (t) => {
  const fixture = await compilerFixture(t)
  const { apply } = await import(fixture.moduleUrl("edits"))
  const prior = Object.freeze([10, 11, 14, 16, 20])
  const first = apply("abcd", [
    { start: 1, end: 2, text: "XY" },
    { start: 2, end: 3, text: "Z" },
  ], prior)
  assert.deepEqual(first, { text: "aXYZd", map: [10, 11, 11, 14, 16, 20] })

  // Compose a second edit at every range, including the join and EOF.
  // Its map into the intermediate text must lead back to the original anchors.
  for (let start = 0; start <= first.text.length; start++) {
    for (let end = start; end <= first.text.length; end++) {
      for (const text of ["", "Q", "🌱"]) {
        const edits = [{ start, end, text }]
        const local = apply(first.text, edits)
        assert.deepEqual(apply(first.text, edits, first.map), {
          text: first.text.slice(0, start) + text + first.text.slice(end),
          map: local.map.map((offset) => first.map[offset]),
        })
      }
    }
  }
})

test("edits require a prior map with one position per UTF-16 offset including EOF", async (t) => {
  const fixture = await compilerFixture(t)
  const { apply } = await import(fixture.moduleUrl("edits"))
  assert.throws(() => apply("a", [], [0]), /Invalid source map/)
  assert.throws(() => apply("a", [], [0, 1, 2]), /Invalid source map/)
})

test("edits reject fractional, inverted and out-of-bounds ranges", async (t) => {
  const fixture = await compilerFixture(t)
  const { apply } = await import(fixture.moduleUrl("edits"))
  for (const [start, end] of [[0.5, 1], [2, 1], [-1, 1], [0, 4]]) {
    assert.throws(() => apply("abc", [{ start, end, text: "x" }]), /Invalid edit/)
  }
})

test("the factory rejects two product lanes that declare the same output file", () => {
  const product = profiles.default
  const files = { ...product.files, edits: product.files.plugins }
  assert.throws(() => makeSteps({ ...product, files }), { message: "Two writers for " + product.files.plugins })
})

test("the factory rejects a profile with integration before the other feature lanes", () => {
  const product = profiles.default
  const { contracts, integration, ...features } = product.files
  assert.throws(
    () => makeSteps({ ...product, files: { contracts, integration, ...features } }),
    /Declare contracts first and integration last/,
  )
})

test("the acceptance gate enforces the selected emit policy on valid input", async (t) => {
  const { gates } = await import("../project.mjs")
  for (const profile of ["default", "check"]) {
    const { dir } = await compilerFixture(t, profile)
    assert.equal(await gates(dir, profiles[profile]).acceptance(), true)
    const other = profile === "default" ? "check" : "default"
    await assert.rejects(gates(dir, profiles[other]).acceptance(), /Unexpected JavaScript output/)
  }
})

test("a failed recording can resume without the original answer", (t) => {
  const dir = planFixture(t)
  plan(dir, "--cold", "--model", "local-fixture", "--packets", "requests")
  const { stepKey } = readJson(join(dir, "requests", "contracts-test.json"))
  mkdirSync(join(dir, "answers"))
  const answer = join(dir, "answers", stepKey + ".txt")
  writeFileSync(answer, "// first answer\n")
  const record = (...args) => node(dir, [join(root, "factory.mjs"), "record", "--answers", "answers", ...args])
  assert.throws(
    () => record("--cold", "--model", "local-fixture", "--out", "first"),
    /Answer required for contracts at/,
  )
  rmSync(answer)
  const previous = join(dir, "first", "records")
  assert.equal(readJson(previous + ".identity.json").model, "local-fixture")
  assert.throws(() => record("--records", previous + "/", "--out", "second"), /Answer required for contracts at/)
  const report = readJson(join(dir, "second", "run-report.json"))
  assert.equal(report.completedSteps.find((step) => step.stepId === "contracts-test")?.cache, "hit")
})

test("the console demo rejects an unused port option", (t) => {
  assert.throws(
    () => node(scratch(t), [join(root, "factory.mjs"), "start", "--port", "8080"]),
    /Unknown option '--port'/,
  )
})

test("the console retains the end of a long diagnostic", (t) => {
  assert.throws(() => plan(planFixture(t), "--records", "a".repeat(1500)), (error) => {
    assert.match(error.stderr, /\.sha256'/)
    return true
  })
})

async function verificationFixture(t) {
  const { runFactory, authorSettings, verify } = await loadRuntime()
  const outDir = join(scratch(t), "run")
  const product = profiles.default
  const report = await runFactory({
    product,
    outDir,
    seedDir: records,
    expectedSeedDigest: seedDigest,
    author: authorSettings({}),
  })
  return { outDir, report, run: () => verify(product, report) }
}

test("verification saves the failed gate and the tail of long diagnostic output", async (t) => {
  const { outDir, report, run } = await verificationFixture(t)
  writeFileSync(
    join(report.workDir, "tests", "verbose.test.mjs"),
    'console.log("extra output".repeat(400))\nthrow new Error("late failure")\n',
  )
  await assert.rejects(run())
  const saved = readJson(join(outDir, "ci-report.json"))
  assert.equal(saved.passed, false)
  assert.match(saved.error, /^unit /)
  assert.match(saved.error, /# fail 1\b/)
})

test("a failed input audit also leaves a verification report", async (t) => {
  const { outDir, report, run } = await verificationFixture(t)
  writeFileSync(join(report.workDir, "settings.json"), "{}")
  await assert.rejects(run(), /Changed input settings.json/)
  const saved = readJson(join(outDir, "ci-report.json"))
  assert.equal(saved.passed, false)
  assert.match(saved.error, /Changed input settings.json/)
})

test("verification duration excludes factory and build time", async (t) => {
  const { run } = await verificationFixture(t)
  const verified = await run()
  assert(verified.totalMs > 0 && verified.totalMs <= verified.elapsedMs)
})
