// Documentary counterpart to the animated short. These are independent local
// browser contexts using the normal app and sockets. The only injected visual
// is the missing OS mouse pointer. Both screen feeds retain wall-clock times.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { createNight } from '../server.mjs'

const work='.work/motion'
const W=496,H=960, pixels=1.5
const {server}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const recordings=[],errors=[]
async function open(id){
  const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:pixels})
  page.setDefaultTimeout(6500)
  const cd=await page.context().newCDPSession(page)
  page.on('pageerror',e=>errors.push(e.message))
  const track=[]
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const e=JSON.parse(payload)
    if(['shower','join','pair','say','down','up','wave'].includes(e.t))track.push(e)
  }))
  const dir=work+'/'+id
  await mkdir(dir,{recursive:true})
  const frames=[],pending=[]
  await page.addInitScript(id=>{
    // Record only the application's own Web Audio output, without a mic.
    if(id==='a'){
      const connect=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(target,...rest){
        if(target===this.context.destination&&!window.recorder){
          const dest=this.context.createMediaStreamDestination()
          connect.call(this,dest)
          const rec=window.recorder=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000})
          rec.ondataavailable=async e=>{
            const reader=new FileReader()
            reader.onload=()=>{window.take=reader.result}
            reader.readAsDataURL(e.data)
          }
        }
        return connect.call(this,target,...rest)
      }
    }
    window.addEventListener('DOMContentLoaded',()=>{
      const pointer=document.createElement('div')
      pointer.style.cssText='pointer-events:none;position:fixed;z-index:999;top:0;left:0;transform:translate(-120px,-120px);transform-origin:top left;filter:drop-shadow(0px 1px 2px #06081ec2)'
      const color=id==='a'?'#ffdf9f':'#9de9ff'
      pointer.innerHTML='<svg viewBox="0 0 28 38" style="display:block;width:24px;height:32px;fill:'+color+';stroke:#141421;stroke-width:1.65;stroke-linejoin:round"><path d="M1 1 3 30 10 23.5 17 36 22 33.2 15.9 21.2 26 21Z"/></svg>'
      document.body.append(pointer)
      let pressed=false
      function move(e){
        // A modal is on the browser's top layer, above the body.
        const surface=document.querySelector('dialog[open]')||document.body
        if(pointer.parentNode!==surface)surface.append(pointer)
        pointer.style.opacity='1'
        pointer.style.transform='translate('+(e.clientX-1)+'px,'+(e.clientY-1)+'px) scale('+(pressed?.78:1)+')'
      }
      document.documentElement.addEventListener('pointerleave',()=>pointer.style.opacity='0')
      for(const event of ['pointermove','pointerdown','pointerup']){
        document.addEventListener(event,e=>{
          if(event==='pointerdown')pressed=true
          if(event==='pointerup')pressed=false
          move(e)
        },{capture:true})
      }
    })
  },id)
  cd.on('Page.screencastFrame',e=>{
    cd.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})
    const num=frames.length
    frames.push(e.metadata.timestamp*1000)
    pending.push(writeFile(dir+'/'+num+'.jpg',Buffer.from(e.data,'base64')))
  })
  const start=async()=>cd.send('Page.startScreencast',{format:'jpeg',quality:96,everyNthFrame:1})
  const stop=async()=>{
    await cd.send('Page.stopScreencast')
    await Promise.all(pending)
    return {frames,track}
  }
  const recording={page,start,stop,track}
  recordings.push(recording)
  return page
}

