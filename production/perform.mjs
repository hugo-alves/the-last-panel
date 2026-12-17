// Perform the short with two independent browser contexts. Record what the
// first WebSocket actually received, without its URL or any invitation key.
// The edit can now replay the room with the original timing at a steady fps.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { writeFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createNight } from '../server.mjs'
const {server}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
await mkdir('.work/show',{recursive:true})
const browser=await chromium.launch()
const W=648,H=810,opts={viewport:{width:W,height:H}}
const a=await browser.newPage(opts),b=await browser.newPage(opts)
const events=[],errors=[],remote=[]
for(const [page,track] of [[a,events],[b,remote]]){
  page.on('pageerror',e=>errors.push(e.message))
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const msg=JSON.parse(payload)
    if(msg.t!=='clock')track.push(msg)
  }))
  page.setDefaultTimeout(6500)
}
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const mark=async t=>pause(Math.max(0,events[0].at+t*1000-Date.now()))
const XY=([x,y])=>[Math.round(W*x),Math.round(H*(.018+.625*y))]
async function speak(page,t,text){
  await mark(t)
  await page.locator('#words').fill(text)
  await page.locator('#words').press('Enter')
}
async function draw(page,t,duration,coords){
  await mark(t-.075)
  await page.mouse.move(...XY(coords[0]))
  await mark(t)
  await page.mouse.down()
  for(let j=1;j<coords.length;j++){
    await mark(t+duration*j/(coords.length-1))
    await page.mouse.move(...XY(coords[j]))
  }
  await mark(t+duration+.042)
  await page.mouse.up()
}
async function touch(page,t,pt){
  await mark(t-.04);await page.mouse.move(...XY(pt));await mark(t);await page.mouse.down()
}
async function shot(page,name){
  await page.screenshot({path:'.work/show/'+name+'.png'})
}
try {
  await a.goto('http://127.0.0.1:'+server.address().port+'/')
  await a.evaluate(()=>document.fonts.ready)
  await a.locator('#portal').click()
  await a.locator('#cover').waitFor({state:'hidden'})
  await mark(1.79)
  await a.locator('#invite').click()
  const url=await a.locator('#link').inputValue()
  await a.locator('#copy').click()
  await a.locator('#dismiss').click()
  await b.goto(url)
  await b.evaluate(()=>document.fonts.ready)
  await speak(a,2.65,'You still there?')
  await mark(3.94)
  await b.locator('#portal').click()
  await b.locator('#cover').waitFor({state:'hidden'})
  await mark(5.88); await b.locator('#waveBtn').click()
  await speak(b,6.06,'Back.')
  await speak(a,7.52,"It's been 23 years.")
  await speak(b,9.37,'Mom needed the phone.')
  await mark(10.12);await shot(a,'phone-line')
  console.log('Both in the clearing.')
  const half=[[.50,.288],[.457,.286],[.418,.306],[.367,.255],[.312,.186],[.307,.263],
    [.309,.329],[.311,.386],[.288,.458],[.301,.521],[.34,.571],[.397,.606],[.457,.62],[.50,.623]]
  const reflect=pt=>[1-pt[0],pt[1]+.006*Math.sin(pt[0]*13)]
  async function side(page,second){
    const path=second?half.map(reflect).reverse():half
    const pts=arr=>second?arr.map(reflect):arr
    const start=second?11.89:11.34
    await draw(page,start,1.64,path)
    await draw(page,start+1.91,.068,[second?[.574,.429]:[.425,.422]])
    await draw(page,start+2.22,.26,pts([[.374,.474],[.311,.462],[.254,.449],[.187,.436]]))
    await draw(page,start+2.66,.26,pts([[.372,.509],[.312,.517],[.25,.538],[.197,.559]]))
    await draw(page,start+3.18,.27,pts([[.5,.491],[.469,.533],[.432,.50]]))
    await page.mouse.move(W*.59,H*.88)
  }
  await Promise.all([side(a,false),side(b,true)])
  await mark(15.67);await shot(b,'our-cat')
  await speak(a,16.03,'Hold his nose.')
  await touch(a,16.81,[.5,.491])
  await speak(b,17.45,'Boop.')
  await touch(b,18.09,[.5,.491])
  await mark(18.51);await shot(a,'boop')
  await mark(19.43)
  await Promise.all([a.mouse.up(),b.mouse.up()])
  await Promise.all([a.mouse.move(W*.55,H*.86),b.mouse.move(W*.51,H*.89)])
  const burst=events.find(e=>e.t==='shower')
  assert(burst,'Two hands should trigger a shower')
  assert.deepEqual(burst,remote.find(e=>e.t==='shower'))
  console.log('Both clients received the same shower.')
  await mark(22.93);await Promise.all([shot(a,'meteor-a'),shot(b,'meteor-b')])
  await speak(a,24.12,'Same time tomorrow?')
  await speak(b,25.97,"I'll be here.")
  await mark(26.5);await shot(a,'tomorrow')
  assert.deepEqual(errors,[])
  const track=events.filter(e=>e.id!==undefined||['pair','unpair','shower'].includes(e.t))
    .map(e=>({...e,at:e.at-events[0].at}))
  const count=t=>track.filter(e=>e.t===t).length
  assert.equal(count('say'),8)
  assert(count('down')>=12&&count('shower')===1)
  await writeFile('production/performance.json',JSON.stringify(track,null,2)+'\n')
  console.log(track.map(e=>[e.at,e.id,e.t,e.text||'']).filter(a=>!['move','away'].includes(a[2])))
}finally{
  await browser.close()
  server.close()
}
