import { relative } from "node:path"

// Node can count an empty file as a pass in the overall summary. Only real
// node:test modules send their own summary, separate from user output.
export default async function* report(events) {
  const summaries = []
  const unfinished = new Set()
  for await (const { type, data } of events) {
    if (type === "test:summary" && data.file) {
      summaries.push([relative(process.cwd(), data.file), data.counts])
    }
    // Skipped and TODO suites do not contribute to the test counts.
    if ((type === "test:pass" || type === "test:fail") && (data.skip || data.todo)) {
      unfinished.add(data.file ? relative(process.cwd(), data.file) : data.name)
    }
  }
  yield JSON.stringify({ summaries, unfinished: [...unfinished] })
}
