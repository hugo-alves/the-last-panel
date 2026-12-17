import {chromium} from 'playwright'
import {once} from 'node:events'
import {createNight} from '../server.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {server,rooms}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch()
const errors=[]
await mkdir('.work/test',{recursive:true})
async function make(viewport,extra={}){
  const context=await browser.newContext({viewport,acceptDownloads:true,...extra})
  const page=await context.newPage()
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error')console.error('console',e.text().slice(0,180))})
  return page
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function until(fn,msg){
  for(let i=0;i<120;i++){if(await fn()) return; await wait(42)}
  throw Error(msg)
}
async function shot(pg,n){await pg.screenshot({path:'.work/test/'+n+'.png',mask:n==='invite'?[pg.locator('#link')]:[]})}
try {
  // Their local calendars are a day apart, but the date on the comic is shared.
  const a=await make({width:1320,height:880},{timezoneId:'Pacific/Honolulu'})
  const b=await make({width:390,height:844},{hasTouch:true,isMobile:true,deviceScaleFactor:2,timezoneId:'Pacific/Kiritimati'})
  await a.goto(url)
  await a.evaluate(()=>document.fonts.ready)
  await shot(a,'cover')
  console.log('desktop cover',await a.locator('#paperSky').boundingBox())
  await a.locator('#portal').click()
  await a.locator('#cover').waitFor({state:'hidden'})
  await shot(a,'solo')
  assert.equal(rooms.size,1)
  const room=[...rooms.values()][0]
  assert.equal(room.size,1)
  await a.locator('#invite').click()
  const link=await a.locator('#link').inputValue()
  assert(link.includes('#')&&link.length>url.length+18)
  await shot(a,'invite')
  await a.locator('#dismiss').click()
  // Capture the file handed to a mobile share sheet without sending it.
  await b.addInitScript(()=>{
    Object.defineProperties(navigator,{
      canShare:{value:value=>value.files?.length===1},
      share:{value:async data=>{
        if(data.files[0].type==='video/mp4'){
          const original=await fetch(document.querySelector('#print video').currentSrc)
          const a=new Uint8Array(await original.arrayBuffer())
          const b=new Uint8Array(await data.files[0].arrayBuffer())
          window.receivedMovie={keys:Object.keys(data),type:data.files[0].type,match:a.length===b.length&&a.every((v,i)=>v===b[i])}
          return
        }
        const bitmap=await createImageBitmap(data.files[0])
        const copy=document.createElement('canvas')
        copy.width=bitmap.width;copy.height=bitmap.height
        const g=copy.getContext('2d')
        g.drawImage(bitmap,0,0);bitmap.close()
        const source=document.querySelector('#print canvas')
        const a=g.getImageData(0,0,copy.width,copy.height).data
        const b=source.getContext('2d').getImageData(0,0,source.width,source.height).data
        window.receivedShare={keys:Object.keys(data),type:data.files[0].type,match:a.length===b.length&&a.every((v,i)=>v===b[i])}
      }}
    })
  })
  await b.goto(link)
  await b.evaluate(()=>document.fonts.ready)
  await shot(b,'phone-cover')
  await b.locator('#portal').tap()
  await b.locator('#cover').waitFor({state:'hidden'})
  await until(()=>room.size===2,'Visible second connection missing')
  await wait(1700)
  await shot(b,'phone')
  console.log('PASS  desktop → invitation → touch phone share one room')
  await a.locator('#words').fill('Still up?')
  await a.locator('#words').press('Enter')
  await b.locator('#live').filter({hasText:'Still up?'}).waitFor({state:'attached'})
  await b.locator('#words').fill('Yeah. I missed this.')
  await b.locator('#sendBtn').tap()
  await a.locator('#live').filter({hasText:'I missed this.'}).waitFor({state:'attached'})
  await wait(430)
  await shot(a,'speech');await shot(b,'phone-speech')
  console.log('PASS  spoken text traveled both ways')
  await a.mouse.move(339,219);await a.mouse.down()
  for(const [x,y] of [[428,190],[537,257],[490,330],[384,310],[339,219]]){
    await a.mouse.move(x,y,{steps:5}); await wait(45)
  }
  await a.mouse.up()
  await until(()=>room.trails.at(-1)?.drawn,'No trail')
  assert(room.trails.at(-1).points.length>=6)
  await shot(b,'other-trail')
  const cd=await b.context().newCDPSession(b)
  // Start at a bright anchor on the wide monitor. Touch the light on the
  // narrow phone a fingertip away from its centre, then wobble slightly.
  await a.mouse.move(712.8,247.94);await a.mouse.down()
  await wait(130)
  await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:247,y:255}]})
  await until(()=>room.pair,'Hold failed')
  await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:250,y:258}]})
  await shot(b,'touch')
  await until(()=>room.shower,'Shower not triggered')
  await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await a.mouse.up()
  await wait(3200)
  await Promise.all([shot(a,'meteor'),shot(b,'phone-meteor')])
  assert(await a.locator('body').evaluate(e=>e.classList.contains('hide')))
  assert(await b.locator('body').evaluate(e=>e.classList.contains('hide')))
  console.log('PASS  cross-viewport drawing, mouse and touch hold, bilateral meteor shower')
  await a.keyboard.press('Escape')
  await a.locator('#reveal').click()
  await shot(a,'comic')
  assert.equal(await a.locator('#save').textContent(),'Save comic')
  assert.deepEqual(await a.locator('#print canvas').evaluate(c=>[c.width,c.height]),[1620,2025])
  const comic=a.waitForEvent('download')
  await a.locator('#save').click()
  await (await comic).saveAs('.work/test/shared-comic.png')
  await b.touchscreen.tap(79,661)
  await b.locator('#reveal').tap()
  await b.locator('#sharePrint').waitFor({state:'visible'})
  await shot(b,'phone-comic')
  const printA=await a.locator('#print canvas').evaluate(c=>c.toDataURL())
  const printB=await b.locator('#print canvas').evaluate(c=>c.toDataURL())
  assert(printA===printB,'Comic should match in both windows')
  await b.locator('#sharePrint').tap()
  await b.waitForFunction(()=>!!window.receivedShare)
  assert.deepEqual(await b.evaluate(()=>window.receivedShare),{keys:['files'],type:'image/png',match:true})
  if(await b.evaluate(()=>NightMP4.supported())){
    await b.locator('#animatePrint').tap()
    await b.locator('#print video').waitFor({timeout:30000})
    await b.waitForFunction(()=>document.querySelector('video')?.currentTime>.35)
    await b.locator('#sharePrint').tap()
    await b.waitForFunction(()=>!!window.receivedMovie)
    assert.deepEqual(await b.evaluate(()=>window.receivedMovie),{keys:['files'],type:'video/mp4',match:true})
    console.log('PASS  preview playback and file-only movie share, byte for byte')
  }
  await b.locator('#dismiss').tap()
  await a.locator('#switchPrint').click()
  assert.equal(await a.locator('#save').textContent(),'Save postcard')
  await a.locator('#dismiss').click()
  console.log('PASS  identical comic across the date line, PNG download, mock share payload and postcard switch')
  await a.locator('#photo').click()
  await shot(a,'card')
  const file=a.waitForEvent('download')
  await a.locator('#save').click()
  await (await file).saveAs('.work/test/download.png')
  await a.locator('#dismiss').click()
  await b.close()
  await until(()=>room.size===1,'Viewer did not leave')
  await a.keyboard.press('ArrowRight'); await a.keyboard.down('Space')
  await until(()=>room.people.get(0)?.down,'Space did not choose a star')
  await a.keyboard.up('Space')
  await a.locator('#help').click()
  await shot(a,'help');await a.keyboard.press('Escape')
  assert.equal(await a.locator('#modal').isVisible(),false)
  await a.close()
  await until(()=>rooms.size===0,'Clearing not released')
  assert.deepEqual(errors,[])
  console.log('PASS  download, keyboard, help, leave, room release, no JS errors')
}finally{await browser.close();server.close()}
