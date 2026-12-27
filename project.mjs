import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { pathToFileURL } from "node:url"
import { readdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs"
import { join, resolve } from "node:path"

const run = promisify(execFile)
async function execute(cwd, cmd, args) {
  try {
    return (
      await run(cmd, args, {
        cwd,
        env: { PATH: process.env.PATH, HOME: cwd, ZIG_GLOBAL_CACHE_DIR: resolve(".vibe/zig-cache") },
        timeout: 120000,
        maxBuffer: 2097152,
      })
    ).stdout
  } catch (err) {
    throw Error((err.message + " " + err.stdout + " " + err.stderr).slice(-2700))
  }
}
export function gates(cwd, product) {
  const node = (...args) => execute(cwd, process.execPath, args)
  return {
    async compile() {
      const files = Object.values(product.files)
      if (files.some((f) => f.endsWith(".vibe"))) {
        writeFileSync(
          join(cwd, "tsconfig.json"),
          JSON.stringify({
            compilerOptions: {
              target: "ES2022",
              module: "NodeNext",
              moduleResolution: "NodeNext",
              strict: false,
              skipLibCheck: true,
              types: [],
              rootDir: "src",
              outDir: "build",
              noEmitOnError: true,
            },
            include: ["src/*.vibe"],
          }),
          { flag: "wx" },
        )
        await execute(cwd, resolve("node_modules/.bin/vibelang"), ["-p", "tsconfig.json"])
        for (const file of files.filter((f) => f.endsWith(".vibe")))
          copyFileSync(
            join(cwd, file.replace("src/", "build/").replace(".vibe", ".js")),
            join(cwd, file.replace(".vibe", ".js")),
          )
      }
      if (files.includes("src/main.zig")) {
        if ((await execute(cwd, "zig", ["version"])).trim() !== "0.15.2") throw Error("Use Zig 0.15.2")
        await execute(cwd, "zig", ["build-exe", "src/main.zig", "-O", "ReleaseSmall", "-femit-bin=node-demo"])
      }
      await Promise.all(files.filter((f) => f.endsWith(".mjs")).map((f) => node("--check", f)))
      return true
    },
    async unit() {
      const files = readdirSync(join(cwd, "tests")).map((name) => join("tests", name))
      if (files.length === 0) throw Error("Missing tests")
      const result = await node(
        "--test",
        "--test-reporter=" + pathToFileURL(resolve("checks/unit-reporter.mjs")).href,
        "--test-reporter-destination=stdout",
        "--test-reporter=tap",
        "--test-reporter-destination=stderr",
        ...files,
      )
      const { summaries, unfinished } = JSON.parse(result)
      if (unfinished.length) throw Error("Missing tests (skipped or TODO) in " + unfinished.join(", "))
      const byFile = new Map(summaries)
      let total = 0
      for (const file of files) {
        const counts = byFile.get(file)
        if (!counts || counts.passed === 0 || counts.passed !== counts.tests)
          throw Error("Missing tests or unfinished cases in " + file)
        total += counts.passed
      }
      return total
    },
    async acceptance() {
      const mode = product.choices?.integration === "check" ? "check" : "emit"
      const result = await node(resolve("checks/accept.mjs"), mode)
      if (result.trim() !== "verified") throw Error("No acceptance result")
      return true
    },
  }
}
export async function start(dir) {
  console.log((await execute(dir, process.execPath, [resolve("checks/demo.mjs")])).trim())
}
