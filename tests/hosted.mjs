// Black-box check for a running local Worker preview or a deployed origin.
import {chromium,webkit} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=new URL(process.argv[2]||'http://127.0.0.1:8787/')
const useWebKit=process.env.TEST_BROWSER==='webkit'
const browser=await (useWebKit?webkit:chromium).launch()
const errors=[]
await mkdir('.work/test',{recursive:true})
async function view(width,height){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<500,isMobile:width<500})
  p.setDefaultTimeout(8000)
  p.on('pageerror',e=>errors.push(e.name))
  p.on('websocket',socket=>socket.on('socketerror',()=>errors.push('WebSocket failed')))
  return p
}
async function enter(page,link){
  const res=await page.goto(link)
  assert.equal(res.status(),200)
  if(page.viewportSize().width<500)await page.locator('#portal').tap()
  else await page.locator('#portal').click()
  await page.locator('body.night,#introError:not([hidden])').waitFor()
  assert(await page.locator('body.night').count(),await page.locator('#introError').textContent())
}
try{
  const a=await view(1280,860),b=await view(412,846)
  await enter(a,url.href)
  const preview=new URL('/art/share.jpg',url).href
  for(const tag of ['meta[property="og:image"]','meta[name="twitter:image"]']){
    assert.equal(await a.locator(tag).getAttribute('content'),preview)
  }
  const art=await a.request.get(preview)
  assert(art.ok()&&art.headers()['content-type'].startsWith('image/jpeg'))
  await a.locator('#invite').click()
  const link=await a.locator('#link').inputValue()
  assert(new URL(link).origin===url.origin&&new URL(link).hash.length===29)
  await a.locator('#dismiss').click()
  await enter(b,link)
  await a.locator('#live').filter({hasText:'joined'}).waitFor({state:'attached'})
  if(useWebKit)await b.screenshot({path:'.work/test/webkit-mobile.png'})
  await b.locator('#words').fill('Is it still you?')
  await b.locator('#words').press('Enter')
  await a.locator('#live').filter({hasText:'Is it still you?'}).waitFor({state:'attached'})
  await a.mouse.move(412,302);await a.mouse.down()
  await a.mouse.move(536,191,{steps:7});await a.mouse.move(670,320,{steps:7});await a.mouse.up()
  await b.keyboard.press('p')
  await a.locator('#hint').filter({hasText:'their star'}).waitFor({state:'attached'})
  await a.keyboard.down('Space')
  await Promise.all([a,b].map(p=>p.locator('#live').filter({hasText:'shower'}).waitFor({state:'attached'})))
  await a.keyboard.up('Space')
  for(const p of [a,b]){
    await p.keyboard.press('Escape')
    await p.locator('#reveal').click()
  }
  const frames=await Promise.all([a,b].map(p=>p.locator('#print canvas').evaluate(el=>el.toDataURL())))
  assert(frames[0].length>300000&&frames[0]===frames[1],'The saved comic should match')
  const download=b.waitForEvent('download')
  await b.locator('#save').tap()
  const file=await download
  assert(file.suggestedFilename().endsWith('.png'))
  assert.equal(await file.failure(),null)
  await b.close()
  await a.locator('#live').filter({hasText:'left'}).waitFor({state:'attached'})
  assert.deepEqual(errors,[])
  console.log('PASS  built site, two separate clients, invite, speech, drawing, server-timed shower, matching comics, departure')
}finally{await browser.close()}
