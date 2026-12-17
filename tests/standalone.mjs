import {chromium,webkit} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.work/test',{recursive:true})
const browser=await (process.env.TEST_BROWSER==='webkit'?webkit:chromium).launch()
const ctx=await browser.newContext({viewport:{width:872,height:760},offline:true,reducedMotion:'reduce'})
const errs=[],net=[]
ctx.on('page',page=>page.on('pageerror',e=>errs.push(e.message)))
ctx.on('request',req=>{if(/^https?:/.test(req.url()))net.push(req.url().slice(0,48))})
ctx.setDefaultTimeout(5500)
try{
  const a=await ctx.newPage()
  await a.goto(pathToFileURL(resolve('share/The Last Panel.html')).href)
  await a.locator('#portal').click()
  await a.locator('#cover').waitFor({state:'hidden'})
  await a.locator('#invite').click()
  const other=ctx.waitForEvent('page')
  await a.locator('#openOther').click()
  const b=await other
  await b.locator('#portal').click()
  await b.locator('#cover').waitFor({state:'hidden'})
  // Follow the first-run instructions with no other clicks to change focus.
  await b.keyboard.press('p')
  await a.bringToFront()
  await a.keyboard.down('Space')
  await a.locator('#live').filter({hasText:'shower'}).waitFor({state:'attached'})
  await b.locator('#live').filter({hasText:'shower'}).waitFor({state:'attached'})
  await a.keyboard.up('Space')
  await b.waitForTimeout(950)
  await b.screenshot({path:'.work/test/offline.png'})
  await a.keyboard.press('Escape')
  await a.locator('#reveal').click()
  assert.equal(await a.locator('#print canvas').count(),1)
  if(await a.evaluate(()=>NightMP4.supported())){
    const film=a.locator('#print video')
    await a.locator('#animatePrint').click()
    await a.locator('#switchPrint').click()
    assert.equal(await a.locator('#save').textContent(),'Save postcard')
    await a.locator('#switchPrint').click()
    await a.setViewportSize({width:390,height:844})
    const engine=browser.browserType().name()
    await a.locator('#animatePrint').waitFor()
    await a.screenshot({path:'.work/test/'+engine+'-movie-button.png'})
    await a.locator('#animatePrint').click()
    await a.locator('#print video,#movieError:not([hidden])').waitFor({timeout:30000})
    assert.equal(await film.count(),1,'Movie encoding failed')
    await a.waitForFunction(()=>document.querySelector('#print video').readyState>=1)
    assert.deepEqual(await film.evaluate(v=>[v.duration,v.videoWidth,v.videoHeight]),[8,1080,1350])
    await film.evaluate(v=>{v.currentTime=4.83})
    await a.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&v.readyState>=2})
    await a.screenshot({path:'.work/test/'+engine+'-movie-preview.png'})
    const download=a.waitForEvent('download')
    await a.locator('#save').click()
    const file=await download
    assert(file.suggestedFilename().endsWith('.mp4'))
    const sample='.work/test/'+engine+'-export.mp4'
    await file.saveAs(sample)
    const bytes=await readFile(sample)
    assert.equal(bytes.subarray(4,8).toString(),'ftyp')
    assert(bytes.indexOf('moov')<bytes.indexOf('mdat'))
    await a.locator('#switchPrint').click()
    assert.equal(await a.locator('#save').textContent(),'Save comic')
    console.log('PASS  '+engine+' offline MP4, cancel, render, seek, size, duration, download and return to still')
  }else{
    assert.equal(await a.locator('#animatePrint').isVisible(),false)
    console.log('SKIP  H.264/AAC encoding unavailable in this browser')
  }
  await a.locator('#dismiss').click()
  await a.locator('#words').fill('offline test')
  await a.locator('#words').press('Enter')
  await b.locator('#live').filter({hasText:'offline test'}).waitFor({state:'attached'})
  assert.deepEqual(errs,[]);assert.deepEqual(net,[])
  console.log('PASS  offline file, first-run P and Space, shared shower, comic, chat and zero network requests')
}catch(e){console.log(errs,net);throw e}finally{await browser.close()}
