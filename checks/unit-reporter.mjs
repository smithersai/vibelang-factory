import { relative } from "node:path"

// Node can count an empty file as a pass in the overall summary. Only real
// node:test modules send their own summary, separate from user output.
export default async function* report(events) {
  const summaries = []
  const unfinished = new Set()
  const stderr = new Map()
  let reported = false
  for await (const { type, data } of events) {
    // Keep the first diagnostic even if thousands of passing tests follow.
    // A module that fails to load reports its cause on stderr before test:fail.
    if (!reported && type === "test:stderr") {
      const file = data.entryFile ?? data.file
      stderr.set(file, ((stderr.get(file) ?? "") + data.message).slice(-1500))
    }
    if (!reported && type === "test:fail" && !data.todo && !data.skip) {
      reported = true
      const file = data.entryFile ?? data.file
      const location = file ? relative(process.cwd(), file) : "unknown file"
      const error = data.details?.error
      const reason = error?.cause?.stack ?? error?.message ?? "test failed"
      const context = (location + " " + data.name).slice(0, 300)
      process.stderr.write((context + "\n" + reason + "\n" + (stderr.get(file) ?? "")).slice(0, 2100))
    }
    if (type === "test:summary") {
      if (data.file) {
        summaries.push([relative(process.cwd(), data.file), data.counts])
      } else if (data.counts.failed > 0) {
        // Only the runner's final summary counts failures across files and nested suites.
        process.stderr.write(`\n# fail ${data.counts.failed}\n`)
      }
    }
    // Skipped and TODO suites do not contribute to the test counts.
    if ((type === "test:pass" || type === "test:fail") && (data.skip || data.todo)) {
      unfinished.add(data.file ? relative(process.cwd(), data.file) : data.name)
    }
  }
  yield JSON.stringify({ summaries, unfinished: [...unfinished] })
}
