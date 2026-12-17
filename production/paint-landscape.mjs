import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch()
try {
  const pg=await browser.newPage()
  await pg.addScriptTag({path:'production/landscape.js'})
  for (const part of (process.argv.length>2 ? process.argv.slice(2):['field','west','east','grass'])){
    const src=await pg.evaluate(key=>window.paint(key),part)
    const out=Buffer.from(src.split(',')[1],'base64')
    await writeFile('public/art/'+part+'.webp',out)
    console.log(part,out.length)
  }
} finally { await browser.close() }
