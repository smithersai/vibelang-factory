import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { snapshot, compare, reference } from '../tools/reproduce.mjs'

test('two independent source trees detect changes, deletions, extras and links', t => {
  const tmp = () => {
    const path = mkdtempSync(join(tmpdir(),'factory-test-'))
    t.after(()=>rmSync(path,{recursive:true,force:true}))
    return path
  }
  const a=tmp(), b=tmp()
  assert.throws(()=>snapshot(a), /No generated/)
  for (const root of [a,b]) {
    writeFileSync(join(root,'a.mjs'),'export default 12\n')
    writeFileSync(join(root,'b.zig'),'const n = 1;\n')
  }
  const left = snapshot(a)
  assert.equal(compare(left,snapshot(b)).equal,true)
  assert.equal(left.get('a.mjs'),execFileSync('git',['hash-object',join(a,'a.mjs')],{encoding:'utf8'}).trim())
  writeFileSync(join(b,'a.mjs'),'export default 13\n')
  rmSync(join(b,'b.zig'))
  writeFileSync(join(b,'c.py'),'x=0')
  assert.deepEqual(compare(left,snapshot(b)),{identical:0,total:2,missing:['b.zig'],extra:['c.py'],changed:['a.mjs'],equal:false})
  symlinkSync(join(b,'c.py'),join(b,'link.py'))
  assert.throws(()=>snapshot(b),/Unexpected link/)
})

test('comparison reads the remote tracking revision and rejects another project', t => {
  const d = mkdtempSync(join(tmpdir(),'factory-ref-'))
  t.after(()=>rmSync(d,{recursive:true,force:true}))
  const git = (...args) => execFileSync('git',['-C',d,'-c','core.hooksPath=/dev/null','-c','commit.gpgSign=false','-c','user.name=Tester','-c','user.email=test@example.invalid',...args],{encoding:'utf8'}).trim()
  git('init','-q','-b','main')
  git('remote','add','origin','https://github.com/smithersai/vibelang.git')
  writeFileSync(join(d,'one.ts'),'export const n=1')
  git('add','one.ts')
  git('commit','-qm','fixture')
  git('update-ref','refs/remotes/origin/main','HEAD')
  const out = snapshot(d)
  writeFileSync(join(d,'one.ts'),'wrong')
  assert.deepEqual(reference(d).files,out)
  assert.equal(compare(reference(d).files,snapshot(d)).equal,false)
  git('remote','set-url','origin','https://github.com/test/wrong.git')
  assert.throws(()=>reference(d),/Expected origin/)
})

test('empty source maps are not considered equal', () => {
  assert.deepEqual(compare(new Map(), new Map()), {
    identical: 0,
    total: 0,
    missing: [],
    extra: [],
    changed: [],
    equal: false
  })
})
