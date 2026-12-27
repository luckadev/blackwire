import {build} from 'esbuild'
import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises'

const dev = process.env.BW_FIXTURES === '1'
const url = dev ? 'http://127.0.0.1:54321' : 'https://riokzsjctoefsgtrorer.supabase.co'
const key = dev ? process.env.ANON_KEY : 'sb_publishable_ljEaryL5sxAgjStIo50HYA_qcGeDNZv'
if (!key || (!dev && !key.startsWith('sb_publishable_'))) throw new Error('Missing public client configuration')
await mkdir('dist',{recursive:true})
const html = (await readFile('apps/web/index.html','utf8'))
  .replace('API_ORIGIN',url).replace('WS_ORIGIN',url.replace(/^http/,'ws'))
await writeFile('dist/index.html',html)
for (const name of ['mark.svg','ui.css','media.css']) await copyFile('apps/web/'+name,'dist/'+name)
await build({
  entryPoints:['apps/web/app.js'], bundle:true, minify:true, outfile:'dist/app.js',
  target:'chrome100', platform:'browser', legalComments:'eof',
  define:{BW_GUESTS:JSON.stringify(dev || process.env.BW_GUESTS === '1'),BW_URL:JSON.stringify(url),BW_PUBLIC:JSON.stringify(key)}
})
