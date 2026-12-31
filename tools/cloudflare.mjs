// Run in the disposable Workers Builds checkout, after the ordinary build.
// Template-button deployments and local builds keep their original config.
import { readFile, writeFile } from 'node:fs/promises'

const [name = 'my-harbour-2027', ...extra] = process.argv.slice(2)
if (extra.length || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(name)) {
  throw new Error('Use npm run build:cf -- your-project-name (lowercase letters, digits and hyphens).')
}

const path = 'wrangler.jsonc'
const config = JSON.parse(await readFile(path, 'utf8'))
const [db, ...others] = config.d1_databases
const placeholder = '00000000-0000-0000-0000-000000000000'
if (others.length || db?.binding !== 'DB' ||
    !(db.database_id === placeholder || (!db.database_id && !db.database_name))) {
  throw new Error('build:cf is for a fresh Git import. Refusing to change an existing D1 binding.')
}
config.name = name
config.d1_databases = [{ binding: 'DB' }]
await writeFile(path, JSON.stringify(config, null, 2) + '\n')
