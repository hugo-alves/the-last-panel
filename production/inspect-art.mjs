import { chromium } from 'playwright'
import { mkdir,writeFile } from 'node:fs/promises'
import {createNight} from '../server.mjs'
await mkdir('.work',{recursive:true})
const {server}=createNight()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch()
try {
  const pg=await browser.newPage()
  pg.on('pageerror',console.error)
  await pg.goto('http://127.0.0.1:'+server.address().port+'/art/3338.png')
  await pg.addStyleTag({content:'@font-face {font-family:Panel;src:url("xkcd-script.ttf")}'})
  await pg.addScriptTag({path:'public/night.js'})
  await pg.evaluate(async()=>{
    document.querySelector('head').insertAdjacentHTML('afterbegin','<base href="../">')
    await Night.load()
  })
  const scenes=[['desktop',1440,900,2,12],['alone',1000,850,1,3],['together',1080,1350,2,5.5],
    ['meteor',1080,1350,2,12],['phone',430,932,2,12],['six',1600,930,6,7.3],['holding',1000,1060,2,8.35]]
  for (const [name,w,h,n,t] of scenes){
    if(process.argv.length>2 && !process.argv.slice(2).includes(name)) continue
    const str=await pg.evaluate(({name,w,h,n,t})=>{
      const canvas=document.createElement('canvas'),sc=new Night.Scene(canvas)
      sc.resize(w,h,1)
      const ev=m=>sc.apply(m)
      ev({t:'hello',at:0,id:0,people:Array.from({length:n},(_,id)=>({id}))})
      if (n>1){
        ev({t:'say',text:'Still up?',at:3500,id:0,life:3200})
        ev({t:'say',text:'For you? Always.',at:4810,id:1,life:2950})
        ev({t:'wave',id:1,at:5080})
        if(t>7.1){
          ev({t:'down',x:.57,y:.382,id:0,at:7260})
          ev({t:'down',x:.57,y:.382,id:1,at:7770})
          ev({t:'pair',x:.57,y:.382,a:0,b:1,at:7770})
        }
        if(t>9) {
          ev({t:'shower',x:.57,y:.382,a:0,b:1,at:8900,seed:81703})
          ev({t:'away',at:8985,id:0});ev({t:'away',at:9000,id:1})
        }
      }
      sc.paint(t*1000,{speechScale:1.07})
      return canvas.toDataURL('image/png')
    },{name,w,h,n,t})
    await writeFile('.work/'+name+'.png',Buffer.from(str.split(',')[1],'base64'))
    console.log(name)
  }
} finally {await browser.close();server.close()}
