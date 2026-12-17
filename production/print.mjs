// Run the actual in-room comic printer on the film's recorded gestures.
import {chromium} from 'playwright'
import {once} from 'node:events'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createNight} from '../server.mjs'
await mkdir('.work/print',{recursive:true})
const events=JSON.parse(await readFile('production/performance.json','utf8'))
const {server}=createNight()
server.listen(0,'127.0.0.1')
await once(server,'listening')
const browser=await chromium.launch()
try{
  const pg=await browser.newPage()
  pg.on('pageerror',e=>console.error(e.message))
  await pg.goto('http://127.0.0.1:'+server.address().port+'/')
  if(!await pg.evaluate(()=>!!window.NightComic))await pg.addScriptTag({path:'public/comic.js'})
  const master=process.argv.includes('master')
  if(master)await mkdir('share',{recursive:true})
  const variants=master?['cat']:['cat','star','heart','six']
  for(const variant of variants){
    const data=await pg.evaluate(async({events,variant,master})=>{
      await Night.load()
      const scene=new Night.Scene(Night.newCanvas(1,1))
      scene.resize(648,810)
      let shot
      for(const event of events){
        scene.apply(event)
        if(event.t==='shower'){shot=NightComic.collect(scene,event);break}
      }
      shot.at=Date.parse('2026-12-17T12:45:00Z')
      if(variant!=='cat'){
        shot.trails=shot.trails.slice(-2)
        if(variant==='heart'||variant==='six'){
          for(let id=0;id<2;id++){
            const points=[]
            for(let i=0;i<26;i++){
              const v=Math.PI*i/25
              const x=16*Math.sin(v)**3
              const y=13*Math.cos(v)-5*Math.cos(2*v)-2*Math.cos(3*v)-Math.cos(4*v)
              points.push({x:.5+(id?1:-1)*x*.014,y:.45-y*.018})
            }
            shot.trails.push({id,points})
          }
        }
        if(variant==='six'){shot.ids=[0,1,2,3,4,5];shot.trails[0].id=shot.a=4;shot.trails[1].id=shot.b=2}
      }
      const scale=master?1.5:1
      const print=NightComic.render(shot,scale)
      if(master){
        // Arrange the same three panels as a landscape invitation preview.
        const card=Night.newCanvas(1200,630),g=card.getContext('2d')
        g.fillStyle='#fcfbf7';g.fillRect(0,0,1200,630)
        g.imageSmoothingQuality='high'
        for(const [sx,sy,sw,sh,dx,dy,dw,dh] of [
          [33,33,502,458,34,19,299,273],[545,33,502,458,34,302,299,273],[33,501,1014,729,344,19,822,556]
        ])g.drawImage(print,sx*scale,sy*scale,sw*scale,sh*scale,dx,dy,dw,dh)
        g.fillStyle='#18181d';g.font='31px Panel';g.textBaseline='middle'
        g.fillText('THE LAST PANEL',34,602)
        g.textAlign='right';g.font='21px system-ui, sans-serif'
        g.fillText('Hugo Alves with Astra  ·  After Internet Friends by Randall Munroe  ·  xkcd.com/3338',1165,602,901)
        window.preview=card.toDataURL('image/jpeg',.945).split(',')[1]
        if(await NightMP4.supported()){
          const clip=await NightMovie.make(shot,()=>{})
          window.movie=await new Promise((resolve,reject)=>{
            const file=new FileReader()
            file.onerror=reject
            file.onload=()=>resolve(file.result.split(',')[1])
            file.readAsDataURL(clip)
          })
        }
      }
      return print.toDataURL().split(',')[1]
    },{events,variant,master})
    await writeFile(master?'share/Our Comic.png':'.work/print/'+variant+'.png',Buffer.from(data,'base64'))
    if(master)await writeFile('public/art/share.jpg',Buffer.from(await pg.evaluate(()=>window.preview),'base64'))
    if(master){
      const movie=await pg.evaluate(()=>window.movie)
      if(movie)await writeFile('share/Our Comic - in motion.mp4',Buffer.from(movie,'base64'))
      else console.log('This browser cannot create the optional MP4.')
    }
  }
} finally {await browser.close();server.close()}
