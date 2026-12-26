import { resolve } from "node:path"
import assert from "node:assert/strict"
import ts from "typescript"
const { compile } = await import(resolve("src/index.mjs"))
const plugins = [
  {
    name: "check",
    phase: "validation",
    transform: (text) => {
      assert(text.startsWith("export const"))
      return []
    },
  },
  { name: "syntax", phase: "syntax", transform: () => [{ start: 0, end: 1, text: "export const" }] },
]
const bad = compile("@ value: boolean = 5", plugins)
assert.equal(bad.js, "")
assert.deepEqual(
  bad.diagnostics.map((d) => [d.code, d.offset]),
  [[2322, 2]],
)
const a = compile("@ value: boolean = true", plugins)
assert.deepEqual(a.diagnostics, [])
const expected = process.argv[2] === "check"
  ? ""
  : ts.transpileModule("export const value: boolean = true", {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText
assert.equal(a.js, expected, "Unexpected JavaScript output for the selected compiler profile")
assert.throws(() => compile("", [...plugins, ...plugins]))
console.log("verified")
