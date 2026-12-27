import {build} from 'esbuild'
import {copyFile, mkdir, readFile, readdir, writeFile} from 'node:fs/promises'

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
  define:{BW_EMAIL_OTP:JSON.stringify(process.env.BW_EMAIL_OTP === '1'),BW_GUESTS:JSON.stringify(process.env.BW_GUESTS !== '0'),BW_URL:JSON.stringify(url),BW_PUBLIC:JSON.stringify(key)}
})

const lock=JSON.parse(await readFile('package-lock.json','utf8'))
const notices=[await readFile('LICENSE','utf8')]
for (const [dir,pkg] of Object.entries(lock.packages)) {
  if (!dir||pkg.dev||pkg.optional) continue
  const name=dir.split('node_modules/').at(-1)
  const licenses=(await readdir(dir)).filter(x=>/^(LICENSE|LICENCE|COPYING|NOTICE)([.\-_].*)?$/i.test(x))
  if (!licenses.length) throw new Error('Review missing license text for '+name)
  notices.push(name+' '+pkg.version+' ('+pkg.license+')')
  for (const license of licenses) notices.push(await readFile(dir+'/'+license,'utf8'))
}
await writeFile('dist/NOTICES.txt',notices.join('\n\n'))