let t0=0
const mark=async s=>sleep(Math.max(0,t0+s*1000-Date.now()))
const smooth=t=>t*t*(3-2*t)
const lerp=(a,b,t)=>a+(b-a)*t
async function travel(pg,from,to,start,end,lift=0) {
  const count=Math.max(3,Math.ceil((end-start)*32))
  for(let i=0;i<=count;i++){
    const t=i/count, k=smooth(t)
    const target=lerp(start,end,t)
    if(i!==count && Date.now()>t0+target*1000+22)continue
    await mark(target)
    await pg.mouse.move(lerp(from[0],to[0],k),lerp(from[1],to[1],k)-lift*Math.sin(Math.PI*t))
  }
}
const pos=([x,y])=>[Math.round(x*W),Math.round((.018+.625*y)*H)]
async function center(page,sel){
  const r=await page.locator(sel).boundingBox()
  return [r.x+.5*r.width,r.y+.5*r.height]
}
async function heart(pg,side,origin){
  const s=side===1?4.68:4.39
  // Sample the left and right halves of the same heart with two cursors.
  const points=[]
  for(let j=0;j<=62;j++){
    const t=j/62*Math.PI
    const x=16*Math.sin(t)**3
    const y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)
    points.push(pos([.50+side*x*.0158,.422-y*.01385]))
  }
  await travel(pg,origin,points[0],s-.695,s-.06,side*44)
  await mark(s); await pg.mouse.down()
  for(let j=1;j<points.length;j++){
    await mark(s+j*.0314)
    await pg.mouse.move(...points[j])
  }
  await mark(s+2.01);await pg.mouse.up()
  const corner=pos([side===1?.67:.345,.54])
  await travel(pg,points.at(-1),corner,s+2.075,s+2.45,5)
  const hold=side===1?8.05:7.49
  const c=pos([.5,.473])
  await travel(pg,corner,c,hold-.45,hold-.02,12)
  await mark(hold);await pg.mouse.down()
  await mark(side===1?9.51:9.61)
  await pg.mouse.up()
  await travel(pg,c,[side===1?W+50:-58,H*.565],9.67,10.29,-46)
  await pg.mouse.move(W+93,H+60)
}
try{
  const [a,b]=await Promise.all([open('a'),open('b')])
  await a.goto(url)
  await a.locator('#portal').click()
  await a.locator('#cover').waitFor({state:'hidden'})
  await a.locator('#invite').click()
  const link=await a.locator('#link').inputValue()
  await a.locator('#dismiss').click()
  await b.goto(link)
  await b.evaluate(()=>Night.load())
  const beginA=[W*.82,H*.86],beginB=[W*.94,H*.836]
  await a.mouse.move(...beginA)
  await b.mouse.move(...beginB)
  const step=await center(b,'.call')
  // Settle the host before the first recorded cut.
  await a.waitForFunction(()=>!document.getElementById('hint').classList.contains('on'),undefined,{timeout:9000})
  await Promise.all(recordings.map(r=>r.start()))
  await sleep(340)
  t0=await a.evaluate(()=>{window.recorder.start();return Date.now()})
  await travel(b,beginB,step,.06,.72,21)
  await mark(.82);await b.mouse.click(...step)
  await mark(1.14)
  await travel(a,beginA,await center(a,'#words'),1.26,1.94,12)
  await a.locator('#words').click()
  await mark(2.16);await a.keyboard.type('look up!',{delay:76})
  await mark(2.92);await a.keyboard.press('Enter')
  await b.locator('#cover').waitFor({state:'hidden'})
  const wave=await center(b,'#waveBtn')
  await travel(b,step,wave,2.99,3.48,7)
  await b.mouse.click(...wave)
  const startA=await center(a,'#words')
  await Promise.all([heart(a,-1,startA),heart(b,1,wave)])
  async function showStrip(page,right) {
    const sign=right?1:-1,ground=[right?W*.81:W*.19,H*.78]
    await travel(page,[right?W+24:-24,.71*H],ground,13.54,14.03,sign*9)
    await mark(14.10)
    await page.mouse.click(...ground)
    const button=await center(page,'#reveal')
    await travel(page,ground,button,14.21,15.13,sign*48)
    await mark(right?15.39:15.21)
    await page.mouse.click(...button)
    const save=await center(page,'#save')
    await travel(page,button,save,15.78,16.77,-sign*31)
    const download=page.waitForEvent('download')
    await mark(right?17.09:16.92)
    await page.mouse.click(...save)
    const file=await download
    assert(file.suggestedFilename().includes('comic'))
    await file.saveAs(work+(right?'/friend.png':'/comic.png'))
    return save
  }
  const [savedA,savedB]=await Promise.all([showStrip(a,false),showStrip(b,true)])
  const first=await readFile(work+'/comic.png'),second=await readFile(work+'/friend.png')
  assert(first.equals(second),'Both downloads should be identical')
  const print=await a.locator('#print canvas').boundingBox()
  console.log('Matched both downloaded comics',first.length,'bytes')
  const animate=await center(a,'#animatePrint')
  await Promise.all([
    travel(a,savedA,animate,17.46,18.05,4),
    travel(b,savedB,[W+55,H*.74],17.43,18.21,-19)
  ])
  await mark(18.31)
  await a.mouse.click(...animate)
  await mark(20.94)
  await a.evaluate(()=>window.recorder.stop())
  const [left,right]=await Promise.all(recordings.map(r=>r.stop()))
  await a.locator('#print video').waitFor({timeout:30000})
  const saved=a.waitForEvent('download')
  await a.locator('#save').click()
  const movie=await saved
  assert(movie.suggestedFilename().endsWith('.mp4'))
  await movie.saveAs(work+'/heart.mp4')
  await a.waitForFunction(()=>Boolean(window.take))
  const audio=await a.evaluate(()=>window.take.split(',')[1])
  await writeFile(work+'/audio.webm',Buffer.from(audio,'base64'))
  const shower=left.track.find(e=>e.t==='shower')
  assert(shower,'A meteor shower should be shared')
  assert.deepEqual(shower,right.track.find(e=>e.t==='shower'))
  assert.deepEqual(errors,[])
  for(const [i,rec] of [left,right].entries()){
    const dt=rec.frames.map(t=>t-t0)
    console.log('View',i,'frames',dt.length,'range',dt[0],dt.at(-1),
      'largest frame gap',Math.max(...dt.slice(1).map((t,i)=>t-dt[i])))
    assert(dt[0]<=0&&dt.at(-1)>18700)
    rec.frames=dt
    rec.track=rec.track.map(e=>({...e,at:e.at-t0}))
  }
  console.log(left.track.map(e=>[e.id,e.t,e.at]))
  await writeFile(work+'/timing.json',JSON.stringify({left,right,print},null,2))
}finally{
  await browser.close()
  server.close()
}
