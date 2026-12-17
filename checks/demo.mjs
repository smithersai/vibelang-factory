import { resolve } from "node:path"
const { compile } = await import(resolve("src/index.mjs"))
const p = {
  name: "publish",
  forms: ["publish"],
  phase: "syntax",
  transform: () => [{ start: 0, end: 7, text: "export const" }],
}
console.log(compile("publish answer: number = 42", [p]))
console.log(compile("publish answer: string = 42", [p]))
