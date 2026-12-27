import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, lstatSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const version = '7.2.0'
const commit = 'b945c9c83362fc49e12082378d09f77b2a386544'
const integrity = 'sha512-cI5q3PhNHIhvpKtY3tqkIDcdfo79S2gcM3xtzzkkz1YYqEyfk7uvu20niLCqvMqyS4Eel03cEfxzg3xj8Ku4pg=='
const repository = 'https://github.com/morluto/rea'
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const blob = path => execFileSync('git', ['hash-object', '--no-filters', path], {encoding:'utf8'}).trim()
const required = p => !p.dev && !p.devOptional && !p.optional

function prepare() {
  assert.equal(blob('upstream.lock'), '87fd45d6693a64970f82f88c8283e8c5d30590ec')
  assert.equal(blob('upstream.license'), '2d476d24fa5a9ae2ab35e5fd121494049eb2ee5d')
  const {lockfileVersion, packages} = json('upstream.lock')
  assert.equal(lockfileVersion, 3)
  const tool = packages['']
  assert.equal(tool.name, 'rea-agents')
  assert.equal(tool.version, version)
  assert.equal(tool.license, 'MIT')
  assert.equal(Object.keys(tool.dependencies).length, 44)

  // Preserve upstream placements, including nested versions. Do not run setup or generate a fresh resolution.
  delete tool.devDependencies
  const root = {name: 'blackwire-inspection', version: '1.0.0', private: true, dependencies:{'rea-agents':version}}
  // npm validates the optional tree too. Keep the exact upstream override.
  root.overrides = {frida: {minimatch:'11.0.10'}}
  packages[''] = root
  for (const [location, item] of Object.entries(packages)) {
    if (!location) continue
    if (item.dev) { delete packages[location]; continue }
    assert.match(item.resolved, /^https:\/\/registry\.npmjs\.org\//)
    assert.match(item.integrity, /^sha512-[a-zA-Z0-9+/]{86}==$/)
    if (required(item)) assert(!item.hasInstallScript && !item.link)
  }
  packages['node_modules/rea-agents'] = {
    ...tool, integrity, resolved: 'https://registry.npmjs.org/rea-agents/-/rea-agents-7.2.0.tgz'
  }
  writeFileSync('package.json', JSON.stringify(root))
  writeFileSync('package-lock.json', JSON.stringify({name:root.name, version:root.version, lockfileVersion, requires:true, packages}))
}

function validate() {
  const expected = json('package-lock.json').packages
  const actual = json('node_modules/.package-lock.json').packages
  const runtime = Object.keys(expected).filter(k => k && required(expected[k]))
  assert.equal(runtime.length, 134)
  assert.deepEqual(Object.keys(actual).filter(Boolean).sort(), runtime.sort())
  for (const path of runtime) {
    const manifest = json(path + '/package.json')
    assert.equal(manifest.version, expected[path].version)
    assert.equal(actual[path].integrity, expected[path].integrity)
    assert.equal(actual[path].resolved, expected[path].resolved)
    assert(!lstatSync(path).isSymbolicLink())
    assert.notEqual(manifest.name, 'frida')
  }
  const cli = json('node_modules/rea-agents/package.json')
  assert.equal(cli.name, 'rea-agents')
  assert.equal(cli.version, version)
  assert.equal(cli.license, 'MIT')
  assert.equal(cli.repository.url, 'git+' + repository + '.git')
  assert.equal(cli.bin.rea, 'scripts/rea.mjs')
  assert.deepEqual(cli.dependencies, expected['node_modules/rea-agents'].dependencies)
  assert.equal(blob('node_modules/rea-agents/scripts/rea.mjs'), '85b4383b822a5a7b3dd8a91ab83275ab001fae77')
  assert.equal(blob('node_modules/rea-agents/LICENSE'), blob('upstream.license'))

  // Read only the bundles verified by npm. An unattested or mismatched package never runs.
  const audit = json('signatures.json')
  assert.deepEqual(audit.invalid, [])
  assert.deepEqual(audit.missing, [])
  const record = audit.verified.find(p => p.name === 'rea-agents' && p.version === version)
  const kind = 'https://slsa.dev/provenance/v1'
  const proof = record?.attestationBundles?.find(a => a.predicateType === kind)
  assert(proof, 'Missing verified REA provenance')
  const statement = JSON.parse(Buffer.from(proof.bundle.dsseEnvelope.payload, 'base64').toString('utf8'))
  assert.equal(statement.predicateType, kind)
  assert.equal(statement.subject.length, 1)
  assert.equal(statement.subject[0].digest.sha512, Buffer.from(integrity.slice(7), 'base64').toString('hex'))
  const build = statement.predicate.buildDefinition
  assert.equal(build.externalParameters.workflow.repository, repository)
  assert.equal(build.externalParameters.workflow.path, '.github/workflows/release.yml')
  assert(build.resolvedDependencies.some(d => d.uri.startsWith('git+' + repository + '@') && d.digest.gitCommit === commit))
  console.log('REA 7.2.0 provenance and registry signatures verified. Runtime dependency count: 133.')
}

function summarize() {
  const file = 'input/app.js'
  assert.deepEqual(readdirSync('input'), ['app.js'])
  assert(lstatSync(file).isFile())
  const bytes = readFileSync(file)
  assert(bytes.length > 0)
  assert(bytes.equals(readFileSync(process.env.GITHUB_WORKSPACE + '/dist/app.js')))
  const stats = json('result.json').data?.normalized_result?.statistics
  assert(stats, 'No REA statistics available')
  assert.equal(stats.parsed_javascript_files, 1)
  assert.equal(stats.skipped_javascript_files, 0)
  assert.equal(stats.parse_failures, 0)
  assert.equal(stats.invalid_utf8_files, 0)
  assert.equal(stats.text_bytes_read, bytes.length)
  assert(Number.isSafeInteger(stats.visited_ast_nodes) && stats.visited_ast_nodes > 0)
  console.log(JSON.stringify({
    path: 'dist/app.js', sha256: createHash('sha256').update(bytes).digest('hex'),
    bytes:bytes.length, parsed:1, skipped:0, parseFailures:0, astNodes:stats.visited_ast_nodes
  }))
}

switch (process.argv[2]) {
  case 'prepare': prepare(); break
  case 'validate': validate(); break
  case 'summarize':
    try { summarize() }
    catch { throw new Error('Incomplete or invalid analysis. Raw output withheld.') }
    break
  default: throw new Error('Unknown inspection step')
}
