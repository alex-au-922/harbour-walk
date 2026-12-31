import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readShow, removeShow, writeShow } from '../worker/show.ts'

test('Git import prepares only the chosen Worker and its unprovisioned D1', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'harbour-import-'))
  t.after(() => rm(cwd, { recursive:true, force:true }))
  const path = join(cwd, 'wrangler.jsonc')
  const script = fileURLToPath(new URL('../tools/cloudflare.mjs', import.meta.url))
  const run = (...args) => execFileSync(process.execPath, [script,...args], { cwd, stdio:'pipe' })
  const template = JSON.parse(await readFile('wrangler.jsonc', 'utf8'))
  const read = async () => JSON.parse(await readFile(path,'utf8'))
  const fresh = {...template, name:'my-harbour-2027', d1_databases:[{ binding:'DB' }]}
  await writeFile(path, JSON.stringify(template))
  run()
  assert.deepEqual(await read(), fresh)
  run('new-name')
  assert.deepEqual(await read(), {...fresh, name:'new-name'})
  assert.throws(() => run('invalid name'), /your-project-name/)
  const existing = {...template, d1_databases:[{binding:'DB', database_id:'existing-id'}]}
  await writeFile(path, JSON.stringify(existing))
  assert.throws(() => run(), /existing D1 binding/)
  assert.deepEqual(await read(), existing)
})

test('D1 initialization matches the migration, retries errors, and is scoped to the binding', async () => {
  const sql = await readFile('migrations/0001_show.sql', 'utf8')
  const normalize = s => s.replace(/^--.*$/gm,'').replace(/\s+/g,' ').trim()
  const table = normalize(sql)
  let attempts = 0
  const db = () => ({
    prepare(statement) {
      return {
        bind(){ return this },
        async first(){ return null },
        async run(){
          if (!statement.startsWith('CREATE')) return
          assert.equal(normalize(statement), table)
          if (++attempts === 1) throw new Error('temporary failure')
        },
      }
    },
  })
  const first = db()
  await assert.rejects(readShow(first,'room',0), /temporary failure/)
  assert.equal(await readShow(first,'room',0), null)
  await writeShow(first,'room',{preview:0, previewLength:0, presenter:-1, newYearVideo:'example'})
  await removeShow(first,'room')
  assert.equal(attempts, 2)
  await removeShow(db(),'room')
  assert.equal(attempts, 3)
})
