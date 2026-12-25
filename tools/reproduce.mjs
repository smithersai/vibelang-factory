import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = /\.(?:[cm]?[jt]sx?|zig|vibe|rs|py|go|c|cc|cpp|h|hpp|swift|sol|wat|lean)$/
const pathsToSkip = new Set(['node_modules', '.git', '__pycache__', '.zig-cache', '.vibe'])
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const upstream = 'smithersai/vibelang'

export function snapshot(dir) {
  const files = new Map()
  function walk(rel) {
    for (const item of readdirSync(join(dir, rel), {withFileTypes:true})) {
      const key = rel ? rel + '/' + item.name : item.name
      if (item.isSymbolicLink()) throw Error('Unexpected link ' + key)
      if (item.isDirectory()) {
        if (!pathsToSkip.has(item.name)) walk(key)
      } else if (item.isFile() && source.test(key)) {
        const data = readFileSync(join(dir, key))
        files.set(key, createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex'))
      }
    }
  }
  walk('')
  if (!files.size) throw Error('No generated sources')
  return files
}

export function compare(first, second) {
  const missing = [...first.keys()].filter(k => !second.has(k)).sort()
  const extra = [...second.keys()].filter(k => !first.has(k)).sort()
  const changed = [...first.keys()].filter(k => second.has(k) && second.get(k) !== first.get(k)).sort()
  const identical = first.size - missing.length - changed.length
  return {identical, total: first.size, missing, extra, changed, equal: first.size > 0 && !(missing.length + extra.length + changed.length)}
}

export function reference(dir) {
  const git = (...args) => execFileSync('git', ['-C',dir,...args],{encoding:'utf8', maxBuffer:64*1024*1024}).trimEnd()
  const url = git('remote','get-url','origin').replace(/\.git$/, '')
  if (!['https://github.com/'+upstream, 'git@github.com:'+upstream, 'ssh://git@github.com/'+upstream].includes(url))
    throw Error('Expected origin for ' + upstream)
  const revision = git('rev-parse','--verify','refs/remotes/origin/main^{commit}')
  const files = new Map()
  for (const row of git('ls-tree','-rz','--full-tree',revision).split('\0')) {
    const m = row.match(/^100(?:644|755) blob ([0-9a-f]{40})\t([\s\S]+)$/)
    if (m && source.test(m[2]) && !m[2].split('/').some(p => pathsToSkip.has(p))) files.set(m[2],m[1])
  }
  if (!files.size) throw Error('No reference sources')
  return {revision,files}
}

function main(args) {
  if (!args[0] || args[0].startsWith('-')) throw Error('Pass the path to a fetched '+upstream+' clone and optional factory CI arguments')
  const [dir,...opts] = args
  if (opts.some(a => /^--(?:out|cold|agent|records|answers|model|persist-artifacts)(=|$)/.test(a)))
    throw Error('Use the recorded build and isolated output directories')
  const target = reference(resolve(dir))
  mkdirSync(join(root,'.vibe'),{recursive:true})
  const run = mkdtempSync(join(root,'.vibe','reproduce-'))
  console.log('Evidence directory',run)
  function build(label) {
    const dest = join(run,label)
    execFileSync(process.execPath,['factory.mjs','ci',...opts,'--out',dest],{cwd:root,stdio:'inherit'})
    return snapshot(join(dest,'workspace'))
  }
  const first = build('first')
  const repeat = compare(first,build('second'))
  const coverage = compare(target.files,first)
  const report = {upstream, revision:target.revision, repeat, coverage}
  writeFileSync(join(run,'comparison.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log('Repeat matches',repeat.identical,'of',repeat.total,'generated files')
  console.log('Exact upstream path and content matches',coverage.identical,'of',coverage.total,'at',target.revision)
  if (!repeat.equal) throw Error('Generated sources diverged')
  if (!coverage.equal) {
    console.log('Upstream source differs. See comparison.json for the complete inventory.')
    if (process.env.REQUIRE_SOURCE_PARITY === '1') process.exitCode = 2
  }
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
