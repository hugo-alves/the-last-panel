import { readFile, writeFile, mkdir } from 'node:fs/promises'
const text=path=>readFile(path,'utf8')
async function uri(path,type){return 'data:'+type+';base64,'+(await readFile('public/art/'+path)).toString('base64')}
await mkdir('share',{recursive:true})
const art={}
for (const file of ['sky','field','grass','west','east']) art[file]=await uri(file+'.webp','image/webp')
let html=await text('public/index.html')
const font=await uri('xkcd-script.ttf','font/ttf')
const css=(await text('public/style.css')).replace('art/xkcd-script.ttf',font)
const room=(await text('room.mjs')).replace(/^export /gm,'')
const local=await text('production/local-sky.js')
const src=await Promise.all(['night','sound','comic','mp4','movie','app'].map(key=>text('public/'+key+'.js')))
const inline=script=>'<script>\n'+script.replace(/<\/script/gi,'<\\/script')+'\n</script>'
const bundle=inline('window.PANEL_ART='+JSON.stringify(art)+';window.PANEL_ART["3338"]=document.querySelector("#strip img").src;')+
  inline('(()=>{\n'+room+'\n'+local+'\n})()')+src.map(inline).join('\n')
html=html.replace(/  <link rel="preload".*\n/,'')
  .replace(/  <meta (?:property="og:|name="twitter:).*\n/g,'')
  .replace('art/star.svg',await uri('star.svg','image/svg+xml'))
  .replace('art/3338.png',await uri('3338.png','image/png'))
  .replace('  <link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/  <script defer .*\n/g,'')
  .replace('</body>',()=>bundle+'\n</body>')
await writeFile('share/The Last Panel.html',html)
console.log('Self-contained HTML:',(Buffer.byteLength(html)/1048576).toFixed(2),'MiB')
